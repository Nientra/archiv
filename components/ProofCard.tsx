"use client";

import { ArrowRight, ImageOff, Link2, Pin } from "lucide-react";
import type { Proof } from "@/lib/types";
import { formatDateLabel } from "./ProfileHeader";

export default function ProofCard({
  proof,
  folderName,
  onOpen,
  pinned = false,
}: {
  proof: Proof;
  folderName?: string;
  onOpen?: (proof: Proof) => void;
  pinned?: boolean;
}) {
  const inner = (
    <>
      <div className="relative h-40 overflow-hidden rounded-t-2xl bg-gradient-to-br from-peach-200 via-cream-200 to-sage-100 dark:from-[#4d382a] dark:via-[#3b2a1e] dark:to-[#2e3a28]">
        {proof.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={proof.photoUrl} alt={proof.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--muted)]">
            <ImageOff size={28} />
            <span className="px-4 text-center font-display text-sm italic">Photo proof — add one next time</span>
          </div>
        )}
        {pinned && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-cocoa-700 shadow-sm">
            <Pin size={12} className="text-gold-500" /> Pinned
          </span>
        )}
      </div>
      <div className="p-4">
        {folderName && (
          <span className="inline-block rounded-full bg-peach-100 px-2.5 py-0.5 text-xs font-semibold text-sunset-600 dark:bg-[var(--accent-soft)] dark:text-peach-200">
            {folderName}
          </span>
        )}
        <h3 className="mt-2 font-display text-xl font-bold leading-snug">{proof.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[var(--muted)]">{proof.description}</p>
        <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <span>{formatDateLabel(proof.date)}</span>
          <span className="inline-flex items-center gap-3">
            {proof.links.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-2 py-0.5 font-semibold text-sage-500 dark:bg-[#2e3a28] dark:text-sage-300">
                <Link2 size={12} /> {proof.links.length} {proof.links.length === 1 ? "proof link" : "proof links"}
              </span>
            )}
            <ArrowRight size={15} className="text-[var(--accent)]" />
          </span>
        </div>
      </div>
    </>
  );

  const cls = "card-warm block w-full overflow-hidden rounded-2xl text-left transition hover:-translate-y-0.5 hover:shadow-warm";
  if (onOpen) {
    return (
      <button type="button" onClick={() => onOpen(proof)} className={cls}>
        {inner}
      </button>
    );
  }
  return <article className={cls}>{inner}</article>;
}
