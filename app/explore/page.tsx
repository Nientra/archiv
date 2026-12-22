"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Compass, Loader2, Search } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { formatDateLabel, initials } from "@/lib/format";
import * as store from "@/lib/store";
import type { ExploreProof, PublicPerson } from "@/lib/types";

/** One discover tile: the photo if it loads, a marked placeholder if it does not. */
function DiscoverThumb({ proof }: { proof: ExploreProof }) {
  const [broken, setBroken] = useState(false);
  const showPhoto = Boolean(proof.photoUrl) && !broken;
  return (
    <span className={`discover-media ${showPhoto ? "" : "empty"}`}>
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={proof.photoUrl as string} alt="" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <span className="discover-empty" aria-hidden>
          {proof.title.slice(0, 1).toUpperCase()}
        </span>
      )}
      {proof.verified && (
        <span className="discover-tick" title="Verified against its source">
          <BadgeCheck size={13} />
        </span>
      )}
    </span>
  );
}

export default function ExplorePage() {
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [proofs, setProofs] = useState<ExploreProof[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
          if (alive) setError(e instanceof Error ? e.message : "Could not load the discover feed.");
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

  const searching = query.trim().length > 0;

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <div className="px-4 pt-4">
        <h1 className="serif flex items-center gap-2 text-[27px] font-semibold leading-tight">
          <Compass size={22} style={{ color: "var(--accent)" }} />
          Explore
        </h1>
        <p className="mt-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
          People and proofs that are public. Nothing private shows up here.
        </p>

        <div
          className="mt-3 flex items-center gap-2 rounded-full border px-3 py-2"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          <Search size={14} style={{ color: "var(--muted-2)" }} />
          <input
            className="w-full bg-transparent text-[12.5px] outline-none"
            placeholder="Search people and proofs…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search people and proofs"
          />
          {loading && <Loader2 size={13} className="animate-spin" style={{ color: "var(--muted-2)" }} />}
        </div>

        {error && (
          <p className="mt-3 rounded-xl border px-3 py-2 text-[11.5px]" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
            {error}
          </p>
        )}

        <section className="mt-5">
          <div className="row-head">
            <h2>People</h2>
            <span className="count">{people.length}</span>
          </div>
          {people.length === 0 ? (
            <div className="px-4">
              <div
                className="rounded-2xl border border-dashed px-4 py-3 text-center"
                style={{ borderColor: "#dfc5a6", background: "color-mix(in srgb, var(--panel) 88%, transparent)" }}
              >
                <p className="text-[12px] font-semibold">{searching ? "No person matches that" : "No public profiles yet"}</p>
              </div>
            </div>
          ) : (
            <div className="row">
              {people.map((person) => (
                <Link key={person.id} href={`/u/${person.username}`} className="person-card">
                  <span className="person-face">
                    {person.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={person.avatarUrl} alt="" />
                    ) : (
                      <span>{initials(person.name)}</span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-semibold">{person.name || `@${person.username}`}</span>
                    <span className="mono block truncate text-[10px]" style={{ color: "var(--muted)" }}>
                      @{person.username}
                    </span>
                    <span className="mono mt-0.5 block text-[9.5px]" style={{ color: "var(--muted-2)" }}>
                      {person.proofs} {person.proofs === 1 ? "proof" : "proofs"}
                      {person.verified > 0 ? ` · ${person.verified} verified` : ""}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6">
          <div className="row-head">
            <h2>Discover</h2>
            <span className="count">{proofs.length}</span>
          </div>
          {proofs.length === 0 ? (
            <div className="px-4">
              <div
                className="rounded-2xl border border-dashed px-4 py-4 text-center"
                style={{ borderColor: "#dfc5a6", background: "color-mix(in srgb, var(--panel) 88%, transparent)" }}
              >
                <p className="text-[12px] font-semibold">
                  {searching ? "No proof matches that" : "Nothing public yet"}
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                  {searching
                    ? "Try another word, or clear the search."
                    : "Proofs land here when someone makes one public. Nothing is missing."}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 px-4 md:grid-cols-4 lg:grid-cols-5">
              {proofs.map((proof) => (
                <Link key={proof.id} href={`/p/${proof.id}`} className="discover-card">
                  <DiscoverThumb proof={proof} />
                  <span className="discover-body">
                    <span className="discover-title">{proof.title}</span>
                    <span className="mono discover-meta">
                      @{proof.ownerUsername || proof.ownerName} · {formatDateLabel(proof.date)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
