"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Folder as FolderIcon, Layers, Loader2, Search, User, X } from "lucide-react";
import { buildFeed, FeedCard } from "@/components/FeedCard";
import { initials } from "@/lib/format";
import * as store from "@/lib/store";
import { useSession } from "@/lib/useArchiv";
import type { ExploreProof, PublicPerson, SearchHit } from "@/lib/types";

type Tab = "proofs" | "people" | "folders" | "sections";
type Span = "any" | "day" | "week";

const TABS: { id: Tab; label: string }[] = [
  { id: "proofs", label: "Proofs" },
  { id: "people", label: "People" },
  { id: "folders", label: "Folders" },
  { id: "sections", label: "Sections" },
];

const SPANS: { id: Span; label: string }[] = [
  { id: "any", label: "Any time" },
  { id: "day", label: "Past 24 hours" },
  { id: "week", label: "Past week" },
];

function within(date: string, span: Span): boolean {
  if (span === "any") return true;
  const t = new Date(`${(date || "").slice(0, 10)}T12:00:00`).getTime();
  if (Number.isNaN(t)) return false;
  const days = span === "day" ? 1 : 7;
  return Date.now() - t <= days * 24 * 60 * 60 * 1000;
}

function PersonRow({ person }: { person: PublicPerson }) {
  return (
    <Link href={`/u/${person.username}`} className="search-person">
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
  );
}

