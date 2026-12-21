# Archiv — Your learning, archived.

A folder-first learning portfolio. Show what you're learning, day by day, as
permanent, organised proof — not as posts buried in a feed.

- **Folders, not a feed.** Your learning lives in folders you name yourself
  (Hacking, Japanese, AI & Data Science, …). A visitor sees the folders,
  their counts and dates, and opens one to see its proofs.
- **Proof cards.** Every day you can add a proof: a photo, what you learned,
  and links that prove it (repo, write-up, video, certificate page). Proofs
  are grouped by month inside a folder, can be pinned, searched and sorted.
- **Sections.** Reorderable sections on your profile — Projects,
  Achievements, Skills, Learnings, whatever you create.
- **Public profiles by username.** Anyone can view a profile; only the owner
  can edit it. Visitors can follow and share.
- **No gamification.** No streak, no XP, no levels, no flames, no
  badges-as-game. The only progress shown is a "Current Goal" card you set
  yourself (for example: JLPT N4, 68% there).

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

**Demo mode works with no keys at all.** If no Supabase credentials are
set, the app runs in demo mode and saves everything to the browser's
localStorage. You can add folders, proofs and sections and they persist on
your machine. Nothing leaves your browser.

## Set up Supabase (real saving)

1. Create a project at https://supabase.com/dashboard.
2. In the Supabase dashboard, open the **SQL Editor** and run the whole of
   `supabase/schema.sql`. It creates the tables (`profiles`, `folders`,
   `sections`, `section_cards`, `proofs`, `follows`), indexes, and Row Level
   Security policies (public read, owner-only write).
3. Create the **`proof-photos`** storage bucket:
   - Either run the commented storage block at the bottom of
     `supabase/schema.sql` in the SQL Editor,
   - or create it in the dashboard under **Storage** and mark it **public**.
   Without the bucket, photo uploads return `null` and proofs save without
   a photo.
4. Copy your project's URL and anon key from **Project Settings → API** into
   a `.env.local` file in the project root:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

5. Restart `npm run dev`.

### Seed data

The commented seed section at the bottom of `supabase/schema.sql` inserts
the demo profile (Subash, Coimbatore, India) with his real folders and
sections. Run it manually if you want the same starting content in
Supabase that the demo mode ships with. Everything in it is a verified
real fact — his degree (B.Tech AI & Data Science, VSB College of
Engineering Technical Campus), his startup Nientra
("Work Less. Win More.", https://nientra.xyz), his real projects
(TrackMe — a live free Android app — MockMentor, DSA Quest, ReconTriage),
and Nientra's acceptance into the NVIDIA Inception Program (Dec 2026).
The goal "JLPT N4" at 68% is an editable sample, not an exam score — no
certificate, score, or credential is claimed anywhere.

## Demo mode vs Supabase mode

The switch is automatic, based on environment variables:

| Env vars present? | Mode | Where data lives |
| --- | --- | --- |
| No (`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` unset) | Demo | Browser localStorage |
| Yes | Supabase | Your Supabase project |

`lib/supabase.ts` exposes `isSupabaseConfigured()` so the front-end can
tell which mode it is in. In demo mode every Supabase call is safe: reads
return `null` / empty arrays and writes throw a clear
`Error('Supabase not configured')`, so the front-end falls back to the
local demo store.

## Deploy to Vercel

1. Push the repo to GitHub.
2. In Vercel, **Import Project** and select the repo.
3. Set the same environment variables as in `.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `NEXT_PUBLIC_APP_URL` (set this to your deployed URL, e.g.
   `https://archiv.vercel.app`).
4. Deploy. No build settings need changing — the defaults for a Next.js
   app apply.

Without the Supabase variables, a Vercel deployment still works: it runs
in demo mode (each visitor gets their own localStorage data).

## Project structure

```
archiv/
├── app/                  # Next.js App Router pages (front-end scaffold)
├── components/           # UI components
├── lib/
│   ├── supabase.ts       # Supabase client + data layer (this backend layer)
│   ├── seed.ts           # Demo seed data (real facts only)
│   └── store.ts          # Demo-mode localStorage store
├── supabase/
│   └── schema.sql        # Full Postgres schema, RLS policies, seed SQL
├── package.json
└── README.md
```

### Data layer (`lib/supabase.ts`)

- `supabase` — the client, or `null` when env vars are unset.
- `isSupabaseConfigured()` — `true` when Supabase is wired up.
- Types defined locally (no dependency on `lib/types.ts`): `Profile`,
  `Folder`, `Section`, `SectionCard`, `ProofLink`, `Proof`. Database
  snake_case columns are mapped to camelCase fields
  (`avatar_url` → `avatarUrl`, `goal_progress` → `goalProgress`, …).
- Data API: `getProfile`, `getFolders`, `addFolder`, `renameFolder`,
  `deleteFolder`, `getSections`, `getSectionCards`, `addSectionCard`,
  `updateSectionCard`, `deleteSectionCard`, `moveSectionCard`, `getProofs`,
  `addProof`, `updateProof`, `deleteProof`, `togglePin`, `getPostedDays`,
  `isFollowing`, `toggleFollow`.
- `uploadProofPhoto(file)` — uploads to the `proof-photos` bucket and
  returns the public URL, or `null` when Supabase is not configured.

### Security model

Row Level Security is enabled on every table. Anyone (including anonymous
visitors) can read — a portfolio is meant to be viewed. Writes are
restricted to the owning user: the app maps the Supabase auth user id to
`profiles.id` on signup, and every write policy checks
`auth.uid()` against the owning profile id. Photo uploads require a
signed-in user; photo reads are public.

## What still needs you

- **Your own Supabase project + keys** — create the project, run the
  schema, create the `proof-photos` bucket, and paste the URL + anon key
  into `.env.local` (locally) and into Vercel (for deployment).
- **A Vercel account** if you want it hosted (free tier is enough).
- Nothing else. The app is not deployed or live anywhere yet — do not
  treat any URL as live until you have deployed it yourself.
