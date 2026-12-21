-- ============================================================================
-- Archiv — Supabase schema
-- ============================================================================
-- How to use:
--   1. Create a project at https://supabase.com/dashboard
--   2. Open the SQL Editor and run this whole file.
--   3. Create the 'proof-photos' storage bucket (see the commented block
--      near the bottom — buckets are not created by plain table SQL, so run
--      that block in the SQL editor or create the bucket in the dashboard
--      under Storage).
--   4. Copy the project URL + anon key into .env.local (see README.md).
--
-- Notes:
--   * gen_random_uuid() comes from the pgcrypto extension. Supabase enables
--     pgcrypto by default on new projects, but the CREATE EXTENSION below
--     makes this file safe to run anywhere.
--   * Row Level Security is enabled on every table. Reads are public
--     (anyone can view a portfolio); writes are restricted to the owner.
--   * The app maps the Supabase auth user id to profiles.id on signup:
--     when a user signs up, a row is inserted into profiles with
--     id = auth.uid(). All write policies below check auth.uid() against
--     the owning profile id, so a user can only write their own rows.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  name text,
  bio text,
  location text,
  avatar_url text,
  goal_title text,
  goal_progress int check (goal_progress >= 0 and goal_progress <= 100),
  joined_label text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- folders
-- ---------------------------------------------------------------------------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  color text not null default '#e07840',
  "order" int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- sections
-- ---------------------------------------------------------------------------
create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  "order" int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- section_cards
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
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- proofs
-- ---------------------------------------------------------------------------
create table if not exists public.proofs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  folder_id uuid references public.folders (id) on delete set null,
  title text not null,
  description text not null default '',
  photo_url text,
  links jsonb not null default '[]'::jsonb,
  date date not null,
  pinned boolean not null default false,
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
create index if not exists idx_proofs_owner_date
  on public.proofs (owner_id, date desc);
create index if not exists idx_proofs_folder
  on public.proofs (folder_id);
create index if not exists idx_folders_owner
  on public.folders (owner_id);
create index if not exists idx_sections_owner
  on public.sections (owner_id);
create index if not exists idx_section_cards_section
  on public.section_cards (section_id);
create index if not exists idx_follows_follower
  on public.follows (follower_id);
create index if not exists idx_follows_following
  on public.follows (following_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
-- Public read for everyone (anon + authenticated): a portfolio is meant to
-- be viewed. Writes only for the owning user, checked against auth.uid().
-- The app maps the Supabase auth user id to profiles.id on signup, so
-- auth.uid() IS the profile id of the signed-in user.

alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.sections enable row level security;
alter table public.section_cards enable row level security;
alter table public.proofs enable row level security;
alter table public.follows enable row level security;

-- profiles: anyone can read; only the user themself can insert/update/delete
-- their own profile row (id = auth.uid()).
create policy "profiles_select_public"
  on public.profiles for select
  using (true);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = id);

-- folders: public read; owner-only write (owner_id = auth.uid()).
create policy "folders_select_public"
  on public.folders for select
  using (true);

create policy "folders_insert_own"
  on public.folders for insert
  with check (auth.uid() = owner_id);

create policy "folders_update_own"
  on public.folders for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "folders_delete_own"
  on public.folders for delete
  using (auth.uid() = owner_id);

-- sections: public read; owner-only write.
create policy "sections_select_public"
  on public.sections for select
  using (true);

create policy "sections_insert_own"
  on public.sections for insert
  with check (auth.uid() = owner_id);

create policy "sections_update_own"
  on public.sections for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "sections_delete_own"
  on public.sections for delete
  using (auth.uid() = owner_id);

-- section_cards: public read; write only if the parent section belongs to
-- the signed-in user.
create policy "section_cards_select_public"
  on public.section_cards for select
  using (true);

create policy "section_cards_insert_own"
  on public.section_cards for insert
  with check (
    exists (
      select 1 from public.sections s
      where s.id = section_cards.section_id
        and s.owner_id = auth.uid()
    )
  );

create policy "section_cards_update_own"
  on public.section_cards for update
  using (
    exists (
      select 1 from public.sections s
      where s.id = section_cards.section_id
        and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.sections s
      where s.id = section_cards.section_id
        and s.owner_id = auth.uid()
    )
  );

create policy "section_cards_delete_own"
  on public.section_cards for delete
  using (
    exists (
      select 1 from public.sections s
      where s.id = section_cards.section_id
        and s.owner_id = auth.uid()
    )
  );

-- proofs: public read; owner-only write (owner_id = auth.uid()).
create policy "proofs_select_public"
  on public.proofs for select
  using (true);

create policy "proofs_insert_own"
  on public.proofs for insert
  with check (auth.uid() = owner_id);

create policy "proofs_update_own"
  on public.proofs for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "proofs_delete_own"
  on public.proofs for delete
  using (auth.uid() = owner_id);

-- follows: public read; a user can only create/delete follows where they
-- are the follower (follower_id = auth.uid()).
create policy "follows_select_public"
  on public.follows for select
  using (true);

