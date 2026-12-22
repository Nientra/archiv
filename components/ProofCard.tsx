"use client";

import { useEffect, useState } from "react";
import { Bookmark, Heart, ImageOff, Lock, MessageCircle, Pin } from "lucide-react";
import { shortDate } from "@/lib/format";
import { isLiked, isSaved, toggle } from "@/lib/reactions";
import type { Proof } from "@/lib/types";
import { VerificationBadge } from "./Badge";

// A post reads top to bottom the way a social post does: who posted it, the
// photo, the actions, then what they said. The chrome stays Archiv's own.
export function ProofCard({
  proof,
  folderName,
  author,
  onOpen,
  width = 176,
  fluid = false,
  hidePinChip = false,
}: {
  proof: Proof;
  folderName?: string;
  author?: { name: string; username: string };
  onOpen?: (proof: Proof) => void;
  width?: number;
  fluid?: boolean;
  hidePinChip?: boolean;
}) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLiked(isLiked(proof.id));
    setSaved(isSaved(proof.id));
  }, [proof.id]);

  function act(kind: "liked" | "saved", event: React.MouseEvent) {
    event.stopPropagation();
    event.preventDefault();
    const next = toggle(kind, proof.id);
    if (kind === "liked") setLiked(next);
    else setSaved(next);
  }

  const inner = (
    <>
      {/* author row */}
      <div className="flex items-center gap-2 px-[10px] pb-[7px] pt-[9px]">
        <span
          className="flex h-[22px] w-[22px] items-center justify-center rounded-full text-[9px] font-bold"
          style={{ background: "var(--peach)", color: "var(--accent-deep)" }}
        >
          {(author?.name || "A").trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[10.5px] font-semibold leading-tight">
            {author?.name || "You"}
          </span>
          <span className="mono block truncate text-[8.5px] leading-tight" style={{ color: "var(--muted-2)" }}>
            {author?.username ? `@${author.username}` : ""}
            {author?.username ? " · " : ""}
            {shortDate(proof.date)}
          </span>
        </span>
        {proof.pinned && !hidePinChip && (
          <span className="flex items-center gap-0.5 text-[8.5px] font-bold" style={{ color: "#a8761f" }}>
            <Pin size={8} /> Pinned
          </span>
        )}
        {proof.visibility === "private" && (
          <span title="Only you can see this post" style={{ color: "var(--muted-2)" }}>
            <Lock size={9} />
          </span>
        )}
      </div>

      {/* photo, full-bleed to the card edges */}
      <div className="relative w-full" style={{ height: fluid ? 190 : 118 }}>
        {proof.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={proof.photoUrl} alt={proof.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center" style={{ background: "linear-gradient(160deg,#fdf1e0,#fbe6d2 62%,#f7ddc6)" }}>
            <ImageOff size={18} style={{ color: "#c8a888" }} />
          </div>
        )}
      </div>

      {/* action row */}
      <div className="flex items-center gap-3 px-[10px] pt-[7px]">
        <button type="button" aria-label={liked ? "Unlike" : "Like"} onClick={(e) => act("liked", e)} className="flex items-center gap-1 text-[10px]">
          <Heart size={13} style={{ color: liked ? "#c0392b" : "var(--muted-2)", fill: liked ? "#c0392b" : "none" }} />
        </button>
        <button type="button" aria-label="Comments" onClick={(e) => { e.stopPropagation(); onOpen?.(proof); }} className="flex items-center gap-1 text-[10px]" style={{ color: "var(--muted-2)" }}>
          <MessageCircle size={13} />
        </button>
        <button type="button" aria-label={saved ? "Remove from saved" : "Save"} onClick={(e) => act("saved", e)} className="ml-auto flex items-center gap-1">
          <Bookmark size={13} style={{ color: saved ? "var(--accent)" : "var(--muted-2)", fill: saved ? "var(--accent)" : "none" }} />
        </button>
      </div>

      {/* caption, tags, badge */}
      <div className="flex flex-1 flex-col px-[10px] pb-[10px] pt-[6px]">
        <h4 className="serif line-clamp-2 text-[12.5px] font-semibold leading-[1.32]">{proof.title}</h4>
        {folderName && (
          <span
            className="mt-1.5 self-start rounded-full px-2 py-[2px] text-[8.5px] font-semibold uppercase tracking-[0.06em]"
            style={{ background: "var(--peach)", color: "var(--accent-deep)" }}
          >
            {folderName}
          </span>
        )}
        <div className="mt-auto pt-2">
          <VerificationBadge verification={proof.verification} compact />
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
