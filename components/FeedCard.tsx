"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Circle, Play } from "lucide-react";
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

/** Deterministic rich mesh gradient for text-only proof covers (no flat empty cards!). */
const COVER_GRADIENTS = [
  "radial-gradient(360px 180px at 85% 15%, rgba(99,102,241,0.42), transparent 65%), radial-gradient(320px 180px at 10% 90%, rgba(16,185,129,0.28), transparent 60%), linear-gradient(135deg, #0f172a, #1e1b4b)",
  "radial-gradient(360px 180px at 15% 20%, rgba(20,184,166,0.38), transparent 65%), radial-gradient(300px 160px at 90% 85%, rgba(56,189,248,0.28), transparent 60%), linear-gradient(135deg, #0a192f, #112240)",
  "radial-gradient(360px 180px at 80% 80%, rgba(244,63,94,0.34), transparent 65%), radial-gradient(320px 160px at 15% 15%, rgba(139,92,246,0.32), transparent 60%), linear-gradient(135deg, #18181b, #2e1065)",
  "radial-gradient(360px 180px at 20% 80%, rgba(245,158,11,0.32), transparent 65%), radial-gradient(320px 180px at 85% 15%, rgba(99,102,241,0.32), transparent 60%), linear-gradient(135deg, #0f172a, #1e293b)",
];

function coverFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return COVER_GRADIENTS[Math.abs(hash) % COVER_GRADIENTS.length];
}

export function FeedCard({ item, avatar }: { item: FeedItem; avatar?: string | null }) {
  const { proof, repeats } = item;
  const [broken, setBroken] = useState(false);
  const [faceBroken, setFaceBroken] = useState(false);
  const showPhoto = Boolean(proof.photoUrl) && !broken;
  const showFace = Boolean(avatar) && !faceBroken;
  const who = proof.ownerName || `@${proof.ownerUsername}`;

  return (
    <Link
      href={`/p/${proof.id}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-[22px] border transition duration-200 hover:-translate-y-1 hover:shadow-xl"
      style={{
        borderColor: "var(--line)",
        background: "var(--panel)",
        boxShadow: "var(--shadow-card)",
        textDecoration: "none",
        color: "inherit",
      }}
    >
      {/* Visual Cover: crisp photo OR rich deterministic Studio gradient */}
      <div
        className="relative aspect-[16/10] w-full overflow-hidden"
        style={{ background: showPhoto ? "var(--panel-2)" : coverFor(proof.id + proof.title) }}
      >
        {showPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={proof.photoUrl as string}
            alt={proof.title}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-end p-4">
            <span
              className="line-clamp-2 text-[22px] font-normal leading-[1.12] text-white/95"
              style={{ fontFamily: "var(--font-editorial, Georgia, serif)" }}
            >
              {proof.title}
            </span>
          </div>
        )}

        {/* Top floating status pill */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md"
            style={{
              background: proof.verified ? "rgba(16,185,129,0.88)" : "rgba(15,23,42,0.58)",
              color: "#ffffff",
              border: proof.verified ? "1px solid rgba(255,255,255,0.28)" : "1px solid rgba(255,255,255,0.18)",
            }}
          >
            {proof.verified ? <BadgeCheck size={11} /> : <Circle size={8} />}
            {proof.verified ? "Verified" : "Self-attested"}
          </span>

          <span
            className="flex h-7 w-7 items-center justify-center rounded-full opacity-0 backdrop-blur-md transition group-hover:opacity-100"
            style={{ background: "rgba(15,23,42,0.65)", color: "#fff" }}
            title="Open reel"
          >
            <Play size={11} fill="currentColor" />
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-[15.5px] font-bold leading-snug tracking-tight group-hover:underline">
            {proof.title}
          </h3>
          {proof.description && (
            <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
              {proof.description}
            </p>
          )}
        </div>

        {/* Author + date footer */}
        <div
          className="mt-auto flex items-center justify-between gap-2 border-t pt-3"
          style={{ borderColor: "var(--line)" }}
        >
          <span className="flex min-w-0 items-center gap-2">
            {showFace ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar as string}
                alt={who}
                loading="lazy"
                onError={() => setFaceBroken(true)}
                className="h-6 w-6 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold"
                style={{ background: "var(--peach)", color: "var(--accent-deep)" }}
              >
                {initials(who)}
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-[12px] font-semibold leading-tight">{who}</span>
              <span className="mono block truncate text-[9.5px]" style={{ color: "var(--muted-2)" }}>
                {formatDateLabel(proof.date)}
                {repeats > 1 ? ` · +${repeats - 1}` : ""}
              </span>
            </span>
          </span>

          <ArrowUpRight
            size={15}
            className="shrink-0 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            style={{ color: "var(--accent)" }}
          />
        </div>
      </div>
    </Link>
  );
}
