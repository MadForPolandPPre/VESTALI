-- Prevenzione section: personal reminders for screening tests and vaccines.
--
-- One row per user and item: the month in which the user last had that test or vaccine.
-- The app works out the next date from the official interval (see app/(app)/prevenzione/_lib/catalog.ts),
-- so nothing here has to change when an interval changes.
--
-- These rows are health-related personal data: Row Level Security keeps each row visible
-- only to its owner. Use invented test accounts and data only (hackathon rules).

create table public.prevention_reminders (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Item code from the catalog in the app, e.g. 'mammografia' or 'vaccino-influenza'.
  item_code text not null check (item_code ~ '^[a-z0-9-]{2,40}$'),
  -- Month precision only: always the first day of the month.
  last_done date not null check (last_done >= date '1950-01-01' and extract(day from last_done) = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_code)
);

-- Row Level Security: each user can see, add, change and remove only their own reminders.
alter table public.prevention_reminders enable row level security;

create policy "Users can read their own reminders"
  on public.prevention_reminders for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own reminders"
  on public.prevention_reminders for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own reminders"
  on public.prevention_reminders for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can remove their own reminders"
  on public.prevention_reminders for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Guests (role anon) get no access at all; logged-in users only through the policies above.
revoke all on public.prevention_reminders from anon;
grant select, insert, update, delete on public.prevention_reminders to authenticated;
