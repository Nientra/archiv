"use client";

import { useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ProofCard } from "@/components/ProofCard";
import { FolderCard } from "@/components/Cards";
import { AddChip } from "@/components/Badge";
import { FolderSheet, ErrorLine } from "@/components/Sheets";
import { compressPhoto } from "@/lib/image";
import { monthHeading, todayIso } from "@/lib/format";
import * as store from "@/lib/store";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { Folder } from "@/lib/types";

type Sort = "newest" | "oldest" | "title";

export default function FolderPage() {
  const params = useParams<{ id: string }>();
  const folderId = params.id ?? "";
  const session = useSession();
  const { bundle, loading, refresh } = useBundle(
    null,
    session.userId,
    session.ready && Boolean(session.userId),
  );
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [sheet, setSheet] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const uploadInput = useRef<HTMLInputElement | null>(null);

  const folder = bundle?.folders.find((f) => f.id === folderId) ?? null;
  const isOwner = Boolean(bundle && session.userId && bundle.profile.id === session.userId);

  // Breadcrumb: walk up the parent chain, so a nested folder always shows where
  // it sits rather than pretending to be top level.
  const trail = useMemo(() => {
    if (!bundle || !folder) return [] as Folder[];
    const chain: Folder[] = [];
    let current: Folder | undefined = folder;
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      chain.unshift(current);
      current = current.parentId
        ? bundle.folders.find((f) => f.id === current?.parentId)
        : undefined;
    }
    return chain;
  }, [bundle, folder]);

  const children = useMemo(
    () => (bundle ? bundle.folders.filter((f) => f.parentId === folderId) : []),
    [bundle, folderId],
  );

  const proofs = useMemo(() => {
    if (!bundle) return [];
    const list = bundle.proofs.filter((p) => p.folderId === folderId);
    const q = query.trim().toLowerCase();
    const filtered = q
      ? list.filter(
          (p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
        )
      : list;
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

  // A post straight into this folder, no card in between.
  async function post(file: File) {
    if (!bundle || !folder) return;
    setUploading(true);
    setError("");
    try {
      const photo = await compressPhoto(file);
      const photoUrl = await store.uploadPhoto(bundle.profile.id, photo);
      const title =
        file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 60) || "Untitled proof";
      await store.addProof(bundle.profile.id, {
        folderId: folder.id,
        sectionId: folder.sectionId,
        title,
        description: "",
        photoUrl,
        links: [],
        date: todayIso(),
        pinned: false,
        visibility: "private",
        verification: { status: "self" },
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo could not be saved.");
    } finally {
      setUploading(false);
    }
  }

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
      <TopBar back={trail.length > 1 ? `/folders/${trail[trail.length - 2].id}` : "/skills"} title="Folder" right={<ThemeToggle />} />
      <div className="px-4 pt-4">
        <nav className="mono flex flex-wrap items-center gap-1 text-[10px]" style={{ color: "var(--muted)" }} aria-label="Breadcrumb">
          <Link href="/" style={{ color: "var(--muted)" }}>
            Profile
          </Link>
          {trail.map((step, index) => (
            <span key={step.id} className="flex items-center gap-1">
              <ChevronRight size={10} />
              {index === trail.length - 1 ? (
                <span style={{ color: "var(--text)" }}>{step.name}</span>
              ) : (
                <Link href={`/folders/${step.id}`} style={{ color: "var(--muted)" }}>
                  {step.name}
                </Link>
              )}
            </span>
          ))}
        </nav>

        <div className="mt-2 flex items-center gap-3">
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
              {children.length > 0 ? ` · ${children.length} ${children.length === 1 ? "folder" : "folders"}` : ""}
            </p>
          </div>
          {isOwner && (
            <button
              type="button"
              aria-label={`Delete ${folder.name}`}
              onClick={() => setConfirmDelete(true)}
              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
              style={{ borderColor: "var(--line-2)", color: "var(--muted)" }}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>

        {confirmDelete && (
          <div className="mt-3 rounded-xl border p-3" style={{ borderColor: "#f0d3d3", background: "#fdf3f3" }}>
            <p className="text-[12px] leading-relaxed" style={{ color: "#a32d2d" }}>
              Delete {folder.name}? Its proofs are kept and become unfiled. Folders inside it are deleted too.
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn flex-1" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                Cancel
              </button>
              <button
                type="button"
                className="btn flex-1"
                style={{ color: "#a32d2d", borderColor: "#f0d3d3" }}
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  setError("");
                  try {
                    await store.deleteFolder(folder.id);
                    window.location.href = folder.parentId ? `/folders/${folder.parentId}` : "/";
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not delete the folder.");
                    setDeleting(false);
                  }
                }}
              >
                {deleting ? <Loader2 size={14} className="animate-spin" /> : null}
                Delete folder
              </button>
            </div>
          </div>
        )}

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

        {/* folders inside this folder, plus the owner's chips */}
        <section className="mt-4">
          <div className="row">
            {children.map((child) => (
              <FolderCard
                key={child.id}
                folder={child}
                proofs={bundle?.proofs.filter((p) => p.folderId === child.id).length ?? 0}
                verified={
                  bundle?.proofs.filter(
                    (p) => p.folderId === child.id && p.verification.status === "verified",
                  ).length ?? 0
                }
                href={`/folders/${child.id}`}
              />
            ))}
            {isOwner && <AddChip label="Folder" height={136} onClick={() => setSheet(true)} />}
            {isOwner && (
              <AddChip
                label={uploading ? "Posting…" : "Post"}
                height={136}
                onClick={() => uploadInput.current?.click()}
              />
            )}
            {isOwner && (
              <input
                type="file"
                accept="image/*"
                className="hidden"
                aria-label={`Upload a photo to ${folder.name}`}
                ref={uploadInput}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void post(file);
                }}
              />
            )}
          </div>
          <ErrorLine message={error} />
        </section>

        {groups.length === 0 ? (
          <p className="mt-5 text-[11.5px]" style={{ color: "var(--muted)" }}>
            {isOwner ? "Post a photo, or add a folder inside this one." : "Nothing in here yet."}
          </p>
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
                  <ProofCard
                    key={proof.id}
                    proof={proof}
                    counts={bundle?.reactions[proof.id]}
                    author={bundle ? { name: bundle.profile.name, username: bundle.profile.username } : undefined}
                    onOpen={(p) => (window.location.href = `/p/${p.id}`)}
                    fluid
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      {sheet && (
        <FolderSheet
          onClose={() => setSheet(false)}
          onSave={async (name, color) => {
            if (!bundle) return;
            await store.addFolder(bundle.profile.id, name, color, folder.sectionId, folder.id);
            await refresh();
            setSheet(false);
          }}
        />
      )}
    </>
  );
}
