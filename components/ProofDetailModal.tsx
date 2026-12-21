"use client";

import { useEffect } from "react";
import { ArrowUpRight, Bookmark, CalendarDays, Share2, X } from "lucide-react";
import type { Proof } from "@/lib/types";
import { formatDateLabel } from "./ProfileHeader";
import ShareCardButton from "./ShareCardButton";

export default function ProofDetailModal({
  proof,
  folderName,
  onClose,
}: {
  proof: Proof | null;
  folderName?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!proof) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [proof, onClose]);

  if (!proof) return null;

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/folders/${proof.folderId}`
      : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={proof.title}
      onClick={onClose}
    >
      <div
        className="card-warm max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          {proof.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={proof.photoUrl} alt={proof.title} className="max-h-[380px] w-full object-cover" />
          ) : (
            <div className="flex h-48 w-full items-center justify-center bg-gradient-to-br from-peach-200 via-cream-200 to-sage-100 dark:from-[#4d382a] dark:via-[#3b2a1e] dark:to-[#2e3a28]">
              <span className="font-display text-lg italic text-[var(--muted)]">No photo for this proof</span>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-cocoa-700 shadow-md"
          >
            <X size={18} />
          </button>
          {folderName && (
            <span className="absolute bottom-3 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-cocoa-700 shadow-sm">
              {folderName}
            </span>
          )}
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="font-display text-2xl font-bold leading-snug sm:text-3xl">{proof.title}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--muted)]">
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={14} /> {formatDateLabel(proof.date)}
            </span>
            {proof.pinned && (
              <span className="inline-flex items-center gap-1 font-semibold text-gold-500">
                <Bookmark size={14} /> Pinned best proof
              </span>
            )}
          </p>
          <p className="mt-4 text-base leading-relaxed">{proof.description}</p>

          {proof.links.length > 0 && (
            <div className="mt-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--muted)]">Proof links</h3>
              <ul className="mt-2 space-y-2">
                {proof.links.map((link, i) => (
                  <li key={`${link.url}-${i}`}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2.5 text-sm font-medium transition hover:border-[var(--accent)]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{link.label || link.url}</span>
                        <span className="block truncate text-xs text-[var(--muted)]">{link.url}</span>
                      </span>
                      <ArrowUpRight size={16} className="shrink-0 text-[var(--accent)]" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            {proof.links[0] && (
              <a
                href={proof.links[0].url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full sunset-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-warm-sm"
              >
                Open proof <ArrowUpRight size={15} />
              </a>
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(shareUrl || proof.title);
                } catch {
                  // clipboard unavailable
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2.5 text-sm font-semibold text-[var(--text)]"
            >
              <Share2 size={15} /> Share
            </button>
            <ShareCardButton kind="proof" proof={proof} folderName={folderName} />
          </div>
        </div>
      </div>
    </div>
  );
}
