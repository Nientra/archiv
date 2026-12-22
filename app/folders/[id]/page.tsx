"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Loader2, Plus, Search } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ProofCard } from "@/components/ProofCard";
import { monthHeading } from "@/lib/format";
import { useBundle, useSession } from "@/lib/useArchiv";

type Sort = "newest" | "oldest" | "title";

export default function FolderPage() {
  const params = useParams<{ id: string }>();
  const folderId = params.id ?? "";
  const session = useSession();
  const { bundle, loading } = useBundle(null, session.userId, session.ready && Boolean(session.userId));
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const folder = bundle?.folders.find((f) => f.id === folderId) ?? null;
  const isOwner = Boolean(bundle && session.userId && bundle.profile.id === session.userId);

  const proofs = useMemo(() => {
    if (!bundle) return [];
    const list = bundle.proofs.filter((p) => p.folderId === folderId);
    const q = query.trim().toLowerCase();
    const filtered = q ? list.filter((p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) : list;
    const sorted = [...filtered];
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "oldest") sorted.sort((a, b) => (a.date < b.date ? -1 : 1));
    else sorted.sort((a, b) => (a.date < b.date ? 1 : -1));
    return sorted;
  }, [bundle, folderId, query, sort]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof proofs>();
    for (const proof of proofs) {
      const key = proof.date.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(proof);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [proofs]);

  if (loading && !bundle) {
    return (
      <>
        <TopBar back="/skills" title="Folder" right={<ThemeToggle />} />
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
        </div>
      </>
    );
  }

  if (!folder) {
    return (
      <>
        <TopBar back="/skills" title="Folder" right={<ThemeToggle />} />
        <div className="mx-4 mt-10 text-center">
          <p className="serif text-2xl font-semibold">Folder not found</p>
          <Link href="/skills" className="btn mt-4">
            All skills
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar back="/skills" title="Skills" right={<ThemeToggle />} />
      <div className="px-4 pt-4">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ background: `linear-gradient(135deg, ${folder.color}, ${folder.color}cc)`, color: "#fffdf8" }}
          >
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
              <path d="M1.8 4.6a1 1 0 0 1 1-1h3l1.2 1.4h6.2a1 1 0 0 1 1 1v6.4a1 1 0 0 1-1 1H2.8a1 1 0 0 1-1-1V4.6Z" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </span>
          <div className="min-w-0">
            <h1 className="serif truncate text-[24px] font-semibold leading-tight">{folder.name}</h1>
            <p className="mono text-[10px]" style={{ color: "var(--muted)" }}>
              {proofs.length} {proofs.length === 1 ? "proof" : "proofs"}
            </p>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-full border px-3 py-2" style={{ borderColor: "var(--line)", background: "var(--panel)" }}>
            <Search size={13} style={{ color: "var(--muted-2)" }} />
            <input
              className="w-full bg-transparent text-[12px] outline-none"
              placeholder="Search proofs…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-full border px-2 text-[11px] font-medium"
            style={{ borderColor: "var(--line)", background: "var(--panel)", color: "var(--text)" }}
            aria-label="Sort proofs"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="title">A–Z</option>
          </select>
        </div>

        {proofs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed p-5 text-center" style={{ borderColor: "#dfc5a6" }}>
            <p className="serif text-lg font-semibold">Nothing in here yet</p>
            <p className="mt-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
              {isOwner ? "Add today's proof and pick this folder." : "This folder is empty."}
            </p>
            {isOwner && (
              <Link href="/add" className="btn fill mt-4">
                <Plus size={14} /> Add a proof
              </Link>
            )}
          </div>
        ) : (
          groups.map(([key, list]) => (
            <section key={key} className="mt-5">
              <div className="flex items-baseline gap-3">
                <h2 className="serif text-[19px] font-semibold">{monthHeading(list[0].date)}</h2>
                <span className="h-px flex-1" style={{ background: "var(--line)" }} />
                <span className="mono text-[9.5px]" style={{ color: "var(--muted-2)" }}>
                  {list.length} shown
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {list.map((proof) => (
                  <ProofCard key={proof.id} proof={proof} onOpen={(p) => (window.location.href = `/p/${p.id}`)} fluid />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </>
  );
}
