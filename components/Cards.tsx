"use client";

import Link from "next/link";
import { ArrowUpRight, Folder as FolderIcon } from "lucide-react";
import { hostOf, safeHref } from "@/lib/format";
import type { Folder, SectionCard } from "@/lib/types";
import { ACCENTS } from "@/lib/types";
import { VerificationBadge } from "./Badge";
import ShareCardButton from "./ShareCardButton";

export function FolderCard({
  folder,
  proofs,
  verified,
  href,
}: {
  folder: Folder;
  proofs: number;
  verified: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="card overflow-hidden"
      style={{ width: 140, flex: "0 0 140px", borderRadius: 15 }}
    >
      <div
        className="relative flex items-center justify-center"
        style={{
          height: 62,
          background: `linear-gradient(160deg, ${folder.color}26, ${folder.color}0d)`,
          borderBottom: "1px solid var(--line)",
        }}
      >
        <FolderIcon size={22} style={{ color: folder.color }} strokeWidth={1.6} />
      </div>
      <div className="p-[9px] pb-[10px]">
        <div className="truncate text-[12px] font-semibold leading-tight">{folder.name}</div>
        <div className="mt-1 text-[10px]" style={{ color: "var(--muted)" }}>
          {proofs === 1 ? "1 proof" : `${proofs} proofs`}
          {verified > 0 && (
            <>
              {" · "}
              <b style={{ color: "var(--sage-ink)" }}>{verified} verified</b>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

export function SectionCardView({ card, accent, username }: { card: SectionCard; accent: string; username?: string }) {
  const href = safeHref(card.linkUrl);
  const kicker = card.dateLabel || (href ? hostOf(href) : "");
  const color = ACCENTS[accent] ?? ACCENTS.sage;

  return (
    <article className="card flex flex-col overflow-hidden" style={{ width: 162, flex: "0 0 162px", borderRadius: 15 }}>
      <div style={{ height: 3, background: `linear-gradient(90deg, ${color}, ${color}aa)` }} />
      <div className="flex flex-1 flex-col p-[10px] pb-[11px]">
        {kicker && (
          <span className="mono text-[8.5px] uppercase tracking-[0.09em]" style={{ color }}>
            {kicker}
          </span>
        )}
        <h4 className="serif mt-[5px] line-clamp-2 text-[13.5px] font-semibold leading-[1.25]">{card.title}</h4>
        {card.description && (
          <p className="mt-[5px] line-clamp-2 text-[10px] leading-[1.45]" style={{ color: "var(--muted)" }}>
            {card.description}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between pt-[9px]">
          <VerificationBadge verification={card.verification} compact />
          <ShareCardButton kind="skill" card={card} username={username} compact />
        </div>
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold"
            style={{ color: "var(--accent-deep)" }}
          >
            {card.linkLabel || hostOf(href)}
            <ArrowUpRight size={11} />
          </a>
        )}
      </div>
    </article>
  );
}
