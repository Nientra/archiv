-- ============================================================================
-- 003_background_strength.sql — how strongly a background photo shows through
-- ============================================================================
-- Run this in the Supabase SQL editor on a database created BEFORE the
-- background-strength change. Safe to re-run: every statement is
-- IF NOT EXISTS / DROP ... IF EXISTS.
--
--   faint    — the photo is a hint behind a heavier wash
--   balanced — the default: the photo reads clearly, text stays on a panel
--   bold     — the photo is the page, panels do the readability work
--
-- public_profiles is recreated because the old view did not select the new
-- column. Dropping the view drops its grants, so they are re-granted below.
-- ============================================================================

alter table public.profiles
  add column if not exists background_strength text not null default 'balanced';

drop view if exists public.public_profiles;
create view public.public_profiles
with (security_invoker = false) as
  select id, username, name, bio, location, links, avatar_url, banner_url, theme, theme_mode,
         background, background_url, background_strength, goal_title, goal_progress, created_at
  from public.profiles;

grant select on public.public_profiles to anon, authenticated;
