"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, Image as ImageIcon, Plus, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { buildFeed, FeedCard } from "@/components/FeedCard";
import { ExploreReelsViewer } from "@/components/ExploreReelsViewer";
import { getSeenProofIds, markProofSeen, rankExploreProofs } from "@/lib/rank";
import { initials } from "@/lib/format";
import * as store from "@/lib/store";
import type { ExploreProof, PublicPerson } from "@/lib/types";

const PAGE = 24;
type FilterKind = "all" | "verified" | "photos";

export default function ExplorePage() {
  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [proofs, setProofs] = useState<ExploreProof[]>([]);
  const [limit, setLimit] = useState(PAGE);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [sortBy, setSortBy] = useState<"top" | "newest">("top");
  const [reelIndex, setReelIndex] = useState<number | null>(null);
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

  const verifiedTotal = useMemo(() => proofs.filter((p) => p.verified).length, [proofs]);

  const filteredProofs = useMemo(() => {
    const base = proofs.filter((p) => {
      if (filter === "verified" && !p.verified) return false;
      if (filter === "photos" && !p.photoUrl) return false;
      return true;
    });
    return sortBy === "top" ? rankExploreProofs(base, seenIds) : base;
  }, [proofs, filter, sortBy, seenIds]);

  const feed = useMemo(() => buildFeed(filteredProofs), [filteredProofs]);
  const faces = useMemo(() => {
    const map = new Map<string, string | null>();
    people.forEach((p) => map.set(p.username, p.avatarUrl));
    return map;
  }, [people]);

  return (
    <>
      <TopBar right={<ThemeToggle />} />

      <div className="mx-auto max-w-[1140px] space-y-6 px-4 pb-24 pt-5">
        {/* Studio Hero Header */}
        <section
          className="relative overflow-hidden rounded-3xl border p-6 lg:p-8"
          style={{
            borderColor: "var(--line)",
            background:
              "radial-gradient(600px 260px at 90% 0%, rgba(99,102,241,0.16), transparent 65%), radial-gradient(520px 240px at 8% 100%, rgba(16,185,129,0.12), transparent 62%), var(--panel)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-[560px]">
              <span className="chip inline-flex items-center gap-1.5">
                <Sparkles size={11} /> Public archive
              </span>
              <h1 className="serif mt-3 text-[30px] font-bold leading-[1.08] tracking-tight lg:text-[40px]">
                Discover real work, not feeds.
              </h1>
              <p className="mt-2 text-[14px] leading-relaxed" style={{ color: "var(--muted)" }}>
                Browse public learning proofs backed by live GitHub repos, LeetCode stats, and checked links. Private entries never appear here.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="chip neutral">
                  <Compass size={11} /> {proofs.length} public proof{proofs.length === 1 ? "" : "s"}
                </span>
                <span className="chip sage">
                  <ShieldCheck size={11} /> {verifiedTotal} verified
                </span>
                <span className="chip neutral">
                  {people.length} portfolio{people.length === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <div className="w-full lg:max-w-[340px]">
              <div
                className="flex items-center gap-2.5 rounded-2xl border px-4 py-3 shadow-sm"
                style={{ borderColor: "var(--line-2)", background: "var(--panel)" }}
              >
                <Search size={16} className="shrink-0" style={{ color: "var(--accent)" }} />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLoading(true);
                  }}
                  placeholder="Search proofs, skills, or people..."
                  className="flex-1 bg-transparent text-[13.5px] outline-none"
                  style={{ color: "var(--text)" }}
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    style={{ color: "var(--muted)" }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "All proofs", Compass],
              ["verified", "Verified only", ShieldCheck],
              ["photos", "With photos", ImageIcon],
            ] as [FilterKind, string, typeof Compass][]
          ).map(([key, label, Icon]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] font-semibold transition"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--line)",
                  background: active ? "var(--accent)" : "var(--panel)",
                  color: active ? "#ffffff" : "var(--text-soft)",
                  boxShadow: active ? "var(--shadow-warm)" : "none",
                }}
              >
                <Icon size={13} />
                {label}
              </button>
            );
          })}
          <div className="ml-auto flex items-center gap-2">
            <div
              className="inline-flex rounded-full border p-0.5"
              style={{ borderColor: "var(--line)", background: "var(--panel)" }}
            >
              {(["top", "newest"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortBy(mode)}
                  className="rounded-full px-3 py-1 text-[11.5px] font-semibold capitalize transition"
                  style={{
                    background: sortBy === mode ? "var(--peach)" : "transparent",
                    color: sortBy === mode ? "var(--accent-deep)" : "var(--muted)",
                  }}
                >
                  {mode}
                </button>
              ))}
            </div>
            {!loading && (
              <span className="mono hidden text-[11px] sm:inline" style={{ color: "var(--muted)" }}>
                {filteredProofs.length}
              </span>
            )}
          </div>
        </div>

        {error && (
          <p
            className="rounded-2xl border px-4 py-3 text-[12.5px]"
            style={{ borderColor: "#fda4af", background: "var(--panel)", color: "#e11d48" }}
          >
            {error}
          </p>
        )}

        {/* Public portfolios strip */}
        {people.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--muted)" }}>
                Public portfolios
              </p>
              <Link href="/search" className="inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: "var(--accent)" }}>
                View all <ArrowRight size={12} />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {people.slice(0, 8).map((person) => (
                <Link
                  key={person.id}
                  href={`/u/${person.username}`}
                  className="card group flex items-center gap-3 p-3.5 transition hover:-translate-y-0.5"
                >
                  <span className="avatar-ring shrink-0">
                    {person.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={person.avatarUrl} alt={person.name} className="h-10 w-10 rounded-full object-cover" />
                    ) : (
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-full text-[13px] font-bold"
                        style={{ background: "var(--panel)", color: "var(--accent)" }}
                      >
                        {initials(person.name || person.username)}
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold group-hover:underline">
                      {person.name || person.username}
                    </p>
                    <p className="mono truncate text-[10.5px]" style={{ color: "var(--muted)" }}>
                      @{person.username} · {person.proofs} proof{person.proofs === 1 ? "" : "s"}
                    </p>
                  </div>
                  {person.verified > 0 && (
                    <span title={`${person.verified} verified`}>
                      <CheckCircle2 size={15} className="shrink-0" style={{ color: "var(--sage)" }} />
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Proof feed */}
        <section>
          {loading && feed.length === 0 ? (
            <div className="feed">
              <div className="skeleton skeleton-card tall" />
              <div className="skeleton skeleton-card tall" />
              <div className="skeleton skeleton-card tall" />
            </div>
          ) : feed.length === 0 ? (
            <div className="card grid gap-6 p-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:p-8">
              <div>
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-2xl"
                  style={{ background: "var(--peach)", color: "var(--accent)" }}
                >
                  <Compass size={21} />
                </span>
                <h2 className="serif mt-4 text-[24px] font-bold leading-tight">
                  {query || filter !== "all" ? "No matching public proofs" : "Be the first to share a public proof"}
                </h2>
                <p className="mt-2 max-w-[46ch] text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                  {query || filter !== "all"
                    ? "Try clearing your search or switching back to All proofs."
                    : "Mark any proof as Public on /add — or attach a GitHub repo or LeetCode profile to get a verified green badge automatically."}
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {query || filter !== "all" ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                    >
                      Clear filters
                    </button>
                  ) : (
                    <>
                      <Link href="/add" className="btn fill">
                        <Plus size={15} /> Add a public proof
                      </Link>
                      <Link href="/tools" className="btn">
                        Import from GitHub
                      </Link>
                    </>
                  )}
                </div>
              </div>

              {/* Example preview card showing what a verified proof looks like */}
              <div
                className="rounded-2xl border p-4 opacity-90"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                aria-hidden="true"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono text-[9.5px] uppercase tracking-[0.14em]" style={{ color: "var(--muted)" }}>
                    Preview card
                  </span>
                  <span className="badge verified">
                    <ShieldCheck size={10} /> Verified <span className="src">GitHub</span>
                  </span>
                </div>
                <p className="serif mt-3 text-[16px] font-semibold">Built a REST API with rate limiting</p>
                <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
                  Deployed on Vercel, verified directly against the public GitHub repository and latest commit.
                </p>
                <div className="mt-3 flex gap-1.5">
                  <span className="chip neutral">Next.js</span>
                  <span className="chip neutral">TypeScript</span>
                  <span className="chip neutral">Supabase</span>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="feed">
                {feed.map((item, idx) => (
                  <div
                    key={item.proof.id}
                    className="cursor-pointer"
                    onClick={(e) => {
                      // Intercept card navigation on /explore to launch the vertical Reels viewer
                      if ((e.target as HTMLElement).closest("a")) {
                        e.preventDefault();
                        markProofSeen(item.proof.id);
                        setSeenIds((prev) => new Set(prev).add(item.proof.id));
                        setReelIndex(idx);
                      }
                    }}
                  >
                    <FeedCard item={item} avatar={faces.get(item.proof.ownerUsername)} />
                  </div>
                ))}
              </div>
              {reelIndex !== null && (
                <ExploreReelsViewer
                  proofs={filteredProofs}
                  avatars={faces}
                  startIndex={reelIndex}
                  onSeen={(id) => {
                    markProofSeen(id);
                    setSeenIds((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
                  }}
                  onClose={() => setReelIndex(null)}
                />
              )}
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
    </>
  );
}
