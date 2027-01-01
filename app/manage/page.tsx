"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { formatDateLabel } from "@/lib/format";
import * as store from "@/lib/store";
import { useBundle, useSession } from "@/lib/useArchiv";

type FilterKind = "all" | "public" | "private" | "verified" | "pinned";

export default function ManageProofsPage() {
  const session = useSession();
  const { bundle, loading, refresh } = useBundle(
    null,
    session.userId,
    session.ready && Boolean(session.userId),
  );

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [busyId, setBusyId] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const folderName = (id: string | null) =>
    bundle?.folders.find((f) => f.id === id)?.name ?? "No folder";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (bundle?.proofs ?? []).filter((p) => {
      if (filter === "public" && p.visibility !== "public") return false;
      if (filter === "private" && p.visibility !== "private") return false;
      if (filter === "verified" && p.verification.status !== "verified") return false;
      if (filter === "pinned" && !p.pinned) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        folderName(p.folderId).toLowerCase().includes(q)
      );
    });
  }, [bundle, query, filter]);

  async function run(id: string, fn: () => Promise<void>) {
    setBusyId(id);
    setError("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update proof.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <TopBar back="/" title="Home" right={<ThemeToggle />} />
      <div className="mx-auto max-w-[1040px] space-y-5 px-4 pb-24 pt-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
              Manage
            </p>
            <h1 className="serif mt-1 text-[28px] font-bold lg:text-[34px]">Manage proofs</h1>
            <p className="mt-1 text-[13px]" style={{ color: "var(--muted)" }}>
              Quickly pin, change visibility, edit, or delete any proof in one place.
            </p>
          </div>
          <Link href="/add" className="btn fill">
            <Plus size={15} /> Add proof
          </Link>
        </div>

        {!session.userId && session.ready ? (
          <div className="card p-6 text-center">
            <p className="text-[14px]" style={{ color: "var(--muted)" }}>
              Sign in to manage your proofs.
            </p>
            <Link href="/signin?next=%2Fmanage" className="btn fill mt-4">
              Sign in
            </Link>
          </div>
        ) : (
          <>
            {/* Search & filters */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "All"],
                    ["public", "Public"],
                    ["private", "Private"],
                    ["verified", "Verified"],
                    ["pinned", "Pinned"],
                  ] as [FilterKind, string][]
                ).map(([key, label]) => {
                  const active = filter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={active ? "chip on" : "chip"}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div
                className="flex w-full items-center gap-2 rounded-full border px-3.5 py-2 md:max-w-[280px]"
                style={{ borderColor: "var(--line-2)", background: "var(--panel)" }}
              >
                <Search size={14} style={{ color: "var(--muted)" }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by title or folder..."
                  className="flex-1 bg-transparent text-[13px] outline-none"
                  style={{ color: "var(--text)" }}
                />
                {query && (
                  <button type="button" aria-label="Clear" onClick={() => setQuery("")} style={{ color: "var(--muted)" }}>
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {error && (
              <p className="rounded-xl px-3.5 py-2.5 text-[12.5px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                {error}
              </p>
            )}

            {/* Proof list */}
            {loading && !bundle ? (
              <div className="flex justify-center py-16">
                <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
              </div>
            ) : filtered.length === 0 ? (
              <div className="card p-8 text-center">
                <p className="serif text-[20px] font-semibold">No proofs match</p>
                <p className="mt-1 text-[13px]" style={{ color: "var(--muted)" }}>
                  {query || filter !== "all"
                    ? "Try clearing your search or switching filter."
                    : "Add your first proof to see it here."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filtered.map((proof) => {
                  const isBusy = busyId === proof.id;
                  const isPublic = proof.visibility === "public";
                  const isVerified = proof.verification.status === "verified";
                  const confirming = confirmId === proof.id;

                  return (
                    <div key={proof.id} className="card p-3.5 sm:p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        {/* Left info */}
                        <div className="flex min-w-0 items-center gap-3">
                          {proof.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={proof.photoUrl}
                              alt=""
                              className="h-12 w-12 shrink-0 rounded-xl border object-cover"
                              style={{ borderColor: "var(--line)" }}
                            />
                          ) : (
                            <span
                              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-[11px] font-bold"
                              style={{ borderColor: "var(--line)", background: "var(--panel-2)", color: "var(--muted)" }}
                            >
                              <Check size={14} />
                            </span>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={`/p/${proof.id}`}
                              className="block truncate text-[14px] font-semibold hover:underline"
                            >
                              {proof.title}
                            </Link>
                            <div className="mono mt-0.5 flex flex-wrap items-center gap-2 text-[10px]" style={{ color: "var(--muted)" }}>
                              <span>{formatDateLabel(proof.date)}</span>
                              <span>· {folderName(proof.folderId)}</span>
                              {isVerified && (
                                <span className="inline-flex items-center gap-0.5" style={{ color: "var(--sage-ink)" }}>
                                  <ShieldCheck size={10} /> Verified
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right quick actions */}
                        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void run(proof.id, () => store.togglePin(proof.id))}
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold"
                            style={{
                              borderColor: proof.pinned ? "var(--sage-line)" : "var(--line)",
                              background: proof.pinned ? "var(--sage-bg)" : "var(--panel-2)",
                              color: proof.pinned ? "var(--sage-ink)" : "var(--muted)",
                            }}
                            title={proof.pinned ? "Unpin" : "Pin"}
                          >
                            <Pin size={12} /> {proof.pinned ? "Pinned" : "Pin"}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void run(proof.id, () =>
                                store.updateProof(proof.id, {
                                  visibility: isPublic ? "private" : "public",
                                }),
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold"
                            style={{
                              borderColor: isPublic ? "var(--accent)" : "var(--line)",
                              background: isPublic ? "var(--peach)" : "var(--panel-2)",
                              color: isPublic ? "var(--accent-deep)" : "var(--muted)",
                            }}
                            title="Toggle visibility"
                          >
                            {isPublic ? <Globe size={12} /> : <Lock size={12} />}
                            {isPublic ? "Public" : "Private"}
                          </button>

                          <Link
                            href={`/p/${proof.id}`}
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold"
                            style={{ borderColor: "var(--line)", background: "var(--panel-2)", color: "var(--text-soft)" }}
                          >
                            <ExternalLink size={12} /> Open
                          </Link>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmId(confirming ? null : proof.id)}
                            aria-label="Delete proof"
                            className="inline-flex items-center justify-center rounded-full border p-1.5"
                            style={{ borderColor: "var(--line)", color: "#e11d48" }}
                          >
                            {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                          </button>
                        </div>
                      </div>

                      {confirming && (
                        <div
                          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
                          style={{ borderColor: "#fda4af", background: "var(--panel-2)" }}
                        >
                          <span className="text-[12px] font-semibold" style={{ color: "#e11d48" }}>
                            Delete this proof permanently?
                          </span>
                          <div className="flex gap-2">
                            <button type="button" className="btn small" onClick={() => setConfirmId(null)}>
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="btn small"
                              style={{ background: "#e11d48", color: "#fff", borderColor: "#e11d48" }}
                              onClick={async () => {
                                setConfirmId(null);
                                await run(proof.id, () => store.deleteProof(proof.id));
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
