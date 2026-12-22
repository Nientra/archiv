# Archiv — your learning, archived.

A folder-first learning portfolio. You show what you are learning as permanent,
organised proof, and every proof says where it came from.

- **Folders, not a feed.** Your learning lives in folders you name yourself
  (Hacking, Japanese, AI & Data Science, …). A visitor sees the folders, their
  counts and dates, and opens one to see its proofs.
- **Proofs with a source.** Each proof carries a photo, what you learned, and
  links. A proof is either **Verified** — checked server-side against the
  source it names (a public GitHub repo, a public LeetCode profile, or a
  certificate link that was fetched and found live) — or **Self-attested**.
  Nothing is shown as verified without a fetched source. A proof page keeps
  the verification ledger: what was fetched, from which URL, and when. An
  existing proof can be verified later from its own page. A certificate
  check proves the link loads; it does not confirm the issuer or the holder.
- **Visibility per proof.** Proofs are private by default. You choose which
  ones are public, and only public proofs (and their photos) are visible to
  anyone but you.
- **Sections.** Reorderable sections on your profile — Projects, Achievements,
  Skills, whatever you create. Pinned proofs sit first.
- **Public profile by username.** `/u/<username>` is the shareable profile.
  Only the owner can edit it. Logged-out visitors on the home page see the
  owner's public profile instead of a bare sign-in card (see
  `NEXT_PUBLIC_OWNER_USERNAME` below); the sign-in card is only the fallback
  when no owner profile exists yet.
- **Verified count.** The profile shows Skills, Proofs, Verified and Current
  Goal as stat cards — the verified count is the number of proofs whose
  source was actually fetched.
- **Starter content (owner only).** A fresh profile starts empty. The owner
  sees a one-tap "Load my starter folders & proofs" button while their
  profile is empty: 8 folders, 4 sections, 18 cards and 12 proofs from
  Subash's real work, with only the 3 pinned best proofs public. The same
  content is in `supabase/seed.sql` for the SQL editor. Nothing is ever
  seeded for anyone else, and demo mode still starts empty.
- **Share cards.** Any proof, skill, goal or the whole profile can be
  downloaded as a 1080×1350 PNG (canvas, no service): warm Goose style,
  a green "✓ Verified" badge with the checked source when verified, and a
  real QR code to the public profile. Sharing a card is the app's free
  marketing — every card links back to the live profile.
- **Reactions.** Likes and saves live in the `proof_reactions` table, so
  they survive a reload and work across devices. Counts are public on
  public proofs; reactions on a private proof stay with its owner.
- **Link previews.** `/u/<username>` and `/p/<id>` have real Open Graph
  metadata and a warm branded preview image (name, bio, stats / title,
  description, Verified badge), generated with `next/og`.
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
   `proofs`, `follows`, `proof_reactions`), the `public_profiles` view,
   indexes, Row Level Security policies, the `proof-photos` storage bucket
   and its per-user object policies.
3. **If your database was created before the reactions table existed** (it
   arrived with the v4 schema), run `supabase/migrations/001_reactions.sql`
   in the SQL editor too. It is idempotent — safe to run on a database that
   already has the table.
4. Copy the project URL and the **publishable / anon** key from
   **Project Settings → API** into `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   # Whose public profile logged-out visitors see on the home page.
   # Defaults to "subash" when unset.
   NEXT_PUBLIC_OWNER_USERNAME=subash
   ```

5. Restart `npm run dev`.

Sign-in is an email link or username + password (Supabase Auth). A profile
row is created on first sign-in by a database trigger, with a generated
unique username.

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
│   ├── page.tsx              # your own profile / public preview for visitors
│   ├── u/[username]/         # public profile (+ layout metadata, og image)
│   ├── p/[id]/               # proof page + verification ledger (+ og image)
│   ├── add/                  # add a proof
│   ├── folders/[id]/         # one folder
│   ├── skills/, days/        # skills tiles, calendar of proof days
│   ├── signin/, signup/, auth/callback/
│   └── api/verify/           # github, leetcode, certificate — server-side fetches
├── components/               # ProfileView, ProofCard, AddProofForm, ShareCardButton, VerifyProof, Chrome …
├── lib/
│   ├── supabase.ts           # Supabase backend
│   ├── demo.ts               # localStorage backend (same interface)
│   ├── store.ts              # backend switch
│   ├── starter.ts            # owner-only starter content (real facts only)
│   ├── reactions.ts          # liked/saved state (server in Supabase mode)
│   ├── verify.ts             # client helpers for the verify endpoints
│   ├── og.ts                 # server-only reads for metadata / OG images
│   ├── image.ts              # photo compression, with explicit errors
│   └── types.ts
└── supabase/
    ├── schema.sql            # tables, RLS, storage policies. No seed data.
    ├── seed.sql              # optional starter content (SQL editor)
    └── migrations/001_reactions.sql   # proof_reactions, for pre-v4 databases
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
