-- Aiuto: members record that they accepted the Terms and Conditions on their own profile.
-- 20261202130000_profiles_update_columns.sql allows users to update only is_volunteer,
-- so also allow the two terms columns. Moderator, verification and suspension stay locked.

grant update (terms_accepted_version, terms_accepted_at) on public.profiles to authenticated;