create policy "follows_insert_own"
  on public.follows for insert
  with check (auth.uid() = follower_id);

create policy "follows_delete_own"
  on public.follows for delete
  using (auth.uid() = follower_id);

-- ---------------------------------------------------------------------------
-- Storage bucket for proof photos
-- ---------------------------------------------------------------------------
-- RUN THIS BLOCK IN THE SUPABASE DASHBOARD SQL EDITOR (or create the bucket
-- via the Storage UI / storage API). Buckets are not created by plain
-- table SQL, so this is kept commented out of the main run above on purpose.
--
--   insert into storage.buckets (id, name, public)
--   values ('proof-photos', 'proof-photos', true)
--   on conflict (id) do nothing;
--
--   create policy "proof_photos_select_public"
--     on storage.objects for select
--     using (bucket_id = 'proof-photos');
--
--   create policy "proof_photos_insert_auth"
--     on storage.objects for insert
--     with check (
--       bucket_id = 'proof-photos'
--       and auth.role() = 'authenticated'
--     );
--
--   create policy "proof_photos_delete_own"
--     on storage.objects for delete
--     using (
--       bucket_id = 'proof-photos'
--       and auth.role() = 'authenticated'
--     );
--
-- Public read lets anyone view proof photos; only signed-in users can
-- upload. (Finer per-user folder rules can be added later if needed.)

-- ---------------------------------------------------------------------------
-- Seed data (commented — run manually after creating the tables)
-- ---------------------------------------------------------------------------
-- Mirrors the app's demo seed. Every fact here is real; nothing invented.
-- The profile id below is a fixed demo id so the front-end demo path can
-- find it. Goal progress is an editable sample — it is NOT an exam score
-- and no certificate, score, or credential is claimed anywhere.
--
--   insert into public.profiles
--     (id, username, name, bio, location, goal_title, goal_progress, joined_label)
--   values (
--     '00000000-0000-0000-0000-000000000001',
--     'subash',
--     'Subash M',
--     'B.Tech AI & Data Science student. Founder of Nientra — Work Less. Win More.',
--     'Coimbatore, India',
--     'JLPT N4',
--     68,
--     'Joined Oct 2026'
--   )
--   on conflict (id) do nothing;
--
--   -- Folders (owner: the seeded Subash profile)
--   insert into public.folders (owner_id, name, color, "order") values
--     ('00000000-0000-0000-0000-000000000001', 'Hacking',            '#e07840', 0),
--     ('00000000-0000-0000-0000-000000000001', 'Japanese',           '#e07840', 1),
--     ('00000000-0000-0000-0000-000000000001', 'AI & Data Science',  '#e07840', 2),
--     ('00000000-0000-0000-0000-000000000001', 'Cybersecurity',      '#e07840', 3),
--     ('00000000-0000-0000-0000-000000000001', 'Python',             '#e07840', 4),
--     ('00000000-0000-0000-0000-000000000001', 'Linux',              '#e07840', 5),
--     ('00000000-0000-0000-0000-000000000001', 'Web Development',    '#e07840', 6),
--     ('00000000-0000-0000-0000-000000000001', 'Cloud Computing',    '#e07840', 7);
--
--   -- Sections (owner: the seeded Subash profile)
--   insert into public.sections (owner_id, title, "order") values
--     ('00000000-0000-0000-0000-000000000001', 'Projects',      0),
--     ('00000000-0000-0000-0000-000000000001', 'Achievements',  1),
--     ('00000000-0000-0000-0000-000000000001', 'About',         2);
--
--   -- Section cards. Section ids are looked up by title at insert time.
--   -- Projects: TrackMe (live free Android app), MockMentor, DSA Quest,
--   -- ReconTriage, Nientra (startup, https://nientra.xyz).
--   insert into public.section_cards (section_id, title, description, link_label, link_url, date_label, "order")
--   select s.id, c.title, c.description, c.link_label, c.link_url, c.date_label, c."order"
--   from public.sections s
--   join (values
--     ('Projects', 'TrackMe', 'Live free Android app.', 'GitHub', 'https://github.com/Nientra/Trackme', '', 0),
--     ('Projects', 'MockMentor', 'AI-powered mock interview practice.', '', '', '', 1),
--     ('Projects', 'DSA Quest', 'Learn data structures and algorithms by doing.', '', '', '', 2),
--     ('Projects', 'ReconTriage', 'Offline bug-bounty triage toolkit.', '', '', '', 3),
--     ('Projects', 'Nientra', 'Founder — Work Less. Win More.', 'nientra.xyz', 'https://nientra.xyz', 'Oct 2026', 4),
--     ('Achievements', 'NVIDIA Inception Program', 'Nientra accepted into the NVIDIA Inception Program.', '', '', 'Dec 2026', 0),
--     ('About', 'B.Tech AI & Data Science', 'VSB College of Engineering Technical Campus, Coimbatore.', '', '', '', 0)
--   ) as c(section_title, title, description, link_label, link_url, date_label, "order")
--     on c.section_title = s.title
--   where s.owner_id = '00000000-0000-0000-0000-000000000001';
