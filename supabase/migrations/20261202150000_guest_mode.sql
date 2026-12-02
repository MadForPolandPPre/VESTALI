-- Guest mode: anyone can read published stories, but nobody can link a story to its author.
-- Writing stays for logged-in users only (all write policies are "to authenticated").

-- 1. The stories table itself is readable only by its author
--    (own stories in every status, including "in_revisione" and "hidden").
drop policy if exists "Published stories readable by logged-in users" on public.stories;

create policy "Authors read own stories"
  on public.stories for select
  to authenticated
  using (author_id = (select auth.uid()));

-- 2. Published stories for guests and members, without author_id.
--    is_mine tells the logged-in user which stories are theirs (always false for guests),
--    so "Anonimo" stories can never be traced back to their author.
create or replace function public.published_stories()
returns table (
  id uuid,
  author_signature text,
  is_over_50 boolean,
  written_on_behalf boolean,
  behalf_name text,
  behalf_consent boolean,
  story_type text,
  topics text[],
  body text,
  tip text,
  status text,
  moderation_reason text,
  helpful_count integer,
  created_at timestamptz,
  updated_at timestamptz,
  is_mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.author_signature,
    s.is_over_50,
    s.written_on_behalf,
    s.behalf_name,
    s.behalf_consent,
    s.story_type,
    s.topics,
    s.body,
    s.tip,
    s.status,
    s.moderation_reason,
    s.helpful_count,
    s.created_at,
    s.updated_at,
    coalesce(s.author_id = auth.uid(), false) as is_mine
  from public.stories s
  where s.status = 'published'
  order by s.created_at desc;
$$;

revoke execute on function public.published_stories() from public;
grant execute on function public.published_stories() to anon, authenticated;

-- 3. Logged-out visitors cannot run functions that write data or reveal who blocked whom.
--    Logged-in users keep using them exactly as before.
revoke execute on function public.sync_expired_requests() from public, anon;
grant execute on function public.sync_expired_requests() to authenticated;

revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

revoke execute on function public.is_accepted_volunteer(uuid, uuid) from public, anon;
grant execute on function public.is_accepted_volunteer(uuid, uuid) to authenticated;
