"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  ExternalLink,
  Share2,
  User,
  X,
} from "lucide-react";
import { formatDateLabel, initials } from "@/lib/format";
import type { ExploreProof } from "@/lib/types";

export function ExploreReelsViewer({
  proofs,
  avatars,
  startIndex,
  onSeen,
  onClose,
}: {
  proofs: ExploreProof[];
  avatars: Map<string, string | null>;
  startIndex: number;
  onSeen?: (id: string) => void;
  onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(startIndex);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Scroll immediately to the tapped proof on open
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = startIndex * el.clientHeight;
  }, [startIndex]);

  // Mark the currently visible reel as seen so future visits push it lower
  useEffect(() => {
    const current = proofs[activeIndex];
    if (current) onSeen?.(current.id);
  }, [activeIndex, proofs, onSeen]);

  // Lock background page scroll while viewer is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Keyboard navigation: ArrowUp, ArrowDown, Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown" || e.key === "j") scrollByOne(1);
      if (e.key === "ArrowUp" || e.key === "k") scrollByOne(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, proofs.length]);

  function scrollByOne(delta: number) {
    const el = containerRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(proofs.length - 1, activeIndex + delta));
    el.scrollTo({ top: next * el.clientHeight, behavior: "smooth" });
    setActiveIndex(next);
  }

  async function shareProof(id: string) {
    const url = `${window.location.origin}/p/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: "#07090e", color: "#f8fafc" }}
      role="dialog"
      aria-modal="true"
      aria-label="Proof reels viewer"
    >
      {/* Top floating bar */}
      <div className="pointer-events-none fixed left-0 right-0 top-0 z-20 flex items-center justify-between px-4 py-3.5">
        <span
          className="pointer-events-auto rounded-full px-3 py-1 font-mono text-[11px] font-semibold backdrop-blur-md"
          style={{ background: "rgba(15,23,42,0.65)", border: "1px solid rgba(255,255,255,0.14)" }}
        >
          {activeIndex + 1} / {proofs.length}
        </span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close viewer"
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-md transition hover:scale-105"
          style={{ background: "rgba(15,23,42,0.7)", border: "1px solid rgba(255,255,255,0.18)", color: "#fff" }}
        >
          <X size={18} />
        </button>
      </div>

      {/* Desktop prev/next side controls */}
      {proofs.length > 1 && (
        <div className="fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-2 md:flex">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => scrollByOne(-1)}
            aria-label="Previous proof"
            className="flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition disabled:opacity-30"
            style={{ background: "rgba(15,23,42,0.7)", borderColor: "rgba(255,255,255,0.18)", color: "#fff" }}
          >
            <ChevronUp size={20} />
          </button>
          <button
            type="button"
            disabled={activeIndex >= proofs.length - 1}
            onClick={() => scrollByOne(1)}
            aria-label="Next proof"
            className="flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition disabled:opacity-30"
            style={{ background: "rgba(15,23,42,0.7)", borderColor: "rgba(255,255,255,0.18)", color: "#fff" }}
          >
            <ChevronDown size={20} />
          </button>
        </div>
      )}

      {/* Vertical scroll-snap feed */}
      <div
        ref={containerRef}
        className="h-screen w-full overflow-y-auto"
        style={{
          scrollSnapType: "y mandatory",
          scrollbarWidth: "none",
        }}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientHeight > 0) {
            const idx = Math.round(el.scrollTop / el.clientHeight);
            if (idx !== activeIndex && idx >= 0 && idx < proofs.length) {
              setActiveIndex(idx);
            }
          }
        }}
      >
        {proofs.map((proof) => {
          const avatar = avatars.get(proof.ownerUsername) ?? null;
          return (
            <article
              key={proof.id}
              className="relative flex h-screen w-full items-center justify-center px-3 py-14 sm:px-6"
              style={{ scrollSnapAlign: "start", scrollSnapStop: "always" }}
            >
              <div
                className="relative flex h-full w-full max-w-[460px] flex-col justify-end overflow-hidden rounded-3xl border shadow-2xl lg:max-w-[760px]"
                style={{
                  borderColor: "rgba(255,255,255,0.12)",
                  background: proof.photoUrl
                    ? "#0b0f19"
                    : "radial-gradient(500px 320px at 80% 15%, rgba(99,102,241,0.35), transparent 65%), radial-gradient(420px 300px at 15% 85%, rgba(16,185,129,0.22), transparent 60%), #111827",
                }}
              >
                {proof.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={proof.photoUrl}
                    alt={proof.title}
                    className="absolute inset-0 h-full w-full object-cover lg:object-contain"
                    loading="lazy"
                  />
                )}

                {/* Legibility scrim */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(7,9,14,0.15) 0%, rgba(7,9,14,0.08) 40%, rgba(7,9,14,0.88) 100%)",
                  }}
                />

                {/* Right floating reel action rail */}
                <div className="absolute bottom-24 right-3.5 z-10 flex flex-col items-center gap-3">
                  <Link
                    href={`/u/${proof.ownerUsername}`}
                    title={`View @${proof.ownerUsername}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition hover:scale-105"
                    style={{ background: "rgba(15,23,42,0.65)", borderColor: "rgba(255,255,255,0.2)", color: "#fff" }}
                  >
                    <User size={18} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void shareProof(proof.id)}
                    title="Copy proof link"
                    aria-label="Share proof"
                    className="flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition hover:scale-105"
                    style={{ background: "rgba(15,23,42,0.65)", borderColor: "rgba(255,255,255,0.2)", color: "#fff" }}
                  >
                    {copiedId === proof.id ? <Check size={18} style={{ color: "#34d399" }} /> : <Share2 size={18} />}
                  </button>
                  <Link
                    href={`/p/${proof.id}`}
                    title="Open full proof page"
                    aria-label="Open full proof"
                    className="flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition hover:scale-105"
                    style={{ background: "rgba(99,102,241,0.88)", borderColor: "rgba(255,255,255,0.28)", color: "#fff" }}
                  >
                    <ExternalLink size={17} />
                  </Link>
                </div>

                {/* Bottom info overlay */}
                <div className="relative z-10 space-y-2.5 p-5 pr-16">
                  <Link href={`/u/${proof.ownerUsername}`} className="inline-flex items-center gap-2.5">
                    {avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatar} alt={proof.ownerName} className="h-9 w-9 rounded-full border border-white/30 object-cover" />
                    ) : (
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[12px] font-bold"
                        style={{ background: "#4f46e5", color: "#fff" }}
                      >
                        {initials(proof.ownerName || proof.ownerUsername)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold leading-tight text-white">
                        {proof.ownerName}
                      </p>
                      <p className="font-mono text-[10px] text-white/70">
                        @{proof.ownerUsername} · {formatDateLabel(proof.date)}
                      </p>
                    </div>
                  </Link>

                  <div>
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        background: proof.verified ? "rgba(16,185,129,0.22)" : "rgba(255,255,255,0.14)",
                        color: proof.verified ? "#6ee7b7" : "#e2e8f0",
                        border: proof.verified ? "1px solid rgba(52,211,153,0.4)" : "1px solid rgba(255,255,255,0.22)",
                      }}
                    >
                      {proof.verified ? <Check size={10} strokeWidth={3} /> : <Circle size={8} />}
                      {proof.verified ? "Verified" : "Self-attested"}
                    </span>
                  </div>

                  <h2 className="text-[20px] font-bold leading-snug text-white">{proof.title}</h2>
                  {proof.description && (
                    <p className="line-clamp-3 text-[13px] leading-relaxed text-white/80">
                      {proof.description}
                    </p>
                  )}

                  <Link
                    href={`/p/${proof.id}`}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-indigo-300 hover:underline"
                  >
                    Open full proof <ExternalLink size={12} />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
