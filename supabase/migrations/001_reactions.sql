-- ============================================================================
-- 001_reactions.sql — real reactions (proof_reactions)
-- ============================================================================
-- Run this in the Supabase SQL editor on a database created BEFORE the v4
-- section of supabase/schema.sql, which is where this table now lives.
-- Safe to run on a database that already has the table: every statement is
-- IF NOT EXISTS / DROP ... IF EXISTS, so re-running it is a no-op.
--
-- Shape: one row per (proof, user, kind). kind is 'like' or 'save'.
--   * Write: only your own rows (user_id = auth.uid()).
--   * Read: your own rows, plus rows on proofs you own, plus rows on public
--     proofs — so counts on a public post are readable by anyone who can
--     read the post, while reactions on a private proof stay with its owner.
-- ============================================================================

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
-- private post's reactions stay with its owner. Nobody can write a reaction
-- as someone else.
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
