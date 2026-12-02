-- ============================================================================
-- Migration: Help & Volunteer Community Assistance Network (app/(app)/aiuto)
-- ============================================================================

-- 1. Extend existing public.profiles with optional location, verification & moderation fields
alter table public.profiles
  add column if not exists country_code text default 'IT',
  add column if not exists timezone text default 'Europe/Rome',
  add column if not exists area_label text,
  add column if not exists approx_lat double precision,
  add column if not exists approx_lng double precision,
  add column if not exists verification_level text not null default 'none'
    check (verification_level in ('none', 'email_synthetic', 'community_vouched', 'document_checked')),
  add column if not exists verification_note text,
  add column if not exists is_moderator boolean not null default false,
  add column if not exists is_suspended boolean not null default false,
  add column if not exists suspended_reason text;

-- 2. Volunteer Profiles & Preferences (default OFF)
create table if not exists public.volunteer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  is_active boolean not null default false,
  is_paused boolean not null default false,
  categories text[] not null default '{}'::text[]
    check (categories <@ array['everyday', 'companionship', 'health_support']::text[]),
  exclusions text[] not null default '{}'::text[],
  exclusion_notes text,
  preferred_city text,
  preferred_country text default 'IT',
  preferred_lat double precision,
  preferred_lng double precision,
  max_radius_km integer not null default 10 check (max_radius_km between 1 and 500),
  allow_intercity boolean not null default false,
  allow_remote boolean not null default true,
  allow_international_remote boolean not null default false,
  preferred_days text[] not null default '{}'::text[]
    check (preferred_days <@ array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']::text[]),
  preferred_time_slots text[] not null default '{}'::text[]
    check (preferred_time_slots <@ array['morning', 'afternoon', 'evening']::text[]),
  availability_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.volunteer_profiles enable row level security;

create policy "Anyone authenticated can view active volunteer profiles"
  on public.volunteer_profiles for select
  to authenticated
  using (auth.uid() = user_id or (is_active = true and is_paused = false));

create policy "Users can insert own volunteer profile"
  on public.volunteer_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own volunteer profile"
  on public.volunteer_profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own volunteer profile"
  on public.volunteer_profiles for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Assistance Requests
create table if not exists public.assistance_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 4 and 140),
  description text not null check (char_length(description) between 10 and 2000),
  category text not null check (category in ('everyday', 'companionship', 'health_support')),
  required_tags text[] not null default '{}'::text[],
  urgency text not null check (urgency in ('immediate', 'soon', 'scheduled')),
  schedule_mode text not null check (schedule_mode in ('immediate', 'scheduled')),
  scheduled_for timestamptz not null,
  expires_at timestamptz not null,
  visibility_scope text not null default 'local'
    check (visibility_scope in ('local', 'intercity', 'remote', 'international')),
  city text not null,
  country_code text not null default 'IT',
  timezone text not null default 'Europe/Rome',
  approximate_area text not null,
  private_address text, -- Never exposed in public queries; revealed only after acceptance
  approx_lat double precision,
  approx_lng double precision,
  additional_notes text,
  allow_multiple_volunteers boolean not null default false,
  status text not null default 'open'
    check (status in ('open', 'offer_received', 'accepted', 'in_progress', 'completed', 'cancelled', 'expired')),
  is_hidden_by_mod boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assistance_requests_status_expires
  on public.assistance_requests (status, expires_at);
create index if not exists idx_assistance_requests_requester
  on public.assistance_requests (requester_id, created_at desc);
create index if not exists idx_assistance_requests_scope_category
  on public.assistance_requests (visibility_scope, category);

alter table public.assistance_requests enable row level security;

-- Helper function to check user blocking symmetrically
create or replace function public.is_blocked_between(user_a uuid, user_b uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return (
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = user_a and blocked_id = user_b)
       or (blocker_id = user_b and blocked_id = user_a)
  )
  );
end;
$$;

