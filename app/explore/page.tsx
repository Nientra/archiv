"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Search, X } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { buildFeed, FeedCard } from "@/components/FeedCard";
import { getSeenProofIds, markProofSeen, rankExploreProofs } from "@/lib/rank";
import { ExploreReelsViewer } from "@/components/ExploreReelsViewer";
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

        {/* Quiet underline filter row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All"],
                ["verified", "Verified"],
                ["photos", "With photo"],
              ] as [FilterKind, string][]
            ).map(([key, label]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition"
                  style={{
                    borderColor: active ? "var(--text)" : "var(--line)",
                    background: active ? "var(--text)" : "transparent",
                    color: active ? "var(--bg)" : "var(--muted)",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-[12.5px]">
            {(["top", "newest"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSortBy(mode)}
                className={sortBy === mode ? "font-semibold underline underline-offset-4" : ""}
                style={{ color: sortBy === mode ? "var(--text)" : "var(--muted)" }}
              >
                {mode === "top" ? "Top" : "Newest"}
              </button>
            ))}
            {!loading && (
              <span className="mono text-[11px]" style={{ color: "var(--muted-2)" }}>
                {filteredProofs.length}
              </span>
            )}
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
                {query || filter !== "all" ? "No matching proofs" : "No public proofs yet"}
              </h2>
              <p className="mx-auto mt-1.5 max-w-[44ch] text-[13.5px]" style={{ color: "var(--muted)" }}>
                {query || filter !== "all"
                  ? "Clear the search or switch back to All."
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
                  <div
                    key={item.proof.id}
                    className="cursor-pointer"
                    onClick={(e) => {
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

      {reelIndex !== null && (
        <ExploreReelsViewer
          proofs={feed.map((item) => item.proof)}
          avatars={faces}
          startIndex={reelIndex}
          onSeen={(id) => {
            markProofSeen(id);
            setSeenIds((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
          }}
          onClose={() => setReelIndex(null)}
        />
      )}
    </>
  );
}
