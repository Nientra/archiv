-- ============================================================================
-- 005_v5_features.sql — bug fixes + v5 columns & tables
-- ============================================================================
-- Safe to re-run on an existing Archiv database.
-- ============================================================================

-- 1. Fix section_cards RLS (do not expose cards in private sections)
drop policy if exists cards_select_public on public.section_cards;
create policy cards_select_public on public.section_cards
  for select using (
    exists (
      select 1 from public.sections s
      where s.id = section_cards.section_id
        and (s.owner_id = auth.uid() or s.visibility = 'public')
    )
  );

-- 2. Fix proof_photos_read_public_proof for multi-photo arrays + section visibility
drop policy if exists proof_photos_read_public_proof on storage.objects;
create policy proof_photos_read_public_proof on storage.objects
  for select using (
    bucket_id = 'proof-photos'
    and exists (
      select 1
      from public.proofs p
      where (p.photo_url = storage.objects.name or storage.objects.name = any(p.photos))
        and p.visibility = 'public'
        and (
          coalesce(
            p.section_id,
            (select f.section_id from public.folders f where f.id = p.folder_id)
          ) is null
          or exists (
            select 1 from public.sections s
            where s.id = coalesce(
              p.section_id,
              (select f.section_id from public.folders f where f.id = p.folder_id)
            )
            and s.visibility = 'public'
          )
        )
    )
  );

-- 3. New profile fields
alter table public.profiles add column if not exists weekly_goal int not null default 3;
alter table public.profiles add column if not exists is_searchable boolean not null default true;
alter table public.profiles add column if not exists custom_domain text;
alter table public.profiles add column if not exists github_username text;

-- 4. Folder visibility (private | link | public)
alter table public.folders
  add column if not exists visibility text not null default 'public';
alter table public.folders drop constraint if exists folders_visibility_check;
alter table public.folders
  add constraint folders_visibility_check check (visibility in ('private', 'link', 'public'));

-- 5. Rich proof fields
alter table public.proofs add column if not exists skills text[] not null default '{}';
alter table public.proofs add column if not exists what_built text not null default '';
alter table public.proofs add column if not exists what_went_wrong text not null default '';
alter table public.proofs add column if not exists what_learned text not null default '';
alter table public.proofs add column if not exists media_url text;
alter table public.proofs add column if not exists media_kind text;
alter table public.proofs add column if not exists before_after jsonb;
alter table public.proofs add column if not exists review_requested boolean not null default false;
alter table public.proofs add column if not exists endorsements jsonb not null default '[]'::jsonb;

alter table public.proofs drop constraint if exists proofs_visibility_check;
alter table public.proofs
  add constraint proofs_visibility_check check (visibility in ('public', 'link', 'private'));

-- 6. Shareable application links
create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  slug text unique not null,
  label text not null default '',
  company text not null default '',
  notice text not null default '',
  proof_ids uuid[] not null default '{}',
  views int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.share_links enable row level security;
grant select on public.share_links to anon, authenticated;
grant insert, update, delete on public.share_links to authenticated;
drop policy if exists share_links_select on public.share_links;
create policy share_links_select on public.share_links for select using (true);
drop policy if exists share_links_write_own on public.share_links;
create policy share_links_write_own on public.share_links for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 7. Reports, feedback, and analytics
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  proof_id uuid references public.proofs (id) on delete cascade,
  reporter_id uuid references auth.users (id) on delete set null,
  reason text not null check (length(btrim(reason)) between 3 and 500),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
grant insert on public.reports to anon, authenticated;
drop policy if exists reports_insert_any on public.reports;
create policy reports_insert_any on public.reports for insert with check (true);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  message text not null check (length(btrim(message)) between 2 and 1000),
  page text not null default '',
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
grant insert on public.feedback to anon, authenticated;
drop policy if exists feedback_insert_any on public.feedback;
create policy feedback_insert_any on public.feedback for insert with check (true);

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  event text not null check (length(btrim(event)) between 1 and 80),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.analytics_events enable row level security;
grant insert on public.analytics_events to anon, authenticated;
drop policy if exists analytics_insert_any on public.analytics_events;
create policy analytics_insert_any on public.analytics_events for insert with check (true);

-- 8. Recreate public_profiles view with all columns
drop view if exists public.public_profiles;
create view public.public_profiles
with (security_invoker = false) as
  select id, username, name, bio, location, links, avatar_url, banner_url, theme, theme_mode,
         background, background_url, background_strength, goal_title, goal_progress,
         weekly_goal, is_searchable, custom_domain, github_username, created_at
  from public.profiles;
grant select on public.public_profiles to anon, authenticated;
