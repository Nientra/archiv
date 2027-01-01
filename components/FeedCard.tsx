"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { formatDateLabel, initials } from "@/lib/format";
import type { ExploreProof } from "@/lib/types";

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

const SOFT_COVERS = [
  { bg: "#e0f2fe", fg: "#0c4a6e" }, // sky
  { bg: "#fef3c7", fg: "#78350f" }, // sunshine
  { bg: "#dcfce7", fg: "#14532d" }, // mint
  { bg: "#ffedd5", fg: "#7c2d12" }, // coral
  { bg: "#ede9fe", fg: "#4c1d95" }, // lavender pastel
];

function softCoverFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return SOFT_COVERS[Math.abs(hash) % SOFT_COVERS.length];
}

export function FeedCard({
  item,
  avatar,
  onOpen,
}: {
  item: FeedItem;
  avatar?: string | null;
  onOpen?: () => void;
}) {
  const { proof, repeats } = item;
  const [broken, setBroken] = useState(false);
  const [faceBroken, setFaceBroken] = useState(false);
  const showPhoto = Boolean(proof.photoUrl) && !broken;
  const showFace = Boolean(avatar) && !faceBroken;
  const who = proof.ownerName || `@${proof.ownerUsername}`;
  const cover = softCoverFor(proof.id + proof.title);

  const inner = (
    <>
      {showPhoto ? (
        <div
          className="relative aspect-[16/10] w-full overflow-hidden border-b"
          style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={proof.photoUrl as string}
            alt={proof.title}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        </div>
      ) : (
        <div
          className="flex min-h-[168px] w-full flex-col justify-between gap-3 p-5"
          style={{ background: cover.bg, color: cover.fg }}
        >
          <span className="line-clamp-3 text-[20px] font-bold leading-[1.2] tracking-[-0.025em]">
            {proof.title}
          </span>
          {proof.description && (
            <p
              className="line-clamp-4 text-[13.5px] font-medium leading-[1.55]"
              style={{ opacity: 0.85 }}
            >
              {proof.description}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        {showPhoto && (
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-[15.5px] font-semibold leading-snug tracking-tight group-hover:underline">
              {proof.title}
            </h3>
            {proof.description && (
              <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
                {proof.description}
              </p>
            )}
          </div>
        )}

        <div
          className="mt-auto flex items-center justify-between gap-2 pt-3 text-[12px]"
          style={{ color: "var(--muted)" }}
        >
          <span className="flex min-w-0 items-center gap-2">
            {showFace ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar as string}
                alt={who}
                loading="lazy"
                onError={() => setFaceBroken(true)}
                className="h-5 w-5 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold"
                style={{ background: "var(--panel-2)", color: "var(--text)" }}
              >
                {initials(who)}
              </span>
            )}
            <span className="truncate font-medium" style={{ color: "var(--text-soft)" }}>
              {who}
            </span>
            <span className="mono shrink-0 text-[10.5px]" style={{ color: "var(--muted-2)" }}>
              {formatDateLabel(proof.date)}
              {repeats > 1 ? ` · +${repeats - 1}` : ""}
            </span>
          </span>

          {proof.verified && (
            <span
              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium"
              style={{ color: "var(--sage-ink)" }}
            >
              <Check size={11} strokeWidth={2.5} /> Verified
            </span>
          )}
        </div>
      </div>
    </>
  );

  const className =
    "group flex h-full w-full flex-col overflow-hidden rounded-3xl border text-left transition duration-200 hover:-translate-y-1 hover:shadow-lg";
  const style = {
    borderColor: "var(--line)",
    background: "var(--panel)",
    boxShadow: "var(--shadow-card)",
    textDecoration: "none",
    color: "inherit",
  } as const;

  if (onOpen) {
    return (
      <button type="button" onClick={onOpen} className={className} style={style}>
        {inner}
      </button>
    );
  }

  return (
    <Link href={`/p/${proof.id}`} className={className} style={style}>
      {inner}
    </Link>
  );
}
