"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Folder as FolderIcon, Loader2, Plus, Search } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ErrorLine, FolderSheet } from "@/components/Sheets";
import { VerificationBadge } from "@/components/Badge";
import { formatDateLabel } from "@/lib/format";
import * as store from "@/lib/store";
import { useBundle, useSession } from "@/lib/useArchiv";

export default function SkillsPage() {
  const session = useSession();
  // A profile links here with ?u=<username>, so a visitor sees that person's
  // public skills instead of their own empty list.
  const [owner, setOwner] = useState<string | null>(null);
  useEffect(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get("u");
      setOwner(raw ? raw.toLowerCase() : null);
    } catch {
      setOwner(null);
    }
  }, []);
  const { bundle, loading, refresh } = useBundle(
    owner,
    session.userId,
    owner ? true : session.ready && Boolean(session.userId),
  );
  const isOwner = Boolean(bundle && session.userId && bundle.profile.id === session.userId);
  const folderHref = (id: string) => (owner ? `/folders/${id}?u=${owner}` : `/folders/${id}`);
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(() => {
    if (!bundle) return [];
    return bundle.folders.map((folder) => {
      const proofs = bundle.proofs.filter((p) => p.folderId === folder.id);
      return {
        folder,
        proofs: proofs.length,
        verified: proofs.filter((p) => p.verification.status === "verified").length,
        last: proofs.reduce<string | null>((acc, p) => (!acc || p.date > acc ? p.date : acc), null),
      };
    });
  }, [bundle]);

  const filtered = rows.filter((r) => r.folder.name.toLowerCase().includes(query.trim().toLowerCase()));
  const totalProofs = rows.reduce((sum, r) => sum + r.proofs, 0);
  const totalVerified = rows.reduce((sum, r) => sum + r.verified, 0);

  return (
    <>
      <TopBar
        right={
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isOwner && (
              <button type="button" className="ghost flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold" style={{ borderColor: "var(--line-2)", color: "var(--text)" }} onClick={() => setSheet(true)}>
                <Plus size={12} style={{ color: "var(--accent)" }} /> New folder
              </button>
            )}
          </div>
        }
      />

      <div className="px-4 pt-4">
        <h1 className="serif text-[27px] font-semibold leading-tight">Skills</h1>
        <p className="mt-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
          {owner && bundle ? `${bundle.profile.name || `@${owner}`} · ` : ""}
          {rows.length} folders · {totalProofs} proofs ·{" "}
          <b style={{ color: "var(--sage-ink)" }}>{totalVerified} verified</b>
        </p>

        <div className="mt-3 flex items-center gap-2 rounded-full border px-3 py-2" style={{ borderColor: "var(--line)", background: "var(--panel)" }}>
          <Search size={13} style={{ color: "var(--muted-2)" }} />
          <input
            className="w-full bg-transparent text-[12px] outline-none"
            placeholder="Search folders…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {loading && !bundle ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed p-5 text-center" style={{ borderColor: "#dfc5a6" }}>
            <FolderIcon size={20} style={{ color: "var(--accent)" }} className="mx-auto" />
            <p className="serif mt-2 text-lg font-semibold">{rows.length === 0 ? "No folders yet" : "No match"}</p>
            <p className="mt-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
              {rows.length === 0 ? "A folder is one thing you are learning." : "Try another word."}
            </p>
            {rows.length === 0 && isOwner && (
              <button type="button" className="btn fill mt-4" onClick={() => setSheet(true)}>
                <Plus size={14} /> New folder
              </button>
            )}
          </div>
        ) : (
          <div className="card mt-3 overflow-hidden">
            {filtered.map((row, index) => (
              <Link
                key={row.folder.id}
                href={folderHref(row.folder.id)}
                className="flex items-center gap-3 px-3 py-3"
                style={{ borderTop: index === 0 ? "none" : "1px solid #f7ebdb" }}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
                  style={{ background: row.folder.color, color: "#fffdf8" }}
                >
                  <FolderIcon size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.8px] font-semibold">{row.folder.name}</span>
                  <span className="mono block text-[10px]" style={{ color: "var(--muted)" }}>
                    {row.proofs} {row.proofs === 1 ? "proof" : "proofs"}
                    {row.last ? ` · last ${formatDateLabel(row.last)}` : ""}
                  </span>
                </span>
                <span className="mono shrink-0 text-[9.5px]" style={{ color: row.verified ? "var(--sage-ink)" : "var(--muted-2)" }}>
                  {row.verified} verified
                </span>
                <ChevronRight size={13} style={{ color: "#c9a98c" }} />
              </Link>
            ))}
          </div>
        )}

        <div className="card mt-4 space-y-2.5 p-3.5">
          <div className="flex items-start gap-2">
            <VerificationBadge verification={{ status: "verified", label: "GitHub" }} compact />
            <p className="text-[10.5px] leading-[1.5]" style={{ color: "var(--muted)" }}>
              <b style={{ color: "var(--text-soft)" }}>Fetched from the source</b> — a commit, a solve count, a repo. The
              source is printed on the card and can be opened.
            </p>
          </div>
          <div className="flex items-start gap-2 border-t pt-2.5" style={{ borderColor: "#f5e6d4" }}>
            <VerificationBadge verification={{ status: "self" }} compact />
            <p className="text-[10.5px] leading-[1.5]" style={{ color: "var(--muted)" }}>
              <b style={{ color: "var(--text-soft)" }}>Your word, marked as yours</b> — for workshops, events and team
              work no API can confirm. Never shown as verified.
            </p>
          </div>
        </div>

        <ErrorLine message={error} />
      </div>

      {sheet && (
        <FolderSheet
          onClose={() => setSheet(false)}
          onSave={async (name, color) => {
            if (!session.userId) throw new Error("Sign in first.");
            try {
              await store.addFolder(session.userId, name, color);
              await refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Could not create the folder.");
              throw e;
            }
          }}
        />
      )}
    </>
  );
}
