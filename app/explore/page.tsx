"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { buildFeed, FeedCard } from "@/components/FeedCard";
import * as store from "@/lib/store";
import type { ExploreProof, PublicPerson } from "@/lib/types";

const PAGE = 24;

export default function ExplorePage() {
  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [proofs, setProofs] = useState<ExploreProof[]>([]);
  const [limit, setLimit] = useState(PAGE);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");

  // The feed asks for one page at a time instead of the whole table, and only
  // re-fetches when "Load more" raises the page size.
  useEffect(() => {
    let alive = true;
    store
      .explore("", limit)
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
    return () => {
      alive = false;
    };
  }, [limit]);

  const feed = useMemo(() => buildFeed(proofs), [proofs]);
  const faces = useMemo(() => {
    const map = new Map<string, string | null>();
    people.forEach((p) => map.set(p.username, p.avatarUrl));
    return map;
  }, [people]);

  return (
    <>
      <TopBar
        right={
          <>
            <Link
              href="/search"
              aria-label="Search"
              title="Search"
              className="topbar-icon"
              style={{ borderColor: "var(--line-2)", color: "var(--muted)", background: "var(--panel)" }}
            >
              <Search size={15} />
            </Link>
            <ThemeToggle />
          </>
        }
      />

      <div className="px-4 pt-4">
        <h1 className="serif text-[25px] font-semibold leading-tight">Explore</h1>
        <p className="mt-0.5 text-[11.5px]" style={{ color: "var(--muted)" }}>
          Public proofs, one at a time. Nothing private shows up here.
        </p>

        {error && (
          <p className="mt-3 rounded-xl border px-3 py-2 text-[11.5px]" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
            {error}
          </p>
        )}

        <section className="mt-4 pb-6">
          {loading && feed.length === 0 ? (
            <div className="feed">
              <div className="skeleton skeleton-card tall" />
              <div className="skeleton skeleton-card tall" />
              <div className="skeleton skeleton-card" />
            </div>
          ) : feed.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed px-4 py-5 text-center"
              style={{ borderColor: "#dfc5a6", background: "color-mix(in srgb, var(--panel) 88%, transparent)" }}
            >
              <p className="text-[12.5px] font-semibold">No public proofs yet</p>
              <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                Proofs land here when someone makes one public. Nothing is missing.
              </p>
            </div>
          ) : (
            <>
              <div className="feed">
                {feed.map((item) => (
                  <FeedCard key={item.proof.id} item={item} avatar={faces.get(item.proof.ownerUsername)} />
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
    </>
  );
}
