import type { ExploreProof } from "./types";

const SEEN_KEY = "archiv-seen-proofs-v1";
const MAX_SEEN = 500;

export function getSeenProofIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function markProofSeen(id: string): void {
  if (typeof window === "undefined" || !id) return;
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const next = [...list.filter((x) => x !== id), id].slice(-MAX_SEEN);
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Transparent quality + freshness score for /explore.
 * Already-seen proofs are pushed lower (-8) so fresh unseen work stays on top
 * without leaving Explore blank on smaller communities.
 */
export function scoreExploreProof(proof: ExploreProof, seenIds?: Set<string>): number {
  let score = 0;

  if (proof.verified) score += 5;
  if (proof.photoUrl) score += 3;
  if ((proof.description ?? "").trim().length >= 30) score += 2;

  // Freshness boost: +4 today, fading linearly over 21 days.
  const dateMs = Date.parse(proof.date.length === 10 ? `${proof.date}T00:00:00` : proof.date);
  if (Number.isFinite(dateMs)) {
    const ageDays = Math.max(0, (Date.now() - dateMs) / (1000 * 60 * 60 * 24));
    const freshness = Math.max(0, 1 - ageDays / 21) * 4;
    score += freshness;
  }

  if (seenIds?.has(proof.id)) {
    score -= 8;
  }

  return score;
}

/**
 * Ranks public proofs by score, pushing already-seen proofs below unseen ones,
 * with a light diversity cap so one user does not monopolize the top slots.
 */
export function rankExploreProofs(proofs: ExploreProof[], seenIds?: Set<string>): ExploreProof[] {
  const scored = [...proofs].sort(
    (a, b) => scoreExploreProof(b, seenIds) - scoreExploreProof(a, seenIds),
  );
  if (scored.length <= 2) return scored;

  const top: ExploreProof[] = [];
  const rest: ExploreProof[] = [];
  const authorCounts = new Map<string, number>();

  for (const item of scored) {
    const key = item.ownerUsername || item.ownerName;
    const count = authorCounts.get(key) ?? 0;
    if (top.length < 6 && count >= 1) {
      rest.push(item);
      continue;
    }
    top.push(item);
    authorCounts.set(key, count + 1);
  }

  return [...top, ...rest];
}
