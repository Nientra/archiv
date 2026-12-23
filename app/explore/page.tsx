"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Loader2, Search, X } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { formatDateLabel, initials } from "@/lib/format";
import * as store from "@/lib/store";
import type { ExploreProof, PublicPerson } from "@/lib/types";

/** Words that carry no meaning for "is this the same post twice?". */
const STOP = new Set(["the", "a", "an", "we", "got", "into", "of", "and", "to", "our", "is", "in", "for", "with", "my"]);

function words(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
}

/**
 * Two proofs from the same person on the same day that say the same thing are
 * one event posted twice. They collapse into a single card so the feed reads
 * one-by-one instead of repeating itself; the card says how many it stands for.
 */
function sameStory(a: ExploreProof, b: ExploreProof): boolean {
  if (a.ownerUsername !== b.ownerUsername) return false;
  if ((a.date || "").slice(0, 10) !== (b.date || "").slice(0, 10)) return false;
  const wa = words(a.title);
  const wb = words(b.title);
  if (!wa.size || !wb.size) return false;
  let shared = 0;
  wa.forEach((w) => {
    if (wb.has(w)) shared += 1;
  });
  return shared / Math.min(wa.size, wb.size) >= 0.5;
}

type FeedItem = { proof: ExploreProof; repeats: number };

function buildFeed(proofs: ExploreProof[]): FeedItem[] {
  const out: FeedItem[] = [];
  for (const proof of proofs) {
    const twin = out.find((item) => sameStory(item.proof, proof));
    if (twin) {
      twin.repeats += 1;
      continue;
    }
    out.push({ proof, repeats: 1 });
  }
  return out;
}

/** One proof, one card: who posted it, what it is, the photo if there is one. */
function FeedCard({ item, avatar }: { item: FeedItem; avatar?: string | null }) {
  const { proof, repeats } = item;
  const [broken, setBroken] = useState(false);
  const [faceBroken, setFaceBroken] = useState(false);
  const showPhoto = Boolean(proof.photoUrl) && !broken;
  const showFace = Boolean(avatar) && !faceBroken;
  const who = proof.ownerName || `@${proof.ownerUsername}`;

  return (
    <Link href={`/p/${proof.id}`} className="feed-card">
      <span className="feed-head">
        <span className="feed-face">
          {showFace ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar as string} alt="" loading="lazy" onError={() => setFaceBroken(true)} />
          ) : (
            initials(who)
          )}
        </span>
        <span className="feed-who">
          <span className="feed-name">{who}</span>
          <span className="mono feed-sub">
            @{proof.ownerUsername} · {formatDateLabel(proof.date)}
            {repeats > 1 ? ` · ${repeats} posts` : ""}
          </span>
        </span>
        {proof.verified && (
          <span className="feed-tick" title="Verified against its source">
            <BadgeCheck size={13} />
            <span>Verified</span>
          </span>
        )}
      </span>

      {showPhoto && (
        <span className="feed-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={proof.photoUrl as string} alt="" loading="lazy" onError={() => setBroken(true)} />
        </span>
      )}

      <span className="feed-title">{proof.title}</span>
      {proof.description && <span className="feed-desc">{proof.description}</span>}
      <span className="feed-open">Read proof</span>
    </Link>
  );
}

export default function ExplorePage() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [proofs, setProofs] = useState<ExploreProof[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    const handle = setTimeout(() => {
      setLoading(true);
      store
        .explore(query)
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
          if (alive) setLoading(false);
        });
    }, 200);
    return () => {
      alive = false;
      clearTimeout(handle);
    };
  }, [query]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const feed = useMemo(() => buildFeed(proofs), [proofs]);
  const faces = useMemo(() => {
    const map = new Map<string, string | null>();
    people.forEach((p) => map.set(p.username, p.avatarUrl));
    return map;
  }, [people]);
  const searching = query.trim().length > 0;

  function closeSearch() {
    setOpen(false);
    setQuery("");
  }

  return (
    <>
      <TopBar
        right={
          <>
            <button
              type="button"
              onClick={() => (open ? closeSearch() : setOpen(true))}
              aria-label={open ? "Close search" : "Search"}
              aria-expanded={open}
              className="topbar-icon"
              style={{ borderColor: "var(--line-2)", color: open ? "var(--accent-deep)" : "var(--muted)", background: "var(--panel)" }}
            >
              {open ? <X size={15} /> : <Search size={15} />}
            </button>
            <ThemeToggle />
          </>
        }
      />

      {open && (
        <div className="search-bar">
          <Search size={14} style={{ color: "var(--muted-2)" }} />
          <input
            ref={inputRef}
            className="w-full bg-transparent text-[13px] outline-none"
            placeholder="Search people and proofs…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search people and proofs"
          />
          {loading && <Loader2 size={13} className="animate-spin" style={{ color: "var(--muted-2)" }} />}
        </div>
      )}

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

        {searching && people.length > 0 && (
          <section className="mt-4">
            <p className="mono mb-1.5 text-[9.5px] uppercase tracking-[0.16em]" style={{ color: "var(--muted-2)" }}>
              People
            </p>
            <div className="flex flex-col gap-1.5">
              {people.slice(0, 6).map((person) => (
                <Link key={person.id} href={`/u/${person.username}`} className="search-person">
                  <span className="feed-face">
                    {person.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={person.avatarUrl} alt="" loading="lazy" />
                    ) : (
                      initials(person.name || person.username)
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold">{person.name || `@${person.username}`}</span>
                    <span className="mono block truncate text-[10px]" style={{ color: "var(--muted)" }}>
                      @{person.username} · {person.proofs} {person.proofs === 1 ? "proof" : "proofs"}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="mt-4 pb-6">
          {feed.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed px-4 py-5 text-center"
              style={{ borderColor: "#dfc5a6", background: "color-mix(in srgb, var(--panel) 88%, transparent)" }}
            >
              <p className="text-[12.5px] font-semibold">
                {searching ? "Nothing matches that" : loading ? "Loading…" : "No public proofs yet"}
              </p>
              {(!loading || searching) && (
                <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                  {searching
                    ? "Try another word, or close the search."
                    : "Proofs land here when someone makes one public. Nothing is missing."}
                </p>
              )}
            </div>
          ) : (
            <div className="feed">
              {feed.map((item) => (
                <FeedCard key={item.proof.id} item={item} avatar={faces.get(item.proof.ownerUsername)} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
