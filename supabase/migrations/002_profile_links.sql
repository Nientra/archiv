-- ============================================================================
-- 002_profile_links.sql — profile links (CV, websites, LinkedIn, …)
-- ============================================================================
-- Run this in the Supabase SQL editor on a database created BEFORE the
-- profile-links section of supabase/schema.sql. Safe to run on a database
-- that already has the column: every statement is IF NOT EXISTS /
-- DROP ... IF EXISTS, so re-running it is a no-op.
--
-- Shape: links is a jsonb array on the profiles row:
--   [{ "id": "…", "label": "Portfolio", "url": "https://…",
--      "kind": "website" }] — kind is one of cv, website, linkedin,
--   github, x, instagram, youtube, other.
--   * No policy change: links live on the profiles row, and the existing
--     row-level policies (profiles_select_own / profiles_update_own,
--     owner-only) already cover every column on that row.
--   * Links are public by nature, so the public_profiles view exposes
--     them — the view is recreated here because the old one did not select
--     the column. Dropping the view drops its grants, so they are
--     re-granted below.
-- ============================================================================

alter table public.profiles add column if not exists links jsonb not null default '[]'::jsonb;

drop view if exists public.public_profiles;
create view public.public_profiles
with (security_invoker = false) as
  select id, username, name, bio, location, links, avatar_url, banner_url, theme, theme_mode,
         background, background_url, goal_title, goal_progress, created_at
  from public.profiles;

grant select on public.public_profiles to anon, authenticated;