-- Helper function to check if viewer is accepted volunteer for request
create or replace function public.is_accepted_volunteer(req_id uuid, viewer_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return (
  select exists (
    select 1 from public.volunteer_offers
    where request_id = req_id
      and volunteer_id = viewer_id
      and status = 'accepted'
  )
  );
end;
$$;

-- 4. User Blocks (created before request/offer policies that reference it)
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.user_blocks enable row level security;

create policy "Users can view their own blocks"
  on public.user_blocks for select
  to authenticated
  using (auth.uid() = blocker_id);

create policy "Users can create blocks"
  on public.user_blocks for insert
  to authenticated
  with check (auth.uid() = blocker_id and blocker_id <> blocked_id);

create policy "Users can remove their own blocks"
  on public.user_blocks for delete
  to authenticated
  using (auth.uid() = blocker_id);

-- Public-safe view of assistance requests (masks private_address unless requester or accepted volunteer)
create or replace view public.discoverable_requests
with (security_invoker = true) as
select
  r.id,
  r.requester_id,
  r.title,
  r.description,
  r.category,
  r.required_tags,
  r.urgency,
  r.schedule_mode,
  r.scheduled_for,
  r.expires_at,
  r.visibility_scope,
  r.city,
  r.country_code,
  r.timezone,
  r.approximate_area,
  case
    when r.requester_id = auth.uid() or public.is_accepted_volunteer(r.id, auth.uid())
      then r.private_address
    else null
  end as private_address,
  r.approx_lat,
  r.approx_lng,
  r.additional_notes,
  r.allow_multiple_volunteers,
  case
    when r.status in ('open', 'offer_received') and r.expires_at <= now()
      then 'expired'
    else r.status
  end as effective_status,
  r.created_at,
  r.updated_at,
  (p.first_name || ' ' || left(p.last_name, 1) || '.') as requester_name,
  p.city as requester_city,
  p.verification_level as requester_verification_level,
  p.verification_note as requester_verification_note
from public.assistance_requests r
join public.profiles p on p.id = r.requester_id
where r.is_hidden_by_mod = false
  and p.is_suspended = false
  and not public.is_blocked_between(auth.uid(), r.requester_id);

-- RLS Policies on assistance_requests
create policy "Authenticated users can read non-blocked requests"
  on public.assistance_requests for select
  to authenticated
  using (
    requester_id = auth.uid()
    or (
      is_hidden_by_mod = false
      and not public.is_blocked_between(auth.uid(), requester_id)
    )
    or exists (
      select 1 from public.profiles mod_p
      where mod_p.id = auth.uid() and mod_p.is_moderator = true
    )
  );

create policy "Users can create own requests"
  on public.assistance_requests for insert
  to authenticated
  with check (
    auth.uid() = requester_id
    and not exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_suspended = true
    )
  );

create policy "Requesters or moderators can update requests"
  on public.assistance_requests for update
  to authenticated
  using (
    auth.uid() = requester_id
    or exists (
      select 1 from public.profiles mod_p
      where mod_p.id = auth.uid() and mod_p.is_moderator = true
    )
  )
  with check (
    auth.uid() = requester_id
    or exists (
      select 1 from public.profiles mod_p
      where mod_p.id = auth.uid() and mod_p.is_moderator = true
    )
  );

-- 5. Volunteer Offers & Assignments
create table if not exists public.volunteer_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.assistance_requests(id) on delete cascade,
  volunteer_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 5 and 1000),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, volunteer_id)
);

create index if not exists idx_volunteer_offers_request on public.volunteer_offers (request_id, status);
create index if not exists idx_volunteer_offers_volunteer on public.volunteer_offers (volunteer_id, status);

alter table public.volunteer_offers enable row level security;

create policy "Requester and volunteer can view offers"
  on public.volunteer_offers for select
  to authenticated
  using (
    volunteer_id = auth.uid()
    or exists (
      select 1 from public.assistance_requests r
      where r.id = request_id and r.requester_id = auth.uid()
    )
  );

create policy "Active non-blocked volunteers can submit offers on open non-expired requests"
  on public.volunteer_offers for insert
  to authenticated
  with check (
    volunteer_id = auth.uid()
    and exists (
      select 1 from public.volunteer_profiles vp
      where vp.user_id = auth.uid() and vp.is_active = true and vp.is_paused = false
    )
    and exists (
      select 1 from public.assistance_requests r
      where r.id = request_id
        and r.requester_id <> auth.uid()
        and r.status in ('open', 'offer_received')
        and r.expires_at > now()
        and r.is_hidden_by_mod = false
        and not public.is_blocked_between(auth.uid(), r.requester_id)
    )
  );

create policy "Volunteer or requester can update offer status"
  on public.volunteer_offers for update
  to authenticated
  using (
    volunteer_id = auth.uid()
    or exists (
      select 1 from public.assistance_requests r
      where r.id = request_id and r.requester_id = auth.uid()
    )
  );

