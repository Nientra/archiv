"use client";

import { useState } from "react";
import { Check, Circle, ExternalLink, Info, Plus, X } from "lucide-react";
import { safeHref } from "@/lib/format";
import type { Verification } from "@/lib/types";

/**
 * The product's one rule, made visible: a proof is either fetched from a named
 * source (Verified, source printed and openable) or it is the owner's word
 * (Self-attested). Every badge can open a "How was this checked?" panel.
 */
export function VerificationBadge({
  verification,
  compact = false,
  showInfo = false,
}: {
  verification: Verification;
  compact?: boolean;
  showInfo?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const verified = verification.status === "verified";
  const label = verified ? "Verified" : "Self-attested";
  const source = verified ? verification.label ?? "" : "";
  const href = verified ? safeHref(verification.sourceUrl ?? "") : null;

  const body = (
    <>
      {verified ? <Check size={compact ? 9 : 10} strokeWidth={3} /> : <Circle size={compact ? 8 : 9} strokeWidth={2} />}
      <span>{label}</span>
      {source && <span className="src">{source}</span>}
    </>
  );

  const className = `badge ${verified ? "verified" : "self"}`;

  return (
    <span className="inline-flex items-center gap-1">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className={className}
          title={verification.fact ?? "Open the source"}
          onClick={(e) => e.stopPropagation()}
        >
          {body}
        </a>
      ) : (
        <span className={className} title={verified ? verification.fact : "Only the owner can attest this"}>
          {body}
        </span>
      )}
      {showInfo && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          aria-label="How was this checked?"
          title="How was this checked?"
          className="inline-flex h-5 w-5 items-center justify-center rounded-full border"
          style={{ borderColor: "var(--line)", color: "var(--muted)" }}
        >
          <Info size={11} />
        </button>
      )}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
          style={{ background: "rgba(25,18,12,0.45)" }}
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-2xl border p-4 shadow-xl"
            style={{ background: "var(--panel)", borderColor: "var(--line)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="serif text-[18px] font-semibold">How was this checked?</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full"
                style={{ color: "var(--muted)" }}
              >
                <X size={15} />
              </button>
            </div>
            {verified ? (
              <div className="mt-3 space-y-2 text-[12.5px]">
                <p style={{ color: "var(--sage-ink)" }}>
                  Archivv fetched this source server-side. No user text counts as verification.
                </p>
                {verification.label && (
                  <p>
                    <strong className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>
                      Source:
                    </strong>{" "}
                    {verification.label}
                  </p>
                )}
                {verification.fact && (
                  <p>
                    <strong className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>
                      Fact:
                    </strong>{" "}
                    {verification.fact}
                  </p>
                )}
                {verification.checkedAt && (
                  <p>
                    <strong className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>
                      Checked:
                    </strong>{" "}
                    {new Date(verification.checkedAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                )}
                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="btn mt-2 inline-flex w-full items-center justify-center gap-1.5"
                  >
                    Open source <ExternalLink size={13} />
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-3 text-[12.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                This proof is <strong>self-attested</strong>. No public URL or API source was fetched
                for it yet — or a previously verified link went offline during a recheck.
              </p>
            )}
          </div>
        </div>
      )}
    </span>
  );
}

export function AddChip({
  label,
  onClick,
  height,
}: {
  label: string;
  onClick: () => void;
  height: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ height, borderColor: "#dfc5a6" }}
      className="flex w-[104px] flex-col items-center justify-center gap-1.5 rounded-[15px] border border-dashed text-[11px] font-medium"
    >
      <Plus size={15} style={{ color: "var(--accent)" }} />
      <span style={{ color: "var(--muted)" }}>{label}</span>
    </button>
  );
}

export function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-[11px] font-semibold"
      style={{ color: "var(--sage-ink)" }}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
      <ExternalLink size={11} />
    </a>
  );
}
