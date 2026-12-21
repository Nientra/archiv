"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, Folder as FolderIcon } from "lucide-react";
import type { Folder, Proof } from "@/lib/types";

export default function FolderRow({
  folders,
  proofCounts,
  lastProofDate,
}: {
  folders: Folder[];
  proofCounts: Record<string, number>;
  lastProofDate: Record<string, string>;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(false);

  function onScroll() {
    const el = rowRef.current;
    if (!el) return;
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
  }

  function scrollRight() {
    rowRef.current?.scrollBy({ left: 320, behavior: "smooth" });
  }

  if (folders.length === 0) return null;

  return (
    <section aria-label="Skill folders" className="relative">
      <div className="flex items-baseline justify-between">
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
          <FolderIcon size={20} className="text-[var(--accent)]" /> Skill Folders
        </h2>
        <span className="text-xs font-medium text-[var(--muted)]">Scroll sideways →</span>
      </div>

      <div className="relative mt-4">
        <div ref={rowRef} onScroll={onScroll} className="folder-row -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
          {folders.map((folder) => {
            const count = proofCounts[folder.id] ?? 0;
            return (
              <Link
                key={folder.id}
                href={`/folders/${folder.id}`}
                className="card-warm group w-[220px] shrink-0 rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-warm"
              >
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-warm-sm"
                  style={{ background: `linear-gradient(135deg, ${folder.color}, ${folder.color}cc)` }}
                >
                  <FolderIcon size={22} />
                </span>
                <span className="mt-3 block font-display text-lg font-bold leading-tight">{folder.name}</span>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  {count} {count === 1 ? "proof" : "proofs"}
                </span>
                <span className="mt-3 flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>{lastProofDate[folder.id] ? `Last: ${lastProofDate[folder.id]}` : "No proofs yet"}</span>
                  <ArrowRight size={14} className="text-[var(--accent)] transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>

        {/* Fade + arrow hint at the right edge — no "view more" button by design */}
        {!atEnd && (
          <>
            <div className="folder-fade pointer-events-none absolute inset-y-0 right-0 w-16" aria-hidden />
            <button
              type="button"
              onClick={scrollRight}
              aria-label="Scroll folders to the right"
              className="absolute -right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--panel)] text-[var(--accent)] shadow-warm-sm"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
