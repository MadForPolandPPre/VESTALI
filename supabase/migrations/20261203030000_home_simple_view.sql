-- Home: "Vista semplice" (fewer buttons, voice check-in first).
-- null = not chosen yet: on for Senior users (51+), off for Young users. Set by the view-switch link.
-- home_settings already has RLS (each user reads and changes only their own row).
alter table public.home_settings add column if not exists simple_view boolean;
