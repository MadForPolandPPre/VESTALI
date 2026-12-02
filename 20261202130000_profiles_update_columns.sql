-- Security fix: users may update only the volunteer toggle on their own profile.
-- Without this, anyone could set is_moderator, verification_level or is_suspended on
-- their own row (added by the Aiuto migration), because RLS allows updating your own row.
-- Moderator and verification flags are set by the team in the Supabase dashboard.

revoke update on public.profiles from anon, authenticated;
grant update (is_volunteer) on public.profiles to authenticated;
