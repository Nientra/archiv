"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Eye, FileText, Image as ImageIcon, LayoutGrid, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { buildFeed, FeedCard } from "@/components/FeedCard";
import { getSeenProofIds, markProofSeen, rankExploreProofs } from "@/lib/rank";
import { ExploreReelsViewer } from "@/components/ExploreReelsViewer";
import { initials } from "@/lib/format";
import * as store from "@/lib/store";
import type { ExploreProof, PublicPerson } from "@/lib/types";

const PAGE = 24;
type FilterKind = "all" | "verified" | "photos" | "text";

export default function ExplorePage() {
  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [proofs, setProofs] = useState<ExploreProof[]>([]);
  const [limit, setLimit] = useState(PAGE);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [viewMode, setViewMode] = useState<"new" | "seen">("new");
  const [reelIndex, setReelIndex] = useState<number | null>(null);
  const [reelProofs, setReelProofs] = useState<ExploreProof[] | null>(null);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setSeenIds(getSeenProofIds());
  }, []);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      store
        .explore(query.trim(), limit)
        .then((result) => {
          if (!alive) return;
          setPeople(result.people);
          setProofs(result.proofs);
          setError("");
        })
        .catch((e: unknown) => {
          if (alive) setError(e instanceof Error ? e.message : "Could not load the feed.");
        })
        .finally(() => {
          if (!alive) return;
          setLoading(false);
          setMore(false);
        });
    }, query ? 220 : 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, limit]);

  const { newProofs, seenProofs } = useMemo(() => {
    const fresh: ExploreProof[] = [];
    const seen: ExploreProof[] = [];
    for (const p of proofs) {
      if (seenIds.has(p.id)) seen.push(p);
      else fresh.push(p);
    }
    return { newProofs: fresh, seenProofs: seen };
  }, [proofs, seenIds]);

  const tabProofs = viewMode === "new" ? newProofs : seenProofs;

  const counts = useMemo(() => {
    const verified = tabProofs.filter((p) => p.verified).length;
    const withPhoto = tabProofs.filter((p) => Boolean(p.photoUrl)).length;
    const textOnly = tabProofs.filter((p) => !p.photoUrl).length;
    return { all: tabProofs.length, verified, photos: withPhoto, text: textOnly };
  }, [tabProofs]);

  const filteredProofs = useMemo(() => {
    const base = tabProofs.filter((p) => {
      if (filter === "verified" && !p.verified) return false;
      if (filter === "photos" && !p.photoUrl) return false;
      if (filter === "text" && Boolean(p.photoUrl)) return false;
      return true;
    });
    return viewMode === "new" ? rankExploreProofs(base, seenIds) : base;
  }, [tabProofs, filter, viewMode, seenIds]);

  const feed = useMemo(() => buildFeed(filteredProofs), [filteredProofs]);
  // First paint has no proofs yet: the counts show a placeholder instead of a
  // confident "0", and the feed shows its skeleton until the data lands.
  const firstLoad = loading && proofs.length === 0;
  const faces = useMemo(() => {
    const map = new Map<string, string | null>();
    people.forEach((p) => map.set(p.username, p.avatarUrl));
    return map;
  }, [people]);

  return (
    <>
      <TopBar right={<ThemeToggle />} />

      <div className="mx-auto max-w-[1140px] space-y-6 px-4 pb-24 pt-8">
        {/* Clean editorial header — no gradient box, no eyebrow */}
        <header
          className="flex flex-col gap-5 border-b pb-6 md:flex-row md:items-end md:justify-between"
          style={{ borderColor: "var(--line)" }}
        >
          <div>
            <h1 className="text-[32px] font-semibold tracking-[-0.03em]">Explore</h1>
            <p className="mt-1 text-[14.5px]" style={{ color: "var(--muted)" }}>
              Public proofs shared by people building and learning. Private entries stay off this page.
            </p>
          </div>

          <div
            className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 md:max-w-[300px]"
            style={{ borderColor: "var(--line-2)", background: "var(--panel)" }}
          >
            <Search size={15} className="shrink-0" style={{ color: "var(--muted)" }} />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLoading(true);
              }}
              placeholder="Search proofs or people"
              className="flex-1 bg-transparent text-[13.5px] outline-none"
              style={{ color: "var(--text)" }}
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery("")} style={{ color: "var(--muted)" }}>
                <X size={14} />
              </button>
            )}
          </div>
        </header>

        {/* Crisp Notion/Linear-style filter toolbar with live counts */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-2"
          style={{ borderColor: "var(--line)", background: "var(--panel)", boxShadow: "var(--shadow-card)" }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all" as const, label: "All", count: counts.all, Icon: LayoutGrid, activeBg: "#eff6ff", activeFg: "#1d4ed8", activeBorder: "#bfdbfe" },
                { key: "verified" as const, label: "Verified", count: counts.verified, Icon: ShieldCheck, activeBg: "#dcfce7", activeFg: "#15803d", activeBorder: "#bbf7d0" },
                { key: "photos" as const, label: "Photos", count: counts.photos, Icon: ImageIcon, activeBg: "#fef3c7", activeFg: "#b45309", activeBorder: "#fde68a" },
                { key: "text" as const, label: "Text", count: counts.text, Icon: FileText, activeBg: "#ffedd5", activeFg: "#c2410c", activeBorder: "#fed7aa" },
              ]
            ).map(({ key, label, count, Icon, activeBg, activeFg, activeBorder }) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12.5px] font-semibold transition hover:-translate-y-[1px]"
                  style={{
                    borderColor: active ? activeBorder : "transparent",
                    background: active ? activeBg : "transparent",
                    color: active ? activeFg : "var(--muted)",
                  }}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                  <span
                    className="mono rounded-md px-1.5 py-0.5 text-[10px]"
                    style={{
                      background: active ? "rgba(255,255,255,0.65)" : "var(--panel-2)",
                      color: active ? activeFg : "var(--muted-2)",
                    }}
                  >
                    {firstLoad ? "…" : count}
                  </span>
                </button>
              );
            })}

            {(query || filter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[12px] font-semibold transition hover:bg-[var(--panel-2)]"
                style={{ color: "var(--muted)" }}
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>

          <div
            className="inline-flex rounded-xl p-1"
            style={{ background: "var(--panel-2)" }}
            role="group"
            aria-label="Filter by viewed status"
          >
            {(
              [
                { mode: "new" as const, label: "New", count: newProofs.length, Icon: Sparkles },
                { mode: "seen" as const, label: "Seen", count: seenProofs.length, Icon: Eye },
              ]
            ).map(({ mode, label, count, Icon }) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12px] font-semibold transition"
                  style={{
                    background: active ? "var(--panel)" : "transparent",
                    color: active ? "var(--text)" : "var(--muted)",
                    boxShadow: active ? "0 1px 3px rgba(17,24,39,0.08)" : "none",
                  }}
                >
                  <Icon size={12} style={{ color: active ? "var(--accent)" : undefined }} />
                  <span>{label}</span>
                  <span
                    className="mono rounded-md px-1.5 py-0.5 text-[10px]"
                    style={{
                      background: active ? "var(--panel-2)" : "transparent",
                      color: active ? "var(--text-soft)" : "var(--muted-2)",
                    }}
                  >
                    {firstLoad ? "…" : count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="rounded-lg border px-4 py-3 text-[13px]" style={{ borderColor: "var(--line)", color: "#b91c1c" }}>
            {error}
          </p>
        )}

        {/* Quiet horizontal people index */}
        {people.length > 0 && (
          <section className="flex gap-2.5 overflow-x-auto pb-1">
            {people.slice(0, 10).map((person) => (
              <Link
                key={person.id}
                href={`/u/${person.username}`}
                className="flex shrink-0 items-center gap-2.5 rounded-lg border px-3 py-2 transition-colors hover:border-[var(--line-2)]"
                style={{ borderColor: "var(--line)", background: "var(--panel)" }}
              >
                {person.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={person.avatarUrl} alt={person.name} className="h-7 w-7 shrink-0 rounded-full object-cover" />
                ) : (
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                    style={{ background: "var(--panel-2)", color: "var(--text)" }}
                  >
                    {initials(person.name || person.username)}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[12.5px] font-medium leading-tight">
                    {person.name || person.username}
                  </span>
                  <span className="mono block truncate text-[10px]" style={{ color: "var(--muted)" }}>
                    @{person.username}
                    {person.verified > 0 ? ` · ${person.verified} verified` : ""}
                  </span>
                </span>
                {person.verified > 0 && <Check size={12} style={{ color: "var(--sage-ink)" }} />}
              </Link>
            ))}
          </section>
        )}

        {/* Feed */}
        <section>
          {firstLoad && (
            <p className="mb-3 text-[12.5px]" style={{ color: "var(--muted)" }} role="status">
              Loading public proofs…
            </p>
          )}
          {loading && feed.length === 0 ? (
            <div className="feed">
              <div className="skeleton skeleton-card tall" />
              <div className="skeleton skeleton-card tall" />
              <div className="skeleton skeleton-card tall" />
            </div>
          ) : feed.length === 0 ? (
            <div
              className="rounded-xl border px-6 py-12 text-center"
              style={{ borderColor: "var(--line)", background: "var(--panel)" }}
            >
              <h2 className="text-[19px] font-semibold tracking-tight">
                {query || filter !== "all"
                  ? "No matching proofs"
                  : viewMode === "seen"
                    ? "Nothing in Seen yet"
                    : seenProofs.length > 0
                      ? "You’re all caught up"
                      : "No public proofs yet"}
              </h2>
              <p className="mx-auto mt-1.5 max-w-[44ch] text-[13.5px]" style={{ color: "var(--muted)" }}>
                {query || filter !== "all"
                  ? "Clear the search or switch back to All."
                  : viewMode === "seen"
                    ? "Open a proof in New and it will show up here so you can revisit it anytime."
                    : seenProofs.length > 0
                      ? "You’ve seen every loaded proof. Switch to Seen to revisit them."
                      : "Set a proof to Public when you save it to list it here."}
              </p>
              <div className="mt-5 flex justify-center gap-2">
                {query || filter !== "all" ? (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => {
                      setQuery("");
                      setFilter("all");
                    }}
                  >
                    Clear filters
                  </button>
                ) : viewMode === "seen" ? (
                  <button type="button" className="btn small fill" onClick={() => setViewMode("new")}>
                    Browse New
                  </button>
                ) : seenProofs.length > 0 ? (
                  <button type="button" className="btn small fill" onClick={() => setViewMode("seen")}>
                    View Seen
                  </button>
                ) : (
                  <Link href="/add" className="btn small fill">
                    Add proof
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="feed">
                {feed.map((item, idx) => (
                  <FeedCard
                    key={item.proof.id}
                    item={item}
                    avatar={faces.get(item.proof.ownerUsername)}
                    onOpen={() => {
                      markProofSeen(item.proof.id);
                      setReelProofs(feed.map((f) => f.proof));
                      setReelIndex(idx);
                    }}
                  />
                ))}
              </div>
              {proofs.length >= limit && (
                <button
                  type="button"
                  className="show-all"
                  disabled={more}
                  onClick={() => {
                    setMore(true);
                    setLoading(true);
                    setLimit((n) => n + PAGE);
                  }}
                >
                  {more ? "Loading…" : "Load more"}
                </button>
              )}
            </>
          )}
        </section>
      </div>

      {reelIndex !== null && reelProofs && (
        <ExploreReelsViewer
          proofs={reelProofs}
          avatars={faces}
          startIndex={reelIndex}
          onSeen={(id) => {
            markProofSeen(id);
          }}
          onClose={() => {
            setReelIndex(null);
            setReelProofs(null);
            setSeenIds(getSeenProofIds());
          }}
        />
      )}
    </>
  );
}