-- 6. Internal Conversations & Messages
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.assistance_requests(id) on delete cascade,
  offer_id uuid not null unique references public.volunteer_offers(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  volunteer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index if not exists idx_conversations_participants
  on public.conversations (requester_id, volunteer_id, last_message_at desc);

alter table public.conversations enable row level security;

create policy "Participants can create conversation on offer"
  on public.conversations for insert
  to authenticated
  with check (
    auth.uid() in (requester_id, volunteer_id)
    and not public.is_blocked_between(requester_id, volunteer_id)
  );

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation on public.messages (conversation_id, created_at asc);

alter table public.messages enable row level security;

create policy "Unblocked participants can send messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and auth.uid() in (c.requester_id, c.volunteer_id)
        and not public.is_blocked_between(c.requester_id, c.volunteer_id)
    )
  );

create policy "Recipient can mark messages read"
  on public.messages for update
  to authenticated
  using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() in (c.requester_id, c.volunteer_id)
    )
  );

-- 7. In-App Notifications (extensible for email/push channels)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in (
    'offer_received',
    'offer_accepted',
    'offer_declined',
    'new_message',
    'status_changed',
    'upcoming_reminder',
    'request_expired',
    'matching_request'
  )),
  title text not null,
  body text not null,
  request_id uuid references public.assistance_requests(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  delivery_channels text[] not null default array['in_app']::text[],
  is_read boolean not null default false,
  dismissed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_active
  on public.notifications (user_id, created_at desc)
  where dismissed_at is null;

alter table public.notifications enable row level security;

create policy "Users can view own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

create policy "Authenticated users can insert notifications for peers"
  on public.notifications for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Users can update own notifications"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid());

-- 8. Safety, Reporting & Moderation
create table if not exists public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'request', 'conversation')),
  target_user_id uuid references public.profiles(id) on delete set null,
  target_request_id uuid references public.assistance_requests(id) on delete set null,
  target_conversation_id uuid references public.conversations(id) on delete set null,
  reason text not null check (reason in (
    'inappropriate_behavior',
    'harassment',
    'fraudulent_activity',
    'unsafe_conduct',
    'misleading_request',
    'medical_boundary_violation',
    'other'
  )),
  details text not null check (char_length(details) between 10 and 2000),
  status text not null default 'open'
    check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  resolution_notes text,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.moderation_reports enable row level security;

create policy "Reporters and moderators can view reports"
  on public.moderation_reports for select
  to authenticated
  using (
    reporter_id = auth.uid()
    or exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_moderator = true
    )
  );

create policy "Authenticated users can file reports"
  on public.moderation_reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "Moderators can update reports"
  on public.moderation_reports for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_moderator = true
    )
  );

-- 8b. Read policies that need moderation_reports (created just above)
create policy "Participants and authorized moderators can view conversations"
  on public.conversations for select
  to authenticated
  using (
    auth.uid() in (requester_id, volunteer_id)
    or (
      exists (
        select 1 from public.profiles p where p.id = auth.uid() and p.is_moderator = true
      )
      and exists (
        select 1 from public.moderation_reports mr
        where mr.target_conversation_id = conversations.id and mr.status in ('open', 'investigating')
      )
    )
  );

create policy "Participants and investigating moderators can view messages"
  on public.messages for select
  to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (
          auth.uid() in (c.requester_id, c.volunteer_id)
          or (
            exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_moderator = true)
            and exists (
              select 1 from public.moderation_reports mr
              where mr.target_conversation_id = c.id and mr.status in ('open', 'investigating')
            )
          )
        )
    )
  );

-- 9. Server-side Expiration Synchronization Function
create or replace function public.sync_expired_requests()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  affected_count integer;
begin
  with expired_rows as (
    update public.assistance_requests
    set status = 'expired', updated_at = now()
    where status in ('open', 'offer_received')
      and expires_at <= now()
    returning id, requester_id, title
  )
  insert into public.notifications (user_id, kind, title, body, request_id)
  select
    requester_id,
    'request_expired',
    'Richiesta scaduta',
    'La richiesta "' || title || '" ha raggiunto la data di scadenza e non accetta più nuove offerte.',
    id
  from expired_rows;

  get diagnostics affected_count = row_count;
  return affected_count;
end;
$$;
