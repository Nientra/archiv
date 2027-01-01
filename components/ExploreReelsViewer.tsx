"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  ExternalLink,
  Share2,
  User,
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

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = startIndex * el.clientHeight;
  }, [startIndex]);

  useEffect(() => {
    const current = proofs[activeIndex];
    if (current) onSeen?.(current.id);
  }, [activeIndex, proofs, onSeen]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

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
      className="fixed inset-0 z-50 bg-[#050608] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Proof viewer"
    >
      {/* Clean top-left back button — no "1 / 4" counter pill */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Back to Explore"
        className="fixed left-3 top-3 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition hover:bg-black/80"
        style={{ border: "1px solid rgba(255,255,255,0.14)" }}
      >
        <ArrowLeft size={19} />
      </button>

      {/* Desktop up/down navigation buttons */}
      {proofs.length > 1 && (
        <div className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 md:flex">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => scrollByOne(-1)}
            aria-label="Previous proof"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 disabled:opacity-25"
          >
            <ChevronUp size={20} />
          </button>
          <button
            type="button"
            disabled={activeIndex >= proofs.length - 1}
            onClick={() => scrollByOne(1)}
            aria-label="Next proof"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 disabled:opacity-25"
          >
            <ChevronDown size={20} />
          </button>
        </div>
      )}

      {/* Full-screen vertical scroll-snap feed */}
      <div
        ref={containerRef}
        className="h-[100dvh] w-full overflow-y-auto"
        style={{ scrollSnapType: "y mandatory", scrollbarWidth: "none" }}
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
              className="relative flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#050608]"
              style={{ scrollSnapAlign: "start", scrollSnapStop: "always" }}
            >
              {/* Soft blurred ambient backdrop of the same photo (Instagram Story look) */}
              {proof.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={proof.photoUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-3xl"
                />
              )}

              {/* Media stage — flex-1, ALWAYS object-contain so certificates & decks NEVER crop */}
              <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2 pb-2 pt-14 sm:px-8">
                {proof.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={proof.photoUrl}
                    alt={proof.title}
                    className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
                    loading="lazy"
                  />
                ) : (
                  <div className="max-w-[520px] px-6 text-center">
                    <h2 className="text-[28px] font-bold leading-tight text-white sm:text-[36px]">
                      {proof.title}
                    </h2>
                    {proof.description && (
                      <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                        {proof.description}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Clean bottom footer bar — sits BELOW the media so text NEVER covers images */}
              <div
                className="relative z-20 flex items-end justify-between gap-3 border-t border-white/10 bg-[#0b0d12]/90 px-4 pb-6 pt-3.5 backdrop-blur-md sm:px-8"
                style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/u/${proof.ownerUsername}`}
                      className="inline-flex items-center gap-2 hover:underline"
                    >
                      {avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatar} alt={proof.ownerName} className="h-7 w-7 rounded-full object-cover ring-1 ring-white/25" />
                      ) : (
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                          {initials(proof.ownerName || proof.ownerUsername)}
                        </span>
                      )}
                      <span className="text-[13px] font-semibold text-white">
                        {proof.ownerName}
                      </span>
                    </Link>

                    <span className="font-mono text-[10.5px] text-white/55">
                      · {formatDateLabel(proof.date)}
                    </span>

                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        background: proof.verified ? "rgba(34,197,94,0.18)" : "rgba(255,255,255,0.12)",
                        color: proof.verified ? "#4ade80" : "#e2e8f0",
                      }}
                    >
                      {proof.verified ? <Check size={10} strokeWidth={3} /> : <Circle size={8} />}
                      {proof.verified ? "Verified" : "Self-attested"}
                    </span>
                  </div>

                  {proof.photoUrl && (
                    <h2 className="line-clamp-2 text-[16px] font-bold leading-snug text-white">
                      {proof.title}
                    </h2>
                  )}
                  {proof.photoUrl && proof.description && (
                    <p className="line-clamp-2 text-[12.5px] leading-relaxed text-white/70">
                      {proof.description}
                    </p>
                  )}
                </div>

                {/* Compact clean icon rail aligned cleanly at bottom-right */}
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/u/${proof.ownerUsername}`}
                    title={`View @${proof.ownerUsername}`}
                    aria-label="View profile"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                  >
                    <User size={17} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void shareProof(proof.id)}
                    title="Copy proof link"
                    aria-label="Share proof"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                  >
                    {copiedId === proof.id ? <Check size={17} className="text-emerald-400" /> : <Share2 size={17} />}
                  </button>
                  <Link
                    href={`/p/${proof.id}`}
                    title="Open full proof"
                    aria-label="Open full proof"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-500"
                  >
                    <ExternalLink size={16} />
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
