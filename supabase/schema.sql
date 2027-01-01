-- ============================================================================
-- Archiv — Supabase schema (v2)
-- ============================================================================
-- Run this whole file once in the Supabase SQL editor on a fresh project.
-- It is idempotent-ish: tables use IF NOT EXISTS, policies are dropped first.
--
-- What changed from v1, and why:
--   * proofs.visibility ('private' by default) with RLS that matches it.
--     A proof is only readable by its owner until it is made public.
--   * profiles is owner-only; the public fields are exposed through the
--     public_profiles view, so no table holding account data is world-readable.
--   * A profile row is created on signup by a trigger, with a unique username.
--   * Storage is scoped per user: objects live under <uid>/…, and only that
--     user can write, overwrite or delete them. The bucket is public so a
--     photo can be displayed, but objects cannot be listed by strangers.
--   * follows is not world-readable: you can see your own follow rows only.
--   * No seed data. Nothing in this file invents a proof.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles (owner-only; public fields exposed via public_profiles)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  name text not null default '',
  bio text not null default '',
  location text not null default '',
  links jsonb not null default '[]'::jsonb,
  avatar_url text,
  banner_url text,
  theme text not null default 'warm',
  theme_mode text not null default 'light',
  background text not null default 'paper',
  background_url text,
  background_strength text not null default 'balanced',
  goal_title text not null default '',
  goal_progress int not null default 0 check (goal_progress between 0 and 100),
  weekly_goal int not null default 3 check (weekly_goal between 1 and 50),
  is_searchable boolean not null default true,
  custom_domain text,
  github_username text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Public view: exactly the columns a portfolio shows. No email, no auth data,
-- and future private columns on profiles are not exposed by default.
drop view if exists public.public_profiles;
create view public.public_profiles
with (security_invoker = false) as
  select id, username, name, bio, location, links, avatar_url, banner_url, theme, theme_mode,
         background, background_url, background_strength, goal_title, goal_progress,
         weekly_goal, is_searchable, custom_domain, github_username, created_at
  from public.profiles;

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- folders — the skills row
-- ---------------------------------------------------------------------------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40),
  color text not null default '#e07a3f',
  "order" int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- sections — the rows under the skills row (Projects, Achievements, …)
-- ---------------------------------------------------------------------------
create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 30),
  accent text not null default 'sage',
  "order" int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- section_cards — the small cards inside a section
