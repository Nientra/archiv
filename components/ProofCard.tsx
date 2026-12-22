"use client";

import { ImageOff, Link2, Lock, Pin } from "lucide-react";
import { shortDate } from "@/lib/format";
import type { Proof } from "@/lib/types";
import { VerificationBadge } from "./Badge";

export function ProofCard({
  proof,
  folderName,
  onOpen,
  width = 176,
  fluid = false,
  hidePinChip = false,
}: {
  proof: Proof;
  folderName?: string;
  onOpen?: (proof: Proof) => void;
  width?: number;
  fluid?: boolean;
  hidePinChip?: boolean;
}) {
  const inner = (
    <>
      <div className="relative" style={{ height: 104 }}>
        {proof.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={proof.photoUrl} alt={proof.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center" style={{ background: "linear-gradient(160deg,#fdf1e0,#fbe6d2 62%,#f7ddc6)" }}>
            <ImageOff size={18} style={{ color: "#c8a888" }} />
          </div>
        )}
        {proof.pinned && !hidePinChip && (
          <span className="absolute left-2 top-2 flex h-5 items-center gap-1 rounded-full bg-white/90 px-1.5 text-[9px] font-bold" style={{ color: "#a8761f" }}>
            <Pin size={9} /> Pinned
          </span>
        )}
        {proof.visibility === "private" && (
          <span className="absolute right-2 top-2 flex h-5 items-center gap-1 rounded-full bg-white/90 px-1.5 text-[9px] font-semibold" style={{ color: "var(--muted)" }} title="Only you can see this proof">
            <Lock size={9} /> Private
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-[10px] pb-[11px]">
        {folderName && (
          <span
            className="self-start rounded-full px-2 py-[2px] text-[9px] font-semibold uppercase tracking-[0.06em]"
            style={{ background: "var(--peach)", color: "var(--accent-deep)" }}
          >
            {folderName}
          </span>
        )}
        <h4 className="serif mt-[7px] line-clamp-2 text-[13px] font-semibold leading-[1.32]">{proof.title}</h4>
        <div className="mt-auto pt-2">
          <VerificationBadge verification={proof.verification} compact />
        </div>
        <div
          className="mono mt-2 flex items-center justify-between border-t pt-[7px] text-[9px]"
          style={{ borderColor: "#f5e6d4", color: "var(--muted-2)" }}
        >
          <span>{shortDate(proof.date)}</span>
          {proof.links.length > 0 && (
            <span className="flex items-center gap-1">
              <Link2 size={9} />
              {proof.links.length}
            </span>
          )}
        </div>
      </div>
    </>
  );

  const className = "card flex flex-col overflow-hidden text-left";
  const style = fluid
    ? { width: "100%", borderRadius: 16 }
    : { width, flex: `0 0 ${width}px`, borderRadius: 16 };

  if (onOpen) {
    return (
      <button type="button" onClick={() => onOpen(proof)} className={className} style={style}>
        {inner}
      </button>
    );
  }
  return (
    <article className={className} style={style}>
      {inner}
    </article>
  );
}
