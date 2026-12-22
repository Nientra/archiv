"use client";

import { Check, Circle, ExternalLink, Plus } from "lucide-react";
import type { Verification } from "@/lib/types";

/**
 * The product's one rule, made visible: a proof is either fetched from a named
 * source (Verified, source printed and openable) or it is the owner's word
 * (Self-attested). There is no third state and no badge without a source.
 */
export function VerificationBadge({
  verification,
  compact = false,
}: {
  verification: Verification;
  compact?: boolean;
}) {
  const verified = verification.status === "verified";
  const label = verified ? "Verified" : "Self-attested";
  const source = verified ? verification.label ?? "" : "";

  const body = (
    <>
      {verified ? <Check size={compact ? 9 : 10} strokeWidth={3} /> : <Circle size={compact ? 8 : 9} strokeWidth={2} />}
      <span>{label}</span>
      {source && <span className="src">{source}</span>}
    </>
  );

  const className = `badge ${verified ? "verified" : "self"}`;

  if (verified && verification.sourceUrl) {
    return (
      <a
        href={verification.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className={className}
        title={verification.fact ?? "Open the source"}
        onClick={(e) => e.stopPropagation()}
      >
        {body}
      </a>
    );
  }

  return (
    <span className={className} title={verified ? verification.fact : "Only the owner can attest this"}>
      {body}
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
