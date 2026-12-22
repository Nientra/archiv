# Archiv — your learning, archived.

A folder-first learning portfolio. You show what you are learning as permanent,
organised proof, and every proof says where it came from.

- **Folders, not a feed.** Your learning lives in folders you name yourself
  (Hacking, Japanese, AI & Data Science, …). A visitor sees the folders, their
  counts and dates, and opens one to see its proofs.
- **Proofs with a source.** Each proof carries a photo, what you learned, and
  links. A proof is either **Verified** — checked server-side against the
  source it names (a public GitHub repo, a public LeetCode profile) — or
  **Self-attested**. Nothing is shown as verified without a fetched source.
  A proof page keeps the verification ledger: what was fetched, from which
  URL, and when.
- **Visibility per proof.** Proofs are private by default. You choose which
  ones are public, and only public proofs (and their photos) are visible to
  anyone but you.
- **Sections.** Reorderable sections on your profile — Projects, Achievements,
  Skills, whatever you create. Pinned proofs sit first.
- **Public profile by username.** `/u/<username>` is the shareable profile.
  Only the owner can edit it.
- **No gamification.** No streak, no XP, no levels. The only progress shown is
  a "Current Goal" card you set yourself.

## Stack

Next.js 14 (App Router) · React 18 · Tailwind · Supabase (Postgres, Auth,
Storage) · no other services.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

**Demo mode needs no keys.** With no Supabase environment variables the app
runs on `localStorage`: you can create folders, sections and proofs and they
persist in that browser. Nothing leaves it. Demo mode starts empty — there is
no seed content, so nothing on screen ever looks like a record that is not
yours.

## Set up Supabase

1. Create a project at https://supabase.com/dashboard.
2. Open the **SQL Editor** and run the whole of `supabase/schema.sql`. It
   creates the tables (`profiles`, `folders`, `sections`, `section_cards`,
   `proofs`, `follows`), the `public_profiles` view, indexes, Row Level
   Security policies, the `proof-photos` storage bucket and its per-user
   object policies.
3. Copy the project URL and the **publishable / anon** key from
   **Project Settings → API** into `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

4. Restart `npm run dev`.

Sign-in is an email link (Supabase Auth). A profile row is created on first
sign-in by a database trigger, with a generated unique username.

## Deploy to Vercel

1. Import the repo in Vercel.
2. Set the same three environment variables. `NEXT_PUBLIC_APP_URL` must be the
   deployed origin, because it is used for share and Open Graph links.
3. Deploy. Defaults for a Next.js app apply; no build settings need changing.

With the Supabase variables unset, a deployment still works in demo mode.

## Project structure

```
archiv/
├── app/
│   ├── page.tsx              # your own profile / sign-in gate
│   ├── u/[username]/         # public profile
│   ├── p/[id]/               # proof page + verification ledger
│   ├── add/                  # add a proof
│   ├── folders/[id]/         # one folder
│   ├── skills/, days/        # skills tiles, calendar of proof days
│   ├── signin/, auth/callback/
│   └── api/verify/           # github, leetcode — server-side fetches
├── components/               # ProfileView, ProofCard, AddProofForm, Chrome …
├── lib/
│   ├── supabase.ts           # Supabase backend
│   ├── demo.ts               # localStorage backend (same interface)
│   ├── store.ts              # backend switch
│   ├── verify.ts             # client helpers for the verify endpoints
│   ├── image.ts              # photo compression, with explicit errors
│   └── types.ts
└── supabase/schema.sql       # tables, RLS, storage policies. No seed data.
```

## Security model

- Row Level Security is on for every table. No table holding account data is
  world-readable: public fields go through the `public_profiles` view.
- A proof is readable by its owner only until `visibility` is set to `public`.
  The read policy enforces that, so a private proof cannot be fetched with the
  public key, even if its id is known.
- Writes are owner-only: every write policy checks `auth.uid()` against the
  owning row.
- `follows` is not world-readable; you can see your own follow rows.
- Storage objects live under `<uid>/…` and only that user can insert,
  overwrite or delete them. The bucket is public so a public proof's photo can
  be displayed, but objects cannot be listed by strangers.
- Verification fetches happen on the server (`app/api/verify/*`) against
  public sources only, with no user token.

## Status

Deployed on Vercel (Hobby) against a Supabase free-plan project. Free-tier
limits apply on both sides.
