"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { formatDateLabel, initials } from "@/lib/format";
import type { ExploreProof } from "@/lib/types";

/** Words that carry no meaning for "is this the same post twice?". */
const STOP = new Set(["the", "a", "an", "we", "got", "into", "of", "and", "to", "our", "is", "in", "for", "with", "my"]);

function words(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
}

/**
 * Two proofs from the same person on the same day that say the same thing are
 * one event posted twice. They collapse into a single card so a feed reads
 * one-by-one instead of repeating itself; the card says how many it stands for.
 */
export function sameStory(a: ExploreProof, b: ExploreProof): boolean {
  if (a.ownerUsername !== b.ownerUsername) return false;
  if ((a.date || "").slice(0, 10) !== (b.date || "").slice(0, 10)) return false;
  const wa = words(a.title);
  const wb = words(b.title);
  if (!wa.size || !wb.size) return false;
  let shared = 0;
  wa.forEach((w) => {
    if (wb.has(w)) shared += 1;
  });
  return shared / Math.min(wa.size, wb.size) >= 0.5;
}

export type FeedItem = { proof: ExploreProof; repeats: number };

export function buildFeed(proofs: ExploreProof[]): FeedItem[] {
  const out: FeedItem[] = [];
  for (const proof of proofs) {
    const twin = out.find((item) => sameStory(item.proof, proof));
    if (twin) {
      twin.repeats += 1;
      continue;
    }
    out.push({ proof, repeats: 1 });
  }
  return out;
}

/** One proof, one card: who posted it, what it is, the photo if there is one. */
export function FeedCard({ item, avatar }: { item: FeedItem; avatar?: string | null }) {
  const { proof, repeats } = item;
  const [broken, setBroken] = useState(false);
  const [faceBroken, setFaceBroken] = useState(false);
  const showPhoto = Boolean(proof.photoUrl) && !broken;
  const showFace = Boolean(avatar) && !faceBroken;
  const who = proof.ownerName || `@${proof.ownerUsername}`;

  return (
    <Link href={`/p/${proof.id}`} className="feed-card">
      <span className="feed-head">
        <span className="feed-face">
          {showFace ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar as string} alt="" loading="lazy" onError={() => setFaceBroken(true)} />
          ) : (
            initials(who)
          )}
        </span>
        <span className="feed-who">
          <span className="feed-name">{who}</span>
          <span className="mono feed-sub">
            @{proof.ownerUsername} · {formatDateLabel(proof.date)}
            {repeats > 1 ? ` · ${repeats} posts` : ""}
          </span>
        </span>
        {proof.verified && (
          <span className="feed-tick" title="Verified against its source">
            <BadgeCheck size={13} />
            <span>Verified</span>
          </span>
        )}
      </span>

      {showPhoto && (
        <span className="feed-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={proof.photoUrl as string} alt="" loading="lazy" onError={() => setBroken(true)} />
        </span>
      )}

      <span className="feed-title">{proof.title}</span>
      {proof.description && <span className="feed-desc">{proof.description}</span>}
      <span className="feed-open">Read proof</span>
    </Link>
  );
}
