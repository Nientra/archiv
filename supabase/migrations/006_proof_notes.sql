-- ============================================================================
-- 006_proof_notes.sql — visitor feedback notes on proofs with review_requested
-- ============================================================================
-- Allows visitors to leave a 1-line note on a public proof ONLY when its owner
-- has enabled "Open for feedback" (proofs.review_requested = true).
-- Safe to re-run.
-- ============================================================================

create table if not exists public.proof_notes (
  id uuid primary key default gen_random_uuid(),
  proof_id uuid not null references public.proofs (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null default 'Anonymous' check (length(btrim(author_name)) between 1 and 40),
  role text not null default 'Peer' check (length(btrim(role)) between 1 and 24),
  note text not null check (length(btrim(note)) between 1 and 280),
  created_at timestamptz not null default now()
);

alter table public.proof_notes enable row level security;
create index if not exists proof_notes_proof_idx on public.proof_notes (proof_id, created_at asc);

grant select, insert on public.proof_notes to anon, authenticated;
grant delete on public.proof_notes to authenticated;

drop policy if exists proof_notes_select_visible on public.proof_notes;
create policy proof_notes_select_visible on public.proof_notes
  for select using (
    exists (
      select 1 from public.proofs p
      where p.id = proof_notes.proof_id
        and (p.visibility = 'public' or p.owner_id = auth.uid())
    )
  );

drop policy if exists proof_notes_insert_open on public.proof_notes;
create policy proof_notes_insert_open on public.proof_notes
  for insert with check (
    exists (
      select 1 from public.proofs p
      where p.id = proof_notes.proof_id
        and (
          p.owner_id = auth.uid()
          or (p.visibility = 'public' and p.review_requested = true)
        )
    )
  );

drop policy if exists proof_notes_delete_owner on public.proof_notes;
create policy proof_notes_delete_owner on public.proof_notes
  for delete using (
    author_id = auth.uid()
    or exists (
      select 1 from public.proofs p
      where p.id = proof_notes.proof_id
        and p.owner_id = auth.uid()
    )
  );
