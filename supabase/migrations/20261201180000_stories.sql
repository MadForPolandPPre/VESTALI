-- Tables for the Storie (Stories) section

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  author_signature text not null check (char_length(author_signature) between 1 and 60),
  is_over_50 boolean not null default false,
  written_on_behalf boolean not null default false,
  behalf_name text check (behalf_name is null or char_length(behalf_name) between 1 and 60),
  behalf_consent boolean not null default false,
  story_type text not null check (
    story_type in (
      'Il mio percorso',
      'Convivere con...',
      'Cosa avrei voluto sapere',
      'Prevenzione',
      'Accanto a chi amo'
    )
  ),
  topics text[] not null check (cardinality(topics) between 1 and 3),
  body text not null check (char_length(body) between 10 and 1000),
  tip text check (tip is null or char_length(tip) <= 120),
  status text not null default 'published' check (status in ('published', 'in_revisione', 'hidden')),
  moderation_reason text,
  helpful_count integer not null default 0,
  report_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index stories_status_created_idx on public.stories (status, created_at desc);
create index stories_author_idx on public.stories (author_id);

create table public.story_saves (
  user_id uuid not null references auth.users(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);

create table public.story_helpful (
  user_id uuid not null references auth.users(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);

create table public.user_story_topics (
  user_id uuid primary key references auth.users(id) on delete cascade,
  topics text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.habit_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  tip_text text not null check (char_length(tip_text) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (user_id, story_id)
);

create table public.story_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  reason text not null check (
    reason in ('falsi consigli medici', 'pubblicità', 'offensivo', 'altro')
  ),
  created_at timestamptz not null default now(),
  unique (reporter_id, story_id)
);

-- Keep helpful_count in sync without exposing story_helpful rows
create or replace function public.sync_story_helpful_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    update public.stories
    set helpful_count = helpful_count + 1
    where id = new.story_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.stories
    set helpful_count = greatest(0, helpful_count - 1)
    where id = old.story_id;
    return old;
  end if;
  return null;
end;
$$;

create trigger trg_story_helpful_count
after insert or delete on public.story_helpful
for each row execute function public.sync_story_helpful_count();

-- Auto-hide story when it reaches 3 reports
create or replace function public.handle_story_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  total_reports integer;
begin
  select count(*) into total_reports
  from public.story_reports
  where story_id = new.story_id;

  update public.stories
  set
    report_count = total_reports,
    status = case when total_reports >= 3 and status = 'published' then 'hidden' else status end
  where id = new.story_id;

  return new;
end;
$$;

create trigger trg_story_report
after insert on public.story_reports
for each row execute function public.handle_story_report();

-- Enable RLS on every table
alter table public.stories enable row level security;
alter table public.story_saves enable row level security;
alter table public.story_helpful enable row level security;
alter table public.user_story_topics enable row level security;
alter table public.habit_suggestions enable row level security;
alter table public.story_reports enable row level security;

-- Policies: stories
create policy "Published stories readable by logged-in users"
  on public.stories for select
  to authenticated
  using (status = 'published' or author_id = auth.uid());

create policy "Users can insert own stories"
  on public.stories for insert
  to authenticated
  with check (author_id = auth.uid());

create policy "Authors can update own stories"
  on public.stories for update
  to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy "Authors can delete own stories"
  on public.stories for delete
  to authenticated
  using (author_id = auth.uid());

-- Policies: story_saves
create policy "Users manage own saves"
  on public.story_saves for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Policies: story_helpful
create policy "Users manage own helpful votes"
  on public.story_helpful for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Policies: user_story_topics
create policy "Users manage own story topics"
  on public.user_story_topics for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Policies: habit_suggestions
create policy "Users manage own habit suggestions"
  on public.habit_suggestions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Policies: story_reports (insert only; nobody reads other users' reports)
create policy "Users can submit reports"
  on public.story_reports for insert
  to authenticated
  with check (reporter_id = auth.uid());