-- ---------------------------------------------------------------------------
create table if not exists public.section_cards (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  title text not null,
  description text not null default '',
  link_label text not null default '',
  link_url text not null default '',
  date_label text not null default '',
  "order" int not null default 0,
  verification jsonb not null default '{"status":"self"}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- proofs — the daily evidence, private until the owner publishes it
-- ---------------------------------------------------------------------------
create table if not exists public.proofs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  folder_id uuid references public.folders (id) on delete set null,
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null default '',
  photo_url text,
  links jsonb not null default '[]'::jsonb,
  date date not null,
  pinned boolean not null default false,
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  -- {"status":"verified","provider":"github","label":"GitHub","sourceUrl":"…","fact":"…","checkedAt":"…"}
  -- or {"status":"self"} when nothing could be fetched.
  verification jsonb not null default '{"status":"self"}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- follows
-- ---------------------------------------------------------------------------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists idx_folders_owner on public.folders (owner_id, "order");
create index if not exists idx_sections_owner on public.sections (owner_id, "order");
create index if not exists idx_cards_section on public.section_cards (section_id, "order");
create index if not exists idx_proofs_owner_date on public.proofs (owner_id, date desc);
create index if not exists idx_proofs_public on public.proofs (owner_id, visibility, date desc);
create index if not exists idx_proofs_folder on public.proofs (folder_id);
create index if not exists idx_follows_follower on public.follows (follower_id);

-- ---------------------------------------------------------------------------
-- Profile on signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  candidate text;
  suffix int := 0;
begin
  base := lower(regexp_replace(coalesce(split_part(new.email, '@', 1), 'user'), '[^a-zA-Z0-9_]', '', 'g'));
  base := left(coalesce(nullif(base, ''), 'user'), 16);
  if length(base) < 3 then
    base := base || 'user';
  end if;

  candidate := base;
  while exists (select 1 from public.profiles p where p.username = candidate) loop
    suffix := suffix + 1;
    candidate := left(base, 16) || suffix::text;
    if suffix > 500 then
      candidate := 'user' || substr(new.id::text, 1, 8);
      exit;
    end if;
  end loop;

  insert into public.profiles (id, username, name)
  values (new.id, candidate, initcap(base))
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
-- RLS decides which rows; these grants decide whether the API roles may touch
-- the table at all. Without them every query fails with "permission denied"
-- before a policy is ever consulted.
grant usage on schema public to anon, authenticated;

grant select on public.folders, public.sections, public.section_cards, public.proofs to anon;
grant select, insert, update, delete
  on public.folders, public.sections, public.section_cards, public.proofs
  to authenticated;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, delete on public.follows to authenticated;

-- ---------------------------------------------------------------------------
-- v3: a section can be public or private, and a folder can live inside one.
-- Private is the default, so anything new is the owner's until they open it.
alter table public.sections
  add column if not exists visibility text not null default 'private';
alter table public.sections drop constraint if exists sections_visibility_check;
alter table public.sections
  add constraint sections_visibility_check check (visibility in ('public', 'private'));

alter table public.folders
  add column if not exists section_id uuid references public.sections (id) on delete set null;
-- Folders nest: a folder can sit inside another folder, as deep as the owner likes.
-- Every folder also keeps the section it belongs to, so visibility is decided in
-- one place no matter how deep it sits.
alter table public.folders
  add column if not exists parent_id uuid references public.folders (id) on delete cascade;
create index if not exists folders_section_idx on public.folders (section_id);
create index if not exists folders_parent_idx on public.folders (parent_id);

-- How strongly a custom background photo shows through the page.
alter table public.profiles
  add column if not exists background_strength text not null default 'balanced';

-- A proof can hang directly off a section, off a folder, or off neither.
alter table public.proofs
  add column if not exists section_id uuid references public.sections (id) on delete set null;

-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.sections enable row level security;
alter table public.section_cards enable row level security;
alter table public.proofs enable row level security;
alter table public.follows enable row level security;

-- profiles: nobody reads the base table except its owner.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_delete_own on public.profiles
  for delete using (auth.uid() = id);

-- folders: public structure of a portfolio, owner-only writes.
drop policy if exists folders_select_public on public.folders;
create policy folders_select_public on public.folders
  for select using (
    owner_id = auth.uid()
    or section_id is null
    or exists (
      select 1 from public.sections s
      where s.id = folders.section_id and s.visibility = 'public'
    )
  );

drop policy if exists folders_write_own on public.folders;
create policy folders_write_own on public.folders
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- sections: same shape as folders.
drop policy if exists sections_select_public on public.sections;
create policy sections_select_public on public.sections
  for select using (owner_id = auth.uid() or visibility = 'public');

drop policy if exists sections_write_own on public.sections;
create policy sections_write_own on public.sections
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- section_cards: readable only when the parent section is public or owned by the viewer.
drop policy if exists cards_select_public on public.section_cards;
create policy cards_select_public on public.section_cards
  for select using (
    exists (
      select 1 from public.sections s
      where s.id = section_cards.section_id
        and (s.owner_id = auth.uid() or s.visibility = 'public')
    )
  );

drop policy if exists cards_write_own on public.section_cards;
create policy cards_write_own on public.section_cards
  for all
  using (exists (select 1 from public.sections s where s.id = section_cards.section_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.sections s where s.id = section_cards.section_id and s.owner_id = auth.uid()));

-- proofs: the important one. A private proof is invisible to everyone but its owner.
drop policy if exists proofs_select_visible on public.proofs;
create policy proofs_select_visible on public.proofs
  for select using (
    owner_id = auth.uid()
    or (
      visibility = 'public'
      and (
        coalesce(
          section_id,
          (select f.section_id from public.folders f where f.id = proofs.folder_id)
        ) is null
        or exists (
          select 1 from public.sections s
          where s.id = coalesce(
            proofs.section_id,
            (select f.section_id from public.folders f where f.id = proofs.folder_id)
          )
          and s.visibility = 'public'
        )
      )
    )
  );

drop policy if exists proofs_insert_own on public.proofs;
create policy proofs_insert_own on public.proofs
  for insert with check (owner_id = auth.uid());

drop policy if exists proofs_update_own on public.proofs;
create policy proofs_update_own on public.proofs
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists proofs_delete_own on public.proofs;
create policy proofs_delete_own on public.proofs
  for delete using (owner_id = auth.uid());

-- follows: you can see and change only your own follow rows.
drop policy if exists follows_select_own on public.follows;
create policy follows_select_own on public.follows
  for select using (follower_id = auth.uid() or following_id = auth.uid());

drop policy if exists follows_insert_own on public.follows;
create policy follows_insert_own on public.follows
  for insert with check (follower_id = auth.uid());

drop policy if exists follows_delete_own on public.follows;
create policy follows_delete_own on public.follows
  for delete using (follower_id = auth.uid());


-- ---------------------------------------------------------------------------
-- v4: more than one photo per post, and real reactions
-- ---------------------------------------------------------------------------
alter table public.proofs add column if not exists photos text[] not null default '{}';

create table if not exists public.proof_reactions (
  proof_id uuid not null references public.proofs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('like', 'save')),
  created_at timestamptz not null default now(),
  primary key (proof_id, user_id, kind)
);
alter table public.proof_reactions enable row level security;
create index if not exists proof_reactions_proof_idx on public.proof_reactions (proof_id);

grant select on public.proof_reactions to anon, authenticated;
grant insert, delete on public.proof_reactions to authenticated;

