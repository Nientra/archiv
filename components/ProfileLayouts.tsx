"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Layers,
  LayoutGrid,
  Link as LinkIcon,
  MapPin,
  Pencil,
  Pin,
  Plus,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { formatDateLabel, initials, safeHref } from "@/lib/format";
import type { Folder, ProfileBundle, Proof, Section } from "@/lib/types";
import { ActivityHeatmap } from "./ActivityHeatmap";

export type PortfolioTemplate = "classic" | "split" | "minimal" | "editorial" | "bento" | "custom";

export const PORTFOLIO_TEMPLATES: {
  id: PortfolioTemplate;
  name: string;
  vibe: string;
}[] = [
  { id: "classic", name: "Classic", vibe: "Banner & folders" },
  { id: "custom", name: "Custom", vibe: "Blocks or Free Canvas" },
  { id: "split", name: "Midnight", vibe: "Brittany Chiang style" },
  { id: "minimal", name: "Minimal", vibe: "Paco / Rauno index" },
  { id: "editorial", name: "Editorial", vibe: "Instrument Serif print" },
  { id: "bento", name: "Bento", vibe: "Apple modular grid" },
];

const TEMPLATE_KEY = "archivv-profile-template-";

export function loadSavedTemplate(username: string): PortfolioTemplate {
  if (typeof window === "undefined") return "classic";
  try {
    const v = window.localStorage.getItem(`${TEMPLATE_KEY}${username}`);
    if (v === "bento" || v === "editorial" || v === "split" || v === "minimal" || v === "classic" || v === "custom") {
      return v;
    }
  } catch {
    /* ignore */
  }
  return "classic";
}

