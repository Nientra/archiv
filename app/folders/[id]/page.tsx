"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpDown, Folder as FolderIcon, Search } from "lucide-react";
import type { Folder, Proof } from "@/lib/types";
import { getFolders, getProofs } from "@/lib/store";
import ProofCard from "@/components/ProofCard";
import ProofDetailModal from "@/components/ProofDetailModal";

type Sort = "newest" | "oldest" | "title";

function monthHeading(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export default function FolderDetailPage() {
  const params = useParams<{ id: string }>();
  const folderId = params.id;
  const [folder, setFolder] = useState<Folder | null>(null);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [selected, setSelected] = useState<Proof | null>(null);

  useEffect(() => {
    (async () => {
      const folders = await getFolders();
      const found = folders.find((f) => f.id === folderId);
      if (!found) {
        setNotFound(true);
        return;
      }
      setFolder(found);
      setProofs(await getProofs(folderId));
    })();
  }, [folderId]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? proofs.filter(
          (p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
        )
      : [...proofs];
    if (sort === "oldest") filtered.sort((a, b) => (a.date < b.date ? -1 : 1));
    else if (sort === "title") filtered.sort((a, b) => a.title.localeCompare(b.title));
    else filtered.sort((a, b) => (a.date < b.date ? 1 : -1));
    return filtered;
  }, [proofs, query, sort]);

  const groups = useMemo(() => {
    const map = new Map<string, Proof[]>();
    for (const proof of visible) {
      const key = proof.date.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(proof);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [visible]);

  if (notFound) {
    return (
      <div className="pt-10 text-center">
        <p className="font-display text-2xl font-bold">Folder not found</p>
        <p className="mt-2 text-sm text-[var(--muted)]">That skill folder doesn&rsquo;t exist (yet).</p>
        <Link href="/" className="mt-4 inline-flex items-center gap-1.5 rounded-full sunset-gradient px-4 py-2.5 text-sm font-semibold text-white">
          <ArrowLeft size={16} /> Back to profile
        </Link>
      </div>
    );
  }

  if (!folder) {
    return <p className="py-16 text-center text-[var(--muted)]">Loading folder…</p>;
  }

  return (
    <div className="space-y-6 pt-5">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]">
        <ArrowLeft size={16} /> All skills
      </Link>

      <header className="rise-in">
        <h1 className="flex flex-wrap items-center gap-3 font-display text-3xl font-bold sm:text-4xl">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-warm-sm"
            style={{ background: `linear-gradient(135deg, ${folder.color}, ${folder.color}cc)` }}
          >
            <FolderIcon size={22} />
          </span>
          <span className="min-w-0 break-words">{folder.name}</span>
          <span className="whitespace-nowrap text-xl font-normal text-[var(--muted)]">— {proofs.length} {proofs.length === 1 ? "proof" : "proofs"}</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Proofs, write-ups and captures from your {folder.name.toLowerCase()} practice.</p>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search proofs…"
            className="w-full rounded-full border border-[var(--border)] bg-[var(--panel)] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[var(--accent)]"
          />
        </label>
        <label className="relative inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)] px-4 py-2.5 text-sm font-medium">
          <ArrowUpDown size={15} className="text-[var(--muted)]" />
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="bg-transparent outline-none">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="card-warm rounded-3xl p-8 text-center text-sm text-[var(--muted)]">
          {query ? `No proofs match “${query}”.` : "No proofs in this folder yet — add today’s proof to start it."}
        </p>
      ) : (
        groups.map(([monthKey, monthProofs]) => (
          <section key={monthKey} className="rise-in">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-2xl font-bold">{monthHeading(monthProofs[0].date)}</h2>
              <span className="h-px flex-1 bg-[var(--border)]" />
              <span className="rounded-full bg-peach-100 px-2.5 py-0.5 text-xs font-semibold text-sunset-600 dark:bg-[var(--accent-soft)] dark:text-peach-200">
                {monthProofs.length} shown
              </span>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {monthProofs.map((proof) => (
                <ProofCard key={proof.id} proof={proof} folderName={folder.name} onOpen={setSelected} pinned={proof.pinned} />
              ))}
            </div>
          </section>
        ))
      )}

      <ProofDetailModal proof={selected} folderName={folder.name} onClose={() => setSelected(null)} />
    </div>
  );
}