-- Counts on a public post are readable by anyone who can read the post; a
-- private post's reactions stay with its owner. Nobody can write a reaction as
-- someone else.
drop policy if exists reactions_read_visible on public.proof_reactions;
create policy reactions_read_visible on public.proof_reactions
  for select using (
    user_id = auth.uid()
    or exists (
      select 1 from public.proofs p
      where p.id = proof_id
        and (p.visibility = 'public' or p.owner_id = auth.uid())
    )
  );

drop policy if exists reactions_insert_own on public.proof_reactions;
create policy reactions_insert_own on public.proof_reactions
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.proofs p where p.id = proof_id)
  );

drop policy if exists reactions_delete_own on public.proof_reactions;
create policy reactions_delete_own on public.proof_reactions
  for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Storage: proof photos. The bucket is PRIVATE. A photo is never served by a
-- plain public URL; the app asks for a short-lived signed URL per render.
-- Objects live under <uid>/…; the owner reads and writes their own objects,
-- and anyone can read the object that is the photo of a proof marked public.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('proof-photos', 'proof-photos', false)
on conflict (id) do update set public = false;

drop policy if exists proof_photos_read_own on storage.objects;
create policy proof_photos_read_own on storage.objects
  for select using (
    bucket_id = 'proof-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- A public proof's photo (primary or in photos[]) is readable by anyone,
-- provided the proof's parent section (if any) is also public.
-- A private proof's photo is not in this set: that object stays owner-only.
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

-- The profile photo, banner and background are shown on the profile itself, so
-- a visitor may read them. Proof photos keep their own rules below.
drop policy if exists proof_photos_read_public_profile_image on storage.objects;
create policy proof_photos_read_public_profile_image on storage.objects
  for select using (
    bucket_id = 'proof-photos'
    and (
      name like '%/avatar-%'
      or name like '%/banner-%'
      or name like '%/background-%'
    )
  );

drop policy if exists proof_photos_insert_own on storage.objects;
create policy proof_photos_insert_own on storage.objects
  for insert with check (
    bucket_id = 'proof-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists proof_photos_update_own on storage.objects;
create policy proof_photos_update_own on storage.objects
  for update using (
    bucket_id = 'proof-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists proof_photos_delete_own on storage.objects;
create policy proof_photos_delete_own on storage.objects
  for delete using (
    bucket_id = 'proof-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------------
-- No seed data, on purpose.
-- ---------------------------------------------------------------------------
-- Anything inserted here would show up on a real profile as if it were a real
-- record. A new account starts empty and fills itself with proofs it earned.


-- ---------------------------------------------------------------------------
-- Profile look & v5 columns (idempotent for existing databases)
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists theme text not null default 'warm';
alter table public.profiles add column if not exists theme_mode text not null default 'light';
alter table public.profiles add column if not exists background text not null default 'paper';
alter table public.profiles add column if not exists background_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists links jsonb not null default '[]'::jsonb;
alter table public.profiles add column if not exists weekly_goal int not null default 3;
alter table public.profiles add column if not exists is_searchable boolean not null default true;
alter table public.profiles add column if not exists custom_domain text;
alter table public.profiles add column if not exists github_username text;

-- Folder visibility: private, link-only, or public
alter table public.folders
  add column if not exists visibility text not null default 'public';
alter table public.folders drop constraint if exists folders_visibility_check;
alter table public.folders
  add constraint folders_visibility_check check (visibility in ('private', 'link', 'public'));

-- Richer proof fields: skills, reflection prompts, media, before/after, review requests
alter table public.proofs add column if not exists skills text[] not null default '{}';
alter table public.proofs add column if not exists what_built text not null default '';
alter table public.proofs add column if not exists what_went_wrong text not null default '';
alter table public.proofs add column if not exists what_learned text not null default '';
alter table public.proofs add column if not exists media_url text;
alter table public.proofs add column if not exists media_kind text check (media_kind in ('video', 'audio'));
alter table public.proofs add column if not exists before_after jsonb;
alter table public.proofs add column if not exists review_requested boolean not null default false;
alter table public.proofs add column if not exists endorsements jsonb not null default '[]'::jsonb;

-- Allow 'link' visibility on proofs as well
alter table public.proofs drop constraint if exists proofs_visibility_check;
alter table public.proofs
  add constraint proofs_visibility_check check (visibility in ('public', 'link', 'private'));

-- Shareable application links with view counts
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

-- Content reports (copied / fake work)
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

-- In-app feedback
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

-- Lightweight product health events (no PII)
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

-- Recreate public_profiles at the end so all columns are guaranteed to exist
drop view if exists public.public_profiles;
create view public.public_profiles
with (security_invoker = false) as
  select id, username, name, bio, location, links, avatar_url, banner_url, theme, theme_mode,
         background, background_url, background_strength, goal_title, goal_progress,
         weekly_goal, is_searchable, custom_domain, github_username, created_at
  from public.profiles;
grant select on public.public_profiles to anon, authenticated;
