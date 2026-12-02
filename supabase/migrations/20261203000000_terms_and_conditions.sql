-- ============================================================================
-- Migration: Terms & Conditions Acceptance Tracking
-- ============================================================================

alter table public.profiles
  add column if not exists terms_accepted_version text,
  add column if not exists terms_accepted_at timestamptz;

create index if not exists idx_profiles_terms_version
  on public.profiles (terms_accepted_version);