export default function SearchPage() {
  const router = useRouter();
  const session = useSession();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [settled, setSettled] = useState("");
  const [mode, setMode] = useState<"suggest" | "results">("suggest");
  const [tab, setTab] = useState<Tab>("proofs");
  const [span, setSpan] = useState<Span>("any");

  const [people, setPeople] = useState<PublicPerson[]>([]);
  const [proofs, setProofs] = useState<ExploreProof[]>([]);
  const [folders, setFolders] = useState<SearchHit[]>([]);
  const [sections, setSections] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Focus on arrival, which is also what raises the keyboard on a phone.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Debounced: one request per pause, never one per keystroke.
  useEffect(() => {
    const handle = setTimeout(() => setSettled(query.trim()), 260);
    return () => clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    let alive = true;
    if (!settled) {
      setPeople([]);
      setProofs([]);
      setFolders([]);
      setSections([]);
      setLoading(false);
      return () => {
        alive = false;
      };
    }
    setLoading(true);
    Promise.all([
      store.explore(settled),
      tab === "folders" || mode === "results"
        ? store.searchFolders(settled, session.userId)
        : Promise.resolve([]),
      tab === "sections" || mode === "results"
        ? store.searchSections(settled, session.userId)
        : Promise.resolve([]),
    ])
      .then(([found, folderHits, sectionHits]) => {
        if (!alive) return;
        setPeople(found.people);
        setProofs(found.proofs);
        setFolders(folderHits);
        setSections(sectionHits);
        setError("");
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : "Search is not answering just now.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [settled, tab, mode, session.userId]);

  const feed = useMemo(() => buildFeed(proofs.filter((p) => within(p.date, span))), [proofs, span]);
  const faces = useMemo(() => {
    const map = new Map<string, string | null>();
    people.forEach((p) => map.set(p.username, p.avatarUrl));
    return map;
  }, [people]);

  const submit = useCallback(() => {
    if (!query.trim()) return;
    setSettled(query.trim());
    setMode("results");
  }, [query]);

  const clear = useCallback(() => {
    setQuery("");
    setSettled("");
    setMode("suggest");
    inputRef.current?.focus();
  }, []);

  const typed = query.trim().length > 0;
  const nothing = !loading && !error && typed && !people.length && !proofs.length && !folders.length && !sections.length;

  const suggestions = (
    <>
      {people.length > 0 && (
        <section className="mt-3">
          <p className="search-label">People</p>
          <div className="flex flex-col gap-1.5">
            {people.slice(0, 3).map((person) => (
              <PersonRow key={person.id} person={person} />
            ))}
          </div>
        </section>
      )}
      {proofs.length > 0 && (
        <section className="mt-4">
          <p className="search-label">Proofs</p>
          <div className="feed">
            {buildFeed(proofs)
              .slice(0, 3)
              .map((item) => (
                <FeedCard key={item.proof.id} item={item} avatar={faces.get(item.proof.ownerUsername)} />
              ))}
          </div>
        </section>
      )}
      {typed && (
        <button type="button" className="show-all" onClick={submit}>
          Show all results{proofs.length + people.length > 0 ? ` (${proofs.length + people.length})` : ""}
        </button>
      )}
    </>
  );

  return (
    <div className="search-page">
      <header className="search-head">
        <button type="button" className="topbar-icon" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft size={16} />
        </button>
        <div className="search-field">
          <Search size={14} style={{ color: "var(--muted-2)" }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (mode === "results") setMode("suggest");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
            placeholder="Search people and proofs"
            aria-label="Search people and proofs"
            enterKeyHint="search"
          />
          {loading ? (
            <Loader2 size={13} className="animate-spin" style={{ color: "var(--muted-2)" }} />
          ) : (
            typed && (
              <button type="button" onClick={clear} aria-label="Clear search" className="search-x">
                <X size={14} />
              </button>
            )
          )}
        </div>
      </header>

      {mode === "results" && (
        <div className="search-filters">
          <div className="chip-row">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`chip ${tab === t.id ? "on" : ""}`}
                onClick={() => setTab(t.id)}
                aria-pressed={tab === t.id}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="chip-row">
            {SPANS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`chip ghost ${span === s.id ? "on" : ""}`}
                onClick={() => setSpan(s.id)}
                aria-pressed={span === s.id}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="search-body">
        {error && <p className="search-note">{error}</p>}

        {!typed && (
          <div className="search-empty">
            <p className="text-[13px] font-semibold">Search Archivv</p>
            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
              Type a name, a skill or a word from a proof. Public proofs and the people who posted them come up as you
              type.
            </p>
          </div>
        )}

        {typed && nothing && (
          <div className="search-empty">
            <p className="text-[13px] font-semibold">Nothing matches “{query.trim()}”</p>
            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
              Try a shorter word, a person's name, or a skill. Only public proofs are searchable.
            </p>
          </div>
        )}

        {typed && mode === "suggest" && !nothing && suggestions}

        {typed && mode === "results" && (
          <>
            {tab === "proofs" &&
              (feed.length ? (
                <div className="feed">
                  {feed.map((item) => (
                    <FeedCard key={item.proof.id} item={item} avatar={faces.get(item.proof.ownerUsername)} />
                  ))}
                </div>
              ) : (
                <div className="search-empty">
                  <p className="text-[13px] font-semibold">No proofs in that window</p>
                  <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
                    Nothing public matches “{settled}” for this time range. Try “Any time”.
                  </p>
                </div>
              ))}

            {tab === "people" &&
              (people.length ? (
                <div className="flex flex-col gap-1.5">
                  {people.map((person) => (
                    <PersonRow key={person.id} person={person} />
                  ))}
                </div>
              ) : (
                <div className="search-empty">
                  <p className="text-[13px] font-semibold">No people match “{settled}”</p>
                  <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
                    Check the spelling, or search for a skill instead.
                  </p>
                </div>
              ))}

            {(tab === "folders" || tab === "sections") &&
              (() => {
                const hits = tab === "folders" ? folders : sections;
                const noun = tab === "folders" ? "folder" : "section";
                const Icon = tab === "folders" ? FolderIcon : Layers;
                if (!hits.length) {
                  return (
                    <div className="search-empty">
                      <p className="text-[13px] font-semibold">No {noun}s to show</p>
                      <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
                        {noun === "folder" ? "Folders" : "Sections"} stay private until their owner shares them, so they
                        do not turn up in search yet.
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="flex flex-col gap-1.5">
                    {hits.map((hit) => (
                      <span key={hit.id} className="search-person">
                        <span className="feed-face">
                          <Icon size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold">{hit.name}</span>
                          <span className="mono block truncate text-[10px]" style={{ color: "var(--muted)" }}>
                            {hit.username ? `@${hit.username}` : "private owner"}
                          </span>
                        </span>
                      </span>
                    ))}
                  </div>
                );
              })()}
          </>
        )}

      </div>
    </div>
  );
}