export function saveTemplate(username: string, tpl: PortfolioTemplate): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${TEMPLATE_KEY}${username}`, tpl);
  } catch {
    /* ignore */
  }
}

export function TemplatePickerBar({
  value,
  onChange,
}: {
  value: PortfolioTemplate;
  onChange: (tpl: PortfolioTemplate) => void;
  onEditProfile?: () => void;
  onEditPhoto?: () => void;
  onEditLinks?: () => void;
  onAddSection?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const current = PORTFOLIO_TEMPLATES.find((t) => t.id === value) ?? PORTFOLIO_TEMPLATES[0];

  return (
    <div className="relative z-30 mx-auto mb-3 flex max-w-[1140px] items-center justify-end gap-2 px-4">
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Change portfolio layout"
          className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-sm transition hover:border-[var(--line-2)]"
          style={{
            borderColor: "var(--line)",
            background: "var(--panel)",
            color: "var(--text)",
          }}
        >
          <LayoutGrid size={13} style={{ color: "var(--accent)" }} />
          <span>Style: {current.name}</span>
          <ChevronDown
            size={13}
            style={{
              color: "var(--muted)",
              transform: open ? "rotate(180deg)" : undefined,
              transition: "transform 140ms ease",
            }}
          />
        </button>

        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <div
              role="menu"
              className="card absolute right-0 top-10 z-50 w-60 overflow-hidden p-1.5 shadow-xl"
              style={{ background: "var(--panel)", borderColor: "var(--line)" }}
            >
              <p
                className="mono px-2.5 pb-1.5 pt-1 text-[9.5px] uppercase tracking-[0.14em]"
                style={{ color: "var(--muted)" }}
              >
                Portfolio Style
              </p>
              {PORTFOLIO_TEMPLATES.map((tpl) => {
                const active = tpl.id === value;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onChange(tpl.id);
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--panel-2)]"
                    style={{
                      background: active ? "var(--peach)" : undefined,
                    }}
                  >
                    <span>
                      <span
                        className="block text-[12.5px] font-semibold leading-tight"
                        style={{ color: active ? "var(--accent-deep)" : "var(--text)" }}
                      >
                        {tpl.name}
                      </span>
                      <span className="block text-[10.5px]" style={{ color: "var(--muted)" }}>
                        {tpl.vibe}
                      </span>
                    </span>
                    {active && <Check size={14} style={{ color: "var(--accent-deep)" }} />}
                  </button>
                );
              })}

              <div className="mt-1 border-t pt-1" style={{ borderColor: "var(--line)" }}>
                <Link
                  href="/manage"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-[12px] font-semibold transition hover:bg-[var(--panel-2)]"
                  style={{ color: "var(--text-soft)" }}
                >
                  <Layers size={13} style={{ color: "var(--accent)" }} /> Manage proofs
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function sortedProofs(proofs: Proof[]): Proof[] {
  return [...proofs].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
  });
}

/**
 * Core Archivv structure shared by every template:
 * 1) Pinned proofs always sit front and center.
 * 2) Remaining proofs are grouped by their Section (with its Folders).
 * 3) Any unsectioned proofs sit cleanly in a trailing group so nothing vanishes.
 */
function groupPortfolio(
  bundle: ProfileBundle,
  showEmptySections = false,
): {
  pinned: Proof[];
  groups: { key: string; title: string; section: Section | null; folders: Folder[]; proofs: Proof[] }[];
} {
  const pinned = sortedProofs(bundle.proofs.filter((p) => p.pinned));
  const rest = bundle.proofs.filter((p) => !p.pinned);
  const foldersBySection = new Map<string, Folder[]>();
  const folderSectionMap = new Map<string, string | null>();

  for (const f of bundle.folders) {
    folderSectionMap.set(f.id, f.sectionId);
    if (f.sectionId) {
      const list = foldersBySection.get(f.sectionId) ?? [];
      list.push(f);
      foldersBySection.set(f.sectionId, list);
    }
  }

  const proofsBySection = new Map<string, Proof[]>();
  const unsectioned: Proof[] = [];

  for (const p of rest) {
    const sid = p.sectionId ?? (p.folderId ? folderSectionMap.get(p.folderId) ?? null : null);
    if (sid) {
      const list = proofsBySection.get(sid) ?? [];
      list.push(p);
      proofsBySection.set(sid, list);
    } else {
      unsectioned.push(p);
    }
  }

  const groups: { key: string; title: string; section: Section | null; folders: Folder[]; proofs: Proof[] }[] = [];
  const orderedSections = [...bundle.sections].sort((a, b) => a.order - b.order);

  for (const section of orderedSections) {
    const sFolders = foldersBySection.get(section.id) ?? [];
    const sProofs = sortedProofs(proofsBySection.get(section.id) ?? []);
    if (!showEmptySections && sFolders.length === 0 && sProofs.length === 0) continue;
    groups.push({
      key: section.id,
      title: section.title,
      section,
      folders: sFolders,
      proofs: sProofs,
    });
  }

  const looseFolders = bundle.folders.filter((f) => !f.sectionId);
  if (unsectioned.length > 0 || looseFolders.length > 0) {
    groups.push({
      key: "unsectioned",
      title: groups.length > 0 ? "Other Proofs" : "Proofs",
      section: null,
      folders: looseFolders,
      proofs: sortedProofs(unsectioned),
    });
  }

  return { pinned, groups };
}

function AvatarCircle({
  bundle,
  size = 56,
  onEdit,
}: {
  bundle: ProfileBundle;
  size?: number;
  onEdit?: () => void;
}) {
  const { profile } = bundle;
  const img = profile.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={profile.avatarUrl}
      alt={profile.name}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full object-cover ring-1 ring-white/15"
    />
  ) : (
    <span
      style={{
        width: size,
        height: size,
        background: "linear-gradient(135deg, #38bdf8, #6366f1)",
        color: "#ffffff",
      }}
      className="flex shrink-0 items-center justify-center rounded-full text-[19px] font-bold"
    >
      {initials(profile.name || profile.username)}
    </span>
  );

  if (!onEdit) return img;
  return (
    <button
      type="button"
      onClick={onEdit}
      className="group relative inline-flex shrink-0 rounded-full"
      aria-label="Change profile photo"
      title="Change profile photo"
    >
      {img}
      <span
        className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border shadow-sm transition group-hover:scale-105"
        style={{ background: "var(--panel)", borderColor: "var(--line-2)", color: "var(--text)" }}
      >
        <Camera size={11} />
      </span>
    </button>
  );
}

function StatusTag({ proof, tone = "light" }: { proof: Proof; tone?: "light" | "navy" }) {
  const ok = proof.verification.status === "verified";
  if (tone === "navy") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium"
        style={{
          background: ok ? "rgba(94,234,212,0.12)" : "rgba(148,163,184,0.10)",
          color: ok ? "#5eead4" : "#94a3b8",
        }}
      >
        {ok ? <CheckCircle2 size={10} /> : <Circle size={8} />}
        {ok ? `Verified${proof.verification.label ? ` · ${proof.verification.label}` : ""}` : "Self-attested"}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium"
      style={{
        background: ok ? "#ecfdf5" : "#f1f5f9",
        color: ok ? "#047857" : "#475569",
        border: ok ? "1px solid #a7f3d0" : "1px solid #e2e8f0",
      }}
    >
      {ok ? <CheckCircle2 size={10} /> : <Circle size={8} />}
      {ok ? `Verified${proof.verification.label ? ` · ${proof.verification.label}` : ""}` : "Self-attested"}
    </span>
  );
}

/* ============================================================================
   1. MIDNIGHT SPLIT (Inspired by Brittany Chiang's iconic two-column portfolio)
   Deep slate-navy canvas, sticky left identity rail, glowing teal hover rows.
   Zero custom background photo leakage — pure, razor-sharp contrast.
   ============================================================================ */
export interface TemplateActions {
  onShare: () => void;
  onEditIdentity?: () => void;
  onEditPhoto?: () => void;
  onEditLinks?: () => void;
  onAddSection?: () => void;
  onEditSection?: (section: Section) => void;
  onAddFolder?: (section?: Section) => void;
}

export function SplitProfileLayout({
  bundle,
  isOwner,
  actions,
}: {
  bundle: ProfileBundle;
  isOwner: boolean;
  actions: TemplateActions;
}) {
  const { onShare, onEditIdentity, onEditPhoto, onEditLinks, onAddSection, onEditSection, onAddFolder } = actions;
  const { profile, folders, proofs } = bundle;
  const { pinned, groups } = groupPortfolio(bundle, isOwner);
  const folderName = (id: string | null) => folders.find((f) => f.id === id)?.name;
  const verified = proofs.filter((p) => p.verification.status === "verified").length;
  const links = profile.links ?? [];

  const renderRow = (proof: Proof) => (
    <Link
      key={proof.id}
      href={`/p/${proof.id}`}
      className="group grid gap-4 rounded-2xl border border-transparent p-4 transition hover:border-slate-700/80 hover:bg-slate-800/40 sm:grid-cols-[124px_1fr]"
    >
      <div className="space-y-2">
        <p className="pt-0.5 font-mono text-[11px] uppercase tracking-[0.06em] text-slate-400">
          {formatDateLabel(proof.date)}
        </p>
        {proof.photoUrl && (
          <div className="overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={proof.photoUrl}
              alt={proof.title}
              className="aspect-[16/10] w-full object-contain transition group-hover:scale-[1.03]"
            />
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3
            className="text-[17px] font-semibold leading-snug transition group-hover:text-teal-300"
            style={{ color: "#f1f5f9" }}
          >
            {proof.title}
          </h3>
          <ArrowUpRight
            size={15}
            className="mt-1 shrink-0 text-slate-500 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-teal-300"
          />
        </div>
        {proof.description && (
          <p className="line-clamp-2 text-[13.5px] leading-relaxed text-slate-400">
            {proof.description}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <StatusTag proof={proof} tone="navy" />
          {proof.pinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-300/15 px-2 py-0.5 text-[10px] font-medium text-teal-300">
              <Pin size={9} /> Pinned
            </span>
          )}
          {folderName(proof.folderId) && (
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[10px] text-slate-300">
              {folderName(proof.folderId)}
            </span>
          )}
          {(proof.skills ?? []).slice(0, 3).map((s) => (
            <span
              key={s}
              className="rounded-full bg-teal-300/10 px-2.5 py-0.5 font-mono text-[10px] text-teal-300"
            >
              {s}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );

  return (
    <div
      className="min-h-[82vh] w-full rounded-[28px] px-6 py-12 text-slate-200 sm:px-10 lg:px-16 lg:py-16"
      style={{
        background:
          "radial-gradient(640px 420px at 12% 10%, rgba(45,212,191,0.09), transparent 62%), radial-gradient(580px 380px at 88% 85%, rgba(99,102,241,0.10), transparent 62%), #0a192f",
        boxShadow: "0 24px 64px -24px rgba(2,6,23,0.7)",
      }}
    >
      <div className="mx-auto grid max-w-[1060px] gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
        {/* Sticky Left Rail */}
        <aside className="space-y-6 lg:sticky lg:top-24">
          <AvatarCircle bundle={bundle} size={64} onEdit={isOwner ? onEditPhoto : undefined} />

          <div>
            <h1 className="flex items-center gap-2 text-[38px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-100 sm:text-[46px]">
              <span>{profile.name || profile.username}</span>
              {isOwner && onEditIdentity && (
                <button
                  type="button"
                  onClick={onEditIdentity}
                  aria-label="Edit profile"
                  title="Edit profile"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-700 text-slate-300 transition hover:border-teal-300 hover:text-teal-300"
                >
                  <Pencil size={13} />
                </button>
              )}
            </h1>
            <p className="mt-2 text-[17px] font-medium text-teal-300">
              @{profile.username}
            </p>
            {profile.bio && (
              <p className="mt-4 max-w-[34ch] text-[15px] leading-relaxed text-slate-400">
                {profile.bio}
              </p>
            )}
            {profile.location && (
              <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                <MapPin size={12} className="text-teal-300" /> {profile.location}
              </p>
            )}
          </div>

          {/* Signature Brittany Chiang dashed section anchors */}
          <nav className="hidden space-y-2.5 pt-2 font-mono text-[11px] uppercase tracking-[0.16em] text-slate-400 lg:block">
            {pinned.length > 0 && (
              <a href="#midnight-pinned" className="group flex items-center gap-3 hover:text-teal-300">
                <span className="h-px w-8 bg-slate-600 transition-all group-hover:w-14 group-hover:bg-teal-300" />
                Pinned
              </a>
            )}
            {groups.map((g) => (
              <a key={g.key} href={`#midnight-${g.key}`} className="group flex items-center gap-3 hover:text-teal-300">
                <span className="h-px w-8 bg-slate-600 transition-all group-hover:w-14 group-hover:bg-teal-300" />
                {g.title}
              </a>
            ))}
          </nav>

          {/* Compact stats */}
          <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-800/80 pt-5 font-mono text-[11.5px] text-slate-400">
            <span>
              <strong className="text-slate-100">{proofs.length}</strong> proofs
            </span>
            <span>
              <strong className="text-teal-300">{verified}</strong> verified
            </span>
            <span>
              <strong className="text-slate-100">{folders.length}</strong> skills
            </span>
          </div>

          {/* Links */}
          <div className="flex flex-wrap gap-2">
            {links.map((link) => {
              const href = safeHref(link.url);
              if (!href) return null;
              return (
                <a
                  key={link.id}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 px-3 py-1.5 text-[12px] font-medium text-slate-300 transition hover:border-teal-300/60 hover:text-teal-300"
                >
                  {link.label} <ArrowUpRight size={12} />
                </a>
              );
            })}
            {isOwner && onEditLinks && (
              <button
                type="button"
                onClick={onEditLinks}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-600 px-3 py-1.5 text-[12px] font-medium text-slate-400 transition hover:border-teal-300 hover:text-teal-300"
              >
                <LinkIcon size={11} /> {links.length > 0 ? "Edit links" : "Add links"}
              </button>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={onShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-4 py-2 text-[12.5px] font-semibold text-slate-200 transition hover:border-teal-300 hover:text-teal-300"
            >
              <Share2 size={13} /> Share portfolio
            </button>
            {isOwner && (
              <Link
                href="/add"
                className="inline-flex items-center gap-1.5 rounded-full bg-teal-300 px-4 py-2 text-[12.5px] font-bold text-slate-950 transition hover:bg-teal-200"
              >
                <Plus size={14} /> Add proof
              </Link>
            )}
          </div>
        </aside>

        {/* Right Scrolling Column (div avoids any global main background rule) */}
        <div className="space-y-10" style={{ background: "transparent" }}>
          {pinned.length > 0 && (
            <div id="midnight-pinned" className="space-y-3" style={{ background: "transparent" }}>
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-teal-300">
                <Pin size={11} /> Pinned
              </p>
              <div className="space-y-2">{pinned.map(renderRow)}</div>
            </div>
          )}

          {groups.length === 0 && pinned.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center">
              <p className="text-[15px] font-semibold text-slate-200">No proofs yet</p>
              <p className="mt-1 text-[13px] text-slate-400">
                Your pinned proofs, sections, and folders will appear here.
              </p>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.key} id={`midnight-${g.key}`} className="space-y-3 border-t border-slate-800/80 pt-7 first:border-t-0 first:pt-0" style={{ background: "transparent" }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-400">
                      {g.title}
                    </p>
                    {isOwner && g.section && onEditSection && (
                      <button
                        type="button"
                        onClick={() => onEditSection(g.section!)}
                        aria-label={`Edit ${g.title}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-teal-300"
                      >
                        <Pencil size={11} />
                      </button>
                    )}
                  </div>
                  {isOwner && g.section && (
                    <div className="flex items-center gap-1.5">
                      {onAddFolder && (
                        <button
                          type="button"
                          onClick={() => onAddFolder(g.section!)}
                          className="rounded-full border border-slate-700 px-2.5 py-0.5 font-mono text-[10px] text-slate-300 hover:border-teal-300 hover:text-teal-300"
                        >
                          + Folder
                        </button>
                      )}
                      <Link
                        href={`/add?section=${g.section.id}`}
                        className="rounded-full border border-slate-700 px-2.5 py-0.5 font-mono text-[10px] text-teal-300 hover:border-teal-300"
                      >
                        + Proof
                      </Link>
                    </div>
                  )}
                </div>
                {g.folders.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {g.folders.map((folder) => (
                      <Link
                        key={folder.id}
                        href={`/folders/${folder.id}`}
                        className="rounded-full border border-slate-700/80 bg-slate-900/60 px-3 py-1 text-[12px] font-medium text-slate-200 transition hover:border-teal-300/60 hover:text-teal-300"
                      >
                        {folder.name}
                      </Link>
                    ))}
                  </div>
                )}
                {g.proofs.length > 0 && <div className="space-y-2">{g.proofs.map(renderRow)}</div>}
              </div>
            ))
          )}

          {isOwner && onAddSection && (
            <button
              type="button"
              onClick={onAddSection}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-700 py-3 font-mono text-[11.5px] font-semibold text-slate-300 transition hover:border-teal-300 hover:text-teal-300"
            >
              <Plus size={14} /> Add section
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. MINIMAL INDEX (Inspired by Paco Coursey & Rauno Freiberg)
   Quiet, ruthless typographic precision. Looks extraordinary even sparse.
   ============================================================================ */
export function MinimalIndexLayout({
  bundle,
  isOwner,
  actions,
}: {
  bundle: ProfileBundle;
  isOwner: boolean;
  actions: TemplateActions;
}) {
  const { onShare, onEditIdentity, onEditLinks, onAddSection, onEditSection, onAddFolder } = actions;
  const { profile, proofs } = bundle;
  const { pinned, groups } = groupPortfolio(bundle, isOwner);
  const links = profile.links ?? [];

  const renderItem = (proof: Proof) => (
    <Link
      key={proof.id}
      href={`/p/${proof.id}`}
      className="group flex flex-col gap-1.5 py-4 transition sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15.5px] font-medium text-neutral-900 decoration-neutral-300 underline-offset-4 group-hover:underline">
            {proof.title}
          </span>
          {proof.pinned && <Pin size={11} className="text-neutral-400" />}
          {proof.verification.status === "verified" && (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Verified" />
          )}
        </div>
        {proof.description && (
          <p className="mt-0.5 line-clamp-1 text-[13.5px] text-neutral-500">
            {proof.description}
          </p>
        )}
      </div>
      <span className="shrink-0 font-mono text-[11.5px] text-neutral-400">
        {proof.date.slice(0, 7)}
      </span>
    </Link>
  );

  return (
    <div
      className="mx-auto max-w-[740px] rounded-[28px] border px-6 py-12 sm:px-12 sm:py-16"
      style={{
        background: "#ffffff",
        borderColor: "#e5e7eb",
        color: "#111827",
        boxShadow: "0 1px 3px rgba(0,0,0,0.03), 0 18px 40px -28px rgba(0,0,0,0.12)",
      }}
    >
      <header className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-[28px] font-semibold tracking-[-0.03em] text-neutral-900">
              <span>{profile.name || profile.username}</span>
              {isOwner && onEditIdentity && (
                <button
                  type="button"
                  onClick={onEditIdentity}
                  aria-label="Edit profile"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:border-neutral-400 hover:text-neutral-900"
                >
                  <Pencil size={12} />
                </button>
              )}
            </h1>
            <p className="mt-0.5 text-[14px] text-neutral-500">
              @{profile.username}
              {profile.location ? ` · ${profile.location}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onShare}
              className="rounded-full border border-neutral-200 px-3 py-1.5 text-[12px] font-medium text-neutral-700 transition hover:border-neutral-400"
            >
              Share
            </button>
            {isOwner && (
              <Link
                href="/add"
                className="rounded-full bg-neutral-900 px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-neutral-700"
              >
                + Proof
              </Link>
            )}
          </div>
        </div>

        <p className="max-w-[58ch] text-[15px] leading-[1.65] text-neutral-600">
          {profile.bio || "Personal archive of projects, notes, and verified learning proofs."}
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-[13.5px]">
          {links.map((link) => {
            const href = safeHref(link.url);
            if (!href) return null;
            return (
              <a
                key={link.id}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-neutral-500 underline decoration-neutral-300 underline-offset-4 transition hover:text-neutral-900 hover:decoration-neutral-900"
              >
                {link.label}
              </a>
            );
          })}
          {isOwner && onEditLinks && (
            <button
              type="button"
              onClick={onEditLinks}
              className="text-[12.5px] font-medium text-neutral-400 underline decoration-dashed underline-offset-4 hover:text-neutral-900"
            >
              {links.length > 0 ? "Edit links" : "+ Add links"}
            </button>
          )}
        </div>
      </header>

      <div className="mt-12 space-y-10 px-1">
        {pinned.length > 0 && (
          <div>
            <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
              <h2 className="inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.12em] text-neutral-900">
                <Pin size={11} /> Pinned
              </h2>
              <span className="font-mono text-[11px] text-neutral-400">{pinned.length}</span>
            </div>
            <div className="divide-y divide-neutral-100">{pinned.map(renderItem)}</div>
          </div>
        )}

        {groups.length === 0 && pinned.length === 0 ? (
          <p className="py-10 text-[14px] text-neutral-400">Nothing archived yet.</p>
        ) : (
          groups.map((g) => (
            <div key={g.key}>
              <div className="flex items-center justify-between gap-2 border-b border-neutral-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[12px] font-medium uppercase tracking-[0.12em] text-neutral-500">
                    {g.title}
                  </h2>
                  {isOwner && g.section && onEditSection && (
                    <button
                      type="button"
                      onClick={() => onEditSection(g.section!)}
                      aria-label={`Edit ${g.title}`}
                      className="text-neutral-400 hover:text-neutral-900"
                    >
                      <Pencil size={11} />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {isOwner && g.section && onAddFolder && (
                    <button
                      type="button"
                      onClick={() => onAddFolder(g.section!)}
                      className="text-[11px] font-medium text-neutral-500 hover:text-neutral-900"
                    >
                      + Folder
                    </button>
                  )}
                  {isOwner && g.section && (
                    <Link
                      href={`/add?section=${g.section.id}`}
                      className="text-[11px] font-medium text-neutral-900 hover:underline"
                    >
                      + Proof
                    </Link>
                  )}
                  <span className="font-mono text-[11px] text-neutral-400">{g.proofs.length}</span>
                </div>
              </div>
              {g.folders.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-3">
                  {g.folders.map((folder) => (
                    <Link
                      key={folder.id}
                      href={`/folders/${folder.id}`}
                      className="rounded-full border border-neutral-200 px-3 py-1 text-[12px] text-neutral-600 hover:border-neutral-400 hover:text-neutral-900"
                    >
                      {folder.name}
                    </Link>
                  ))}
                </div>
              )}
              {g.proofs.length > 0 && (
                <div className="divide-y divide-neutral-100">{g.proofs.map(renderItem)}</div>
              )}
            </div>
          ))
        )}

        {isOwner && onAddSection && (
          <button
            type="button"
            onClick={onAddSection}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-dashed border-neutral-300 py-2.5 text-[12px] font-medium text-neutral-500 transition hover:border-neutral-900 hover:text-neutral-900"
          >
            <Plus size={13} /> Add section
          </button>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   3. EDITORIAL (High-contrast Instrument Serif print-magazine spread)
   Crisp warm matte ivory canvas — NO giant empty grey placeholders.
   ============================================================================ */
export function EditorialProfileLayout({
  bundle,
  isOwner,
  actions,
}: {
  bundle: ProfileBundle;
  isOwner: boolean;
  actions: TemplateActions;
}) {
  const { onShare, onEditIdentity, onEditLinks, onAddSection, onEditSection, onAddFolder } = actions;
  const { profile } = bundle;
  const { pinned, groups } = groupPortfolio(bundle, isOwner);
  const links = profile.links ?? [];

  const renderSpread = (proof: Proof, index: number) => (
    <Link
      key={proof.id}
      href={`/p/${proof.id}`}
      className={`group grid gap-6 py-8 ${
        proof.photoUrl ? "md:grid-cols-[1fr_1.05fr] md:items-center" : "md:grid-cols-[72px_1fr_auto] md:items-baseline"
      }`}
    >
      {!proof.photoUrl && (
        <span
          className="text-[28px] italic text-[#b0a493]"
          style={{ fontFamily: "var(--font-editorial, Georgia, serif)" }}
        >
          {String(index + 1).padStart(2, "0")}
        </span>
      )}
      <div className="space-y-2.5">
        {proof.photoUrl && (
          <div className="flex items-center gap-3">
            <span
              className="text-[26px] italic text-[#b0a493]"
              style={{ fontFamily: "var(--font-editorial, Georgia, serif)" }}
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <StatusTag proof={proof} tone="light" />
          </div>
        )}
        <h3
          className="text-[32px] leading-[1.08] tracking-[-0.015em] text-[#1a1714] group-hover:underline"
          style={{ fontFamily: "var(--font-editorial, Georgia, serif)" }}
        >
          {proof.title}
        </h3>
        {proof.description && (
          <p className="max-w-[52ch] text-[14px] leading-relaxed text-[#5e5447]">
            {proof.description}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {!proof.photoUrl && <StatusTag proof={proof} tone="light" />}
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#8a7d6a]">
            {formatDateLabel(proof.date)}
          </span>
        </div>
      </div>
      {proof.photoUrl ? (
        <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-[#e6dfd1] bg-[#f1ece2] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={proof.photoUrl}
            alt={proof.title}
            className="max-h-[320px] w-auto rounded-lg object-contain transition duration-300 group-hover:scale-[1.02]"
          />
        </div>
      ) : (
        <ArrowUpRight
          size={20}
          className="hidden text-[#9c8f7d] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#1a1714] md:block"
        />
      )}
    </Link>
  );

  return (
    <div
      className="mx-auto max-w-[980px] rounded-[28px] border px-6 py-12 sm:px-12 sm:py-16"
      style={{
        background: "#faf8f4",
        borderColor: "#e8e2d5",
        color: "#1a1714",
        boxShadow: "0 20px 50px -30px rgba(26,23,20,0.22)",
      }}
    >
      <header className="border-b border-[#dfd7c8] pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-[#7c6f5e]">
            Archive Edition · @{profile.username}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onShare}
              className="rounded-full border border-[#cfc5b4] px-3.5 py-1.5 text-[12px] font-medium text-[#1a1714] transition hover:bg-[#1a1714] hover:text-[#faf8f4]"
            >
              Share
            </button>
            {isOwner && (
              <Link
                href="/add"
                className="rounded-full bg-[#1a1714] px-4 py-1.5 text-[12px] font-medium text-[#faf8f4] transition hover:opacity-85"
              >
                + New entry
              </Link>
            )}
          </div>
        </div>

        <h1
          className="mt-6 flex flex-wrap items-center gap-4 text-[52px] leading-[0.95] tracking-[-0.02em] sm:text-[72px] lg:text-[88px]"
          style={{ fontFamily: "var(--font-editorial, Georgia, serif)" }}
        >
          <span>{profile.name || profile.username}</span>
          {isOwner && onEditIdentity && (
            <button
              type="button"
              onClick={onEditIdentity}
              aria-label="Edit profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#cfc5b4] text-[#4e463b] hover:border-[#1a1714] hover:text-[#1a1714]"
            >
              <Pencil size={14} />
            </button>
          )}
        </h1>

        <div className="mt-6 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <p
            className="max-w-[46ch] text-[20px] italic leading-snug text-[#4e463b]"
            style={{ fontFamily: "var(--font-editorial, Georgia, serif)" }}
          >
            {profile.bio || "Selected work, experiments, and verifiable learning proofs."}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {links.map((link) => {
              const href = safeHref(link.url);
              if (!href) return null;
              return (
                <a
                  key={link.id}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 border-b border-[#1a1714] pb-0.5 text-[12.5px] font-medium text-[#1a1714]"
                >
                  {link.label} <ArrowUpRight size={12} />
                </a>
              );
            })}
            {isOwner && onEditLinks && (
              <button
                type="button"
                onClick={onEditLinks}
                className="border-b border-dashed border-[#9c8f7d] pb-0.5 text-[12px] font-medium text-[#7c6f5e] hover:text-[#1a1714]"
              >
                {links.length > 0 ? "Edit links" : "+ Add links"}
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="space-y-10 pt-8">
        {pinned.length > 0 && (
          <div>
            <p className="mb-2 inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#7c6f5e]">
              <Pin size={11} /> Pinned
            </p>
            <div className="divide-y divide-[#e6dfd1]">{pinned.map((p, i) => renderSpread(p, i))}</div>
          </div>
        )}

        {groups.length === 0 && pinned.length === 0 ? (
          <p className="py-12 text-[15px] text-[#7c6f5e]">No entries published yet.</p>
        ) : (
          groups.map((g) => (
            <div key={g.key} className="border-t border-[#dfd7c8] pt-8 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2
                    className="text-[28px] italic text-[#1a1714]"
                    style={{ fontFamily: "var(--font-editorial, Georgia, serif)" }}
                  >
                    {g.title}
                  </h2>
                  {isOwner && g.section && onEditSection && (
                    <button
                      type="button"
                      onClick={() => onEditSection(g.section!)}
                      aria-label={`Edit ${g.title}`}
                      className="text-[#7c6f5e] hover:text-[#1a1714]"
                    >
                      <Pencil size={12} />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {g.folders.map((f) => (
                    <Link
                      key={f.id}
                      href={`/folders/${f.id}`}
                      className="rounded-full border border-[#cfc5b4] px-3 py-0.5 text-[11.5px] text-[#4e463b] hover:border-[#1a1714]"
                    >
                      {f.name}
                    </Link>
                  ))}
                  {isOwner && g.section && onAddFolder && (
                    <button
                      type="button"
                      onClick={() => onAddFolder(g.section!)}
                      className="rounded-full border border-dashed border-[#cfc5b4] px-2.5 py-0.5 text-[11px] text-[#7c6f5e] hover:border-[#1a1714]"
                    >
                      + Folder
                    </button>
                  )}
                  {isOwner && g.section && (
                    <Link
                      href={`/add?section=${g.section.id}`}
                      className="rounded-full bg-[#1a1714] px-2.5 py-0.5 text-[11px] font-medium text-[#faf8f4]"
                    >
                      + Proof
                    </Link>
                  )}
                </div>
              </div>
              {g.proofs.length > 0 && (
                <div className="divide-y divide-[#e6dfd1]">{g.proofs.map((p, i) => renderSpread(p, i))}</div>
              )}
            </div>
          ))
        )}

        {isOwner && onAddSection && (
          <button
            type="button"
            onClick={onAddSection}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-dashed border-[#cfc5b4] py-3 text-[12.5px] font-medium text-[#7c6f5e] transition hover:border-[#1a1714] hover:text-[#1a1714]"
          >
            <Plus size={14} /> Add section
          </button>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   4. BENTO GRID (Apple / Bento.me disciplined matte modular canvas)
   Balanced equal-height cards, object-contain frames, zero giant "0" tile.
   ============================================================================ */
export function BentoProfileLayout({
  bundle,
  isOwner,
  actions,
}: {
  bundle: ProfileBundle;
  isOwner: boolean;
  actions: TemplateActions;
}) {
  const { onShare, onEditIdentity, onEditPhoto, onEditLinks, onAddSection, onEditSection, onAddFolder } = actions;
  const { profile, folders, proofs } = bundle;
  const { pinned, groups } = groupPortfolio(bundle, isOwner);
  const verified = proofs.filter((p) => p.verification.status === "verified").length;
  const activeDays = new Set(proofs.map((p) => p.date)).size;
  const links = profile.links ?? [];

  const renderTile = (proof: Proof) => (
    <Link
      key={proof.id}
      href={`/p/${proof.id}`}
      className="group flex flex-col justify-between overflow-hidden rounded-[24px] border border-slate-200/80 bg-white p-5 transition hover:-translate-y-0.5 hover:border-slate-300 md:col-span-6"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <StatusTag proof={proof} tone="light" />
            {proof.pinned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                <Pin size={9} /> Pinned
              </span>
            )}
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            {formatDateLabel(proof.date)}
          </span>
        </div>
        {proof.photoUrl && (
          <div className="flex h-48 items-center justify-center overflow-hidden rounded-xl bg-slate-50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={proof.photoUrl}
              alt={proof.title}
              className="max-h-full w-auto rounded-lg object-contain transition duration-300 group-hover:scale-[1.03]"
            />
          </div>
        )}
        <div>
          <h3 className="text-[18px] font-bold leading-snug text-slate-900 group-hover:underline">
            {proof.title}
          </h3>
          {proof.description && (
            <p className="mt-1 line-clamp-2 text-[13px] text-slate-500">
              {proof.description}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-end text-[12px] font-semibold text-slate-400 group-hover:text-slate-900">
        Open proof <ArrowUpRight size={13} className="ml-0.5" />
      </div>
    </Link>
  );

  return (
    <div
      className="mx-auto max-w-[1100px] rounded-[32px] p-4 sm:p-6"
      style={{ background: "#f2f3f7" }}
    >
      <div className="grid gap-3.5 md:grid-cols-12">
        {/* Intro Bento Tile */}
        <div className="flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-7 md:col-span-8">
          <div className="flex items-start justify-between gap-4">
            <AvatarCircle bundle={bundle} size={64} onEdit={isOwner ? onEditPhoto : undefined} />
            <div className="flex flex-wrap gap-2">
              {isOwner && onEditIdentity && (
                <button
                  type="button"
                  onClick={onEditIdentity}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil size={12} /> Edit
                </button>
              )}
              {isOwner && onEditLinks && (
                <button
                  type="button"
                  onClick={onEditLinks}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LinkIcon size={12} /> Links
                </button>
              )}
              <button
                type="button"
                onClick={onShare}
                className="rounded-full border border-slate-200 px-3.5 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                Share
              </button>
              {isOwner && (
                <Link
                  href="/add"
                  className="rounded-full bg-slate-900 px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-slate-700"
                >
                  + Add proof
                </Link>
              )}
            </div>
          </div>
          <div className="mt-6">
            <h1 className="text-[32px] font-bold leading-tight tracking-[-0.03em] text-slate-900 sm:text-[40px]">
              {profile.name || profile.username}
            </h1>
            <p className="mt-2 max-w-[54ch] text-[15px] leading-relaxed text-slate-500">
              {profile.bio || `@${profile.username} — building in public, verified proof by proof.`}
            </p>
          </div>
        </div>

        {/* Clean Snapshot Tile (never spotlights a depressing giant "0") */}
        <div className="flex flex-col justify-between rounded-[24px] bg-slate-900 p-7 text-white md:col-span-4">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-200">
            <ShieldCheck size={12} className="text-emerald-400" /> Snapshot
          </span>
          <div className="mt-6 grid grid-cols-3 gap-2">
            <div>
              <p className="text-[28px] font-bold leading-none">{proofs.length}</p>
              <p className="mt-1.5 font-mono text-[9.5px] uppercase text-slate-400">Proofs</p>
            </div>
            <div>
              <p className="text-[28px] font-bold leading-none text-emerald-400">{verified}</p>
              <p className="mt-1.5 font-mono text-[9.5px] uppercase text-slate-400">Verified</p>
            </div>
            <div>
              <p className="text-[28px] font-bold leading-none">{activeDays}</p>
              <p className="mt-1.5 font-mono text-[9.5px] uppercase text-slate-400">
                {activeDays === 1 ? "Day" : "Days"}
              </p>
            </div>
          </div>
          <p className="mt-4 font-mono text-[10.5px] text-slate-400">
            {folders.length} skill folder{folders.length === 1 ? "" : "s"}
          </p>
        </div>

        {/* Links Tile */}
        {links.length > 0 && (
          <div className="rounded-[24px] border border-slate-200/80 bg-white p-5 md:col-span-4">
            <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Links
            </p>
            <div className="flex flex-wrap gap-2">
              {links.map((link) => {
                const href = safeHref(link.url);
                if (!href) return null;
                return (
                  <a
                    key={link.id}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-800 hover:bg-slate-200"
                  >
                    {link.label} <ArrowUpRight size={12} />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Activity Tile */}
        <div className={links.length > 0 ? "md:col-span-8" : "md:col-span-12"}>
          <div className="h-full overflow-hidden rounded-[24px] border border-slate-200/80 bg-white">
            <ActivityHeatmap proofs={proofs} weeklyGoal={profile.weeklyGoal ?? 3} />
          </div>
        </div>

        {/* Pinned showcase first */}
        {pinned.length > 0 && (
          <>
            <div className="pt-2 md:col-span-12">
              <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">
                <Pin size={11} /> Pinned
              </p>
            </div>
            {pinned.map(renderTile)}
          </>
        )}

        {/* Section-grouped proof tiles with folder pills */}
        {groups.map((g) => (
          <div key={g.key} className="space-y-3 pt-2 md:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-500">
                  {g.title}
                </p>
                {isOwner && g.section && onEditSection && (
                  <button
                    type="button"
                    onClick={() => onEditSection(g.section!)}
                    aria-label={`Edit ${g.title}`}
                    className="text-slate-400 hover:text-slate-900"
                  >
                    <Pencil size={11} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {g.folders.map((f) => (
                  <Link
                    key={f.id}
                    href={`/folders/${f.id}`}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-400"
                  >
                    {f.name}
                  </Link>
                ))}
                {isOwner && g.section && onAddFolder && (
                  <button
                    type="button"
                    onClick={() => onAddFolder(g.section!)}
                    className="rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 hover:border-slate-600"
                  >
                    + Folder
                  </button>
                )}
                {isOwner && g.section && (
                  <Link
                    href={`/add?section=${g.section.id}`}
                    className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                  >
                    + Proof
                  </Link>
                )}
              </div>
            </div>
            {g.proofs.length > 0 && (
              <div className="grid gap-3.5 md:grid-cols-12">{g.proofs.map(renderTile)}</div>
            )}
          </div>
        ))}

        {isOwner && onAddSection && (
          <div className="md:col-span-12">
            <button
              type="button"
              onClick={onAddSection}
              className="flex w-full items-center justify-center gap-1.5 rounded-[20px] border border-dashed border-slate-300 bg-white/60 py-3.5 text-[12.5px] font-semibold text-slate-600 transition hover:border-slate-900 hover:text-slate-900"
            >
              <Plus size={14} /> Add section
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
