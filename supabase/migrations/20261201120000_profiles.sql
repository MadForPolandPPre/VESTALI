-- Phase 1: user profiles.
-- One row per auth user, created automatically at sign-up from the form data.
-- Age group is computed from birth_date (never stored), so it is always correct.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (char_length(trim(first_name)) between 1 and 60),
  last_name text not null check (char_length(trim(last_name)) between 1 and 60),
  birth_date date not null check (birth_date >= date '1900-01-01'),
  city text not null check (char_length(trim(city)) between 1 and 80),
  is_volunteer boolean not null default false,
  created_at timestamptz not null default now()
);

-- Row Level Security: each user can read and update only their own profile.
-- No insert or delete policies: rows are created by the trigger below
-- and deleted together with the auth user.
alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Adults only (18+). The app checks this too; this makes it impossible to bypass.
create function public.ensure_adult()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date > (current_date - interval '18 years')::date then
    raise exception 'Users must be at least 18 years old'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_ensure_adult
  before insert or update of birth_date on public.profiles
  for each row execute function public.ensure_adult();

-- Create the profile from the sign-up data (auth user metadata).
-- If the data is missing or the user is under 18, the whole sign-up fails.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, first_name, last_name, birth_date, city, is_volunteer)
  values (
    new.id,
    trim(new.raw_user_meta_data ->> 'first_name'),
    trim(new.raw_user_meta_data ->> 'last_name'),
    (new.raw_user_meta_data ->> 'birth_date')::date,
    trim(new.raw_user_meta_data ->> 'city'),
    coalesce((new.raw_user_meta_data ->> 'is_volunteer')::boolean, false)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Age group, computed on every read: 'young' = 18 to 50, 'senior' = 51 and over.
-- security_invoker makes the view respect the RLS policies above.
create view public.profiles_with_age_group
with (security_invoker = true)
as
select
  p.*,
  case
    when extract(year from age(current_date, p.birth_date)) >= 51 then 'senior'
    else 'young'
  end as age_group
from public.profiles p;
