-- Home section: tracked habits, habit logs, today's plan with advice, settings.
-- Row Level Security on every table: each user sees and changes only their own rows.
-- Logged-out visitors (anon) get no access at all.

-- Which habits a user tracks: the built-in ones, plus custom yes/no habits created from story tips.
create table public.user_habits (
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_key text not null check (
    habit_key in ('acqua', 'sonno', 'movimento', 'frutta_verdura', 'aperto', 'parlato', 'sigarette', 'alcol', 'schermi_sera')
    or habit_key ~ '^custom_[a-z0-9]{6,32}$'
  ),
  kind text not null check (kind in ('count', 'yesno')),
  -- Only custom habits have a label (the tip text).
  label text check (label is null or char_length(btrim(label)) between 1 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, habit_key),
  constraint user_habits_label_only_for_custom check ((habit_key like 'custom\_%') = (label is not null))
);

-- One value per habit per day. Yes/no habits store 1 or 0.
create table public.habit_logs (
  user_id uuid not null,
  habit_key text not null,
  log_date date not null,
  value numeric(6, 1) not null check (value >= 0 and value <= 1000),
  primary key (user_id, habit_key, log_date),
  foreign key (user_id, habit_key) references public.user_habits (user_id, habit_key) on delete cascade
);

-- Today's plan and advice, so reloading the page doesn't call the AI again.
-- ai_requests counts AI calls per day (max 20); only consume_ai_request() can change it.
create table public.daily_plans (
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_date date not null,
  plan_text text check (plan_text is null or char_length(plan_text) between 1 and 200),
  advice jsonb,
  ai_requests integer not null default 0 check (ai_requests between 0 and 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, plan_date)
);

create table public.home_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  use_habits_for_stories boolean not null default false,
  -- { "<nudge id>": "never" | "YYYY-MM-DD" (show again from that date) }
  dismissed_nudges jsonb not null default '{}'::jsonb check (jsonb_typeof(dismissed_nudges) = 'object')
);

-- Users cannot change the AI counter, nor move a plan to another day or user.
create function public.daily_plans_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.plan_date := old.plan_date;
  end if;
  if current_user in ('authenticated', 'anon') then
    new.ai_requests := case when tg_op = 'UPDATE' then old.ai_requests else 0 end;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger daily_plans_guard
  before insert or update on public.daily_plans
  for each row execute function public.daily_plans_guard();

-- Uses one of today's 20 AI requests for the logged-in user (Italian date).
-- Returns false when the limit is reached.
create function public.consume_ai_request()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Europe/Rome')::date;
  used integer;
begin
  if uid is null then
    return false;
  end if;
  insert into public.daily_plans (user_id, plan_date) values (uid, today)
    on conflict (user_id, plan_date) do nothing;
  update public.daily_plans
    set ai_requests = ai_requests + 1
    where user_id = uid and plan_date = today and ai_requests < 20
    returning ai_requests into used;
  return used is not null;
end;
$$;

revoke execute on function public.consume_ai_request() from public, anon;
grant execute on function public.consume_ai_request() to authenticated;

-- Privileges: nothing for anon; no deletes needed (habits are switched off, not deleted).
revoke all on public.user_habits, public.habit_logs, public.daily_plans, public.home_settings from anon, authenticated;
grant select, insert, update on public.user_habits, public.habit_logs, public.daily_plans, public.home_settings to authenticated;

alter table public.user_habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.daily_plans enable row level security;
alter table public.home_settings enable row level security;

create policy "Owner can read own habits" on public.user_habits for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Owner can add own habits" on public.user_habits for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owner can change own habits" on public.user_habits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Owner can read own habit logs" on public.habit_logs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Owner can add own habit logs" on public.habit_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owner can change own habit logs" on public.habit_logs for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Owner can read own plans" on public.daily_plans for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Owner can add own plans" on public.daily_plans for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owner can change own plans" on public.daily_plans for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Owner can read own home settings" on public.home_settings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Owner can add own home settings" on public.home_settings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owner can change own home settings" on public.home_settings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
