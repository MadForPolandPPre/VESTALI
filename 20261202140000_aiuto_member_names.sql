-- Aiuto section: names of members, without making profiles public.

-- 1. The Aiuto page reads profiles.full_name. Profiles has first_name and last_name,
--    so add full_name as a generated column (always in sync, cannot be edited directly).
--    Profiles stay private: each user can still read only their own row.
alter table public.profiles
  add column if not exists full_name text
  generated always as (first_name || ' ' || last_name) stored;

-- 2. The minimum other members may see about a requester: first name + initial, city,
--    verification and suspension. Used by discoverable_requests, so volunteers can see
--    other people's requests while the profiles table stays private.
create or replace function public.member_public_info(member_id uuid)
returns table (display_name text, city text, verification_level text, verification_note text, is_suspended boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.first_name || ' ' || left(p.last_name, 1) || '.', p.city, p.verification_level, p.verification_note, p.is_suspended
  from public.profiles p
  where p.id = member_id;
$$;

revoke execute on function public.member_public_info(uuid) from public, anon;
grant execute on function public.member_public_info(uuid) to authenticated;

-- 3. Same view and columns as before, but requester info comes from member_public_info.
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
  m.display_name as requester_name,
  m.city as requester_city,
  m.verification_level as requester_verification_level,
  m.verification_note as requester_verification_note
from public.assistance_requests r
cross join lateral public.member_public_info(r.requester_id) m
where r.is_hidden_by_mod = false
  and m.is_suspended = false
  and not public.is_blocked_between(auth.uid(), r.requester_id);
