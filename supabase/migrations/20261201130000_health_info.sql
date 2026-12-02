-- Phase 2: optional health information.
-- Health data is special-category personal data (GDPR art. 9): it is private to its owner,
-- stored only with consent, and deleted when consent is withdrawn.
-- Never add these fields to public.profiles or public.profiles_with_age_group.

-- Shape check for the entries array (the app validates with zod too).
create function public.health_entries_valid(entries jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(entries) <> 'array' then false
    when jsonb_array_length(entries) > 20 then false
    else not exists (
      select 1
      from jsonb_array_elements(entries) as e(item)
      where jsonb_typeof(e.item) <> 'object'
        or coalesce(e.item ->> 'category', '') not in
          ('malattia_cronica', 'condizione_lungo_termine', 'conseguenze_incidente', 'altro')
        or char_length(btrim(coalesce(e.item ->> 'condition', ''))) not between 1 and 80
        or coalesce(e.item ->> 'status', '') not in ('in_corso', 'passata')
        or char_length(coalesce(e.item ->> 'note', '')) > 300
    )
  end;
$$;

-- One row per user. The row exists only while the user has given consent.
create table public.health_info (
  user_id uuid primary key references auth.users (id) on delete cascade,
  consent_at timestamptz not null default now(),
  no_relevant_conditions boolean not null default false,
  entries jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint health_info_entries_valid check (public.health_entries_valid(entries)),
  constraint health_info_none_means_no_entries check (not no_relevant_conditions or entries = '[]'::jsonb)
);

comment on table public.health_info is
  'Optional health information. Private to its owner (RLS). Never expose it to other users or sections.';

-- The database sets the dates, so they cannot be faked:
-- consent_at = when the row was first created, updated_at = last change.
create function public.health_info_set_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.consent_at := now();
  else
    new.consent_at := old.consent_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger health_info_set_dates
  before insert or update on public.health_info
  for each row execute function public.health_info_set_dates();

-- Row Level Security: only the owner can read, add, change or delete their row.
-- Logged-out visitors get no access at all.
alter table public.health_info enable row level security;

revoke all on public.health_info from anon, authenticated;
grant select, insert, update, delete on public.health_info to authenticated;

create policy "Owner can read own health info"
  on public.health_info for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Owner can add own health info"
  on public.health_info for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Owner can change own health info"
  on public.health_info for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Owner can delete own health info"
  on public.health_info for delete
  to authenticated
  using ((select auth.uid()) = user_id);
