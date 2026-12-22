"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Check,
  ChevronDown,
  Code2,
  Github,
  ImagePlus,
  Loader2,
  Lock,
  Globe,
  X,
} from "lucide-react";
import { compressPhoto } from "@/lib/image";
import { todayIso } from "@/lib/format";
import * as store from "@/lib/store";
import { verifyCertificate, verifyGithub, verifyLeetcode } from "@/lib/verify";
import type { Folder, Section, Verification } from "@/lib/types";
import { VerificationBadge } from "./Badge";
import { ErrorLine, FolderSheet } from "./Sheets";

type SourceKey = "github" | "leetcode" | "certificate";

export function AddProofForm({
  userId,
  folders,
  sections,
  onFoldersChanged,
}: {
  userId: string;
  folders: Folder[];
  sections: Section[];
  onFoldersChanged: () => Promise<void>;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [date, setDate] = useState(todayIso());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sectionId, setSectionId] = useState<string | null>(sections[0]?.id ?? null);
  const [newSection, setNewSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState("");
  const [sectionBusy, setSectionBusy] = useState(false);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [verification, setVerification] = useState<Verification>({ status: "self" });
  const [linkUrl, setLinkUrl] = useState("");

  const [repo, setRepo] = useState("");
  const [leetcode, setLeetcode] = useState("");
  const [certUrl, setCertUrl] = useState("");

  const [fetching, setFetching] = useState<SourceKey | null>(null);
  const [fetched, setFetched] = useState<Verification | null>(null);
  const [photos, setPhotos] = useState<{ blob: Blob; dataUrl: string }[]>([]);
  const photo = photos[0] ?? null;
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [folderSheet, setFolderSheet] = useState(false);
  // Verification lives behind one collapsed disclosure — the main form is
  // photo + caption + folder + visibility, like Instagram or LinkedIn.
  const [verifyOpen, setVerifyOpen] = useState(false);

  // The hierarchy is section -> folder -> proof, and both levels are chosen
  // here. Sections and folders arrive asynchronously, so default the section to
  // the first one and the folder to the first folder inside that section.
  const sectionFolders = folders.filter((f) => f.sectionId === sectionId);
  const activeSection = sections.find((s) => s.id === sectionId) ?? null;

  useEffect(() => {
    if (sections.length === 0) return;
    if (!sectionId || !sections.some((s) => s.id === sectionId)) setSectionId(sections[0].id);
  }, [sections, sectionId]);

  // Entry points on the profile link here with the section already chosen
  // (/add?section=<id>), so the plus on a section header opens this same form.
  useEffect(() => {
    if (typeof window === "undefined" || sections.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("section");
    if (wanted && sections.some((s) => s.id === wanted)) {
      setSectionId(wanted);
      const wantedFolder = params.get("folder");
      if (wantedFolder && folders.some((f) => f.id === wantedFolder)) setFolderId(wantedFolder);
    }
  }, [sections.length]);

  useEffect(() => {
    if (sectionFolders.length === 0) {
      if (folderId) setFolderId(null);
      return;
    }
    if (!folderId || !sectionFolders.some((f) => f.id === folderId)) setFolderId(sectionFolders[0].id);
  }, [folders, sectionId]);

  async function fetchGithub() {
    setFetching("github");
    setError("");
    try {
      const fact = await verifyGithub(repo);
      setFetched({
        status: "verified",
        provider: "github",
        label: fact.label,
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not fetch that repository.");
    } finally {
      setFetching(null);
    }
  }

  async function fetchLeetcode() {
    setFetching("leetcode");
    setError("");
    try {
      const fact = await verifyLeetcode(leetcode);
      setFetched({
        status: "verified",
        provider: "leetcode",
        label: fact.label,
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not fetch that LeetCode profile.");
    } finally {
      setFetching(null);
    }
  }

  async function fetchCertificate() {
    setFetching("certificate");
    setError("");
    try {
      const fact = await verifyCertificate(certUrl);
      setFetched({
        status: "verified",
        provider: "certificate",
        label: fact.label,
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not fetch that certificate link.");
    } finally {
      setFetching(null);
    }
  }

  async function pickPhotos(files: FileList | null) {
    const list = Array.from(files ?? []);
    if (list.length === 0) return;
    setPhotoBusy(true);
    setError("");
    try {
      const next: { blob: Blob; dataUrl: string }[] = [];
      for (const file of list) {
        const compressed = await compressPhoto(file);
        next.push({ blob: compressed.blob, dataUrl: compressed.dataUrl });
      }
      setPhotos(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo could not be prepared.");
      setPhotos([]);
    } finally {
      setPhotoBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Give the proof a title — one line about what you did.");
      return;
    }
    // A proof always lives in a folder: section alone is not a place for it.
    if (!folderId) {
      setError(
        activeSection
          ? `A proof lives in a folder — make the first one in ${activeSection.title} above.`
          : "A proof lives in a folder — choose a section and make a folder first.",
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      const uploaded: string[] = [];
      for (const item of photos) {
        // A failed upload is a failed save: never a proof that quietly lost its photo.
        uploaded.push(await store.uploadPhoto(userId, item));
      }
      const photoUrl: string | null = uploaded[0] ?? null;
      const proof = await store.addProof(userId, {
        folderId,
        sectionId: sectionId ?? undefined,
        title: title.trim(),
        description: description.trim(),
        photoUrl,
        photos: uploaded,
        links: linkUrl.trim() ? [{ label: "Proof link", url: linkUrl.trim() }] : [],
        date,
        pinned: false,
        visibility,
        verification,
      });
      router.push(`/p/${proof.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the proof.");
      setSaving(false);
    }
  }

  const activeFolder = folders.find((f) => f.id === folderId) ?? null;

  async function createSection() {
    const title = newSectionName.trim();
    if (!title) return;
    setSectionBusy(true);
    setError("");
    try {
      const created = await store.addSection(userId, title, "private");
      await onFoldersChanged();
      setSectionId(created.id);
      setNewSection(false);
      setNewSectionName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the section.");
    } finally {
      setSectionBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 px-4 pt-3">
      {/* photo first — like Instagram: photo + caption, done */}
      <section>
        <div
          className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed p-3"
          style={{ borderColor: "#dfc5a6" }}
          onClick={() => fileRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter") fileRef.current?.click();
          }}
        >
          {photo ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.dataUrl} alt="Proof photo preview" className="h-16 w-16 rounded-xl object-cover" />
              <span className="flex-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
                {photos.length > 1 ? `${photos.length} photos ready` : "Photo ready"} · compressed before upload
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhotos([]);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="rounded-full p-1.5"
                style={{ color: "var(--muted)" }}
                aria-label="Remove photo"
              >
                <X size={15} />
              </button>
            </>
          ) : (
            <>
              <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "var(--peach)", color: "var(--accent)" }}>
                {photoBusy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={17} />}
              </span>
              <span className="flex-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
                Add photos — resized to 1600px before they are saved
              </span>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => void pickPhotos(e.target.files)}
          />
        </div>
      </section>

      {/* title + what you learned */}
      <section>
        <input
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What did you learn or ship? One line."
          maxLength={120}
          required
        />
        <textarea
          className="field mt-2"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="A little more: what clicked, what is next (optional)"
          maxLength={500}
        />
      </section>

      {/* section */}
      <section>
        <p className="label mb-2">Section</p>
        <div className="flex flex-wrap gap-2">
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSectionId(s.id)}
              aria-pressed={sectionId === s.id}
              className={`chip ${sectionId === s.id ? "" : "neutral"}`}
              style={sectionId === s.id ? { background: "linear-gradient(100deg,#f6a97a,#e07a3f)", color: "#fffdf8" } : undefined}
            >
              {s.title}
            </button>
          ))}
          <button type="button" className="chip add" onClick={() => setNewSection(true)}>
            + New section
          </button>
        </div>
        {newSection && (
          <div className="mt-2 flex items-center gap-2">
            <input
              className="field"
              value={newSectionName}
              onChange={(e) => setNewSectionName(e.target.value)}
              placeholder="Section name, e.g. Placements"
              maxLength={40}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void createSection();
                }
              }}
            />
            <button
              type="button"
              className="btn small"
              onClick={() => void createSection()}
              disabled={sectionBusy || !newSectionName.trim()}
            >
              {sectionBusy ? <Loader2 size={13} className="animate-spin" /> : "Add"}
            </button>
            <button
              type="button"
              className="rounded-full p-1.5"
              style={{ color: "var(--muted)" }}
              aria-label="Cancel new section"
              onClick={() => {
                setNewSection(false);
                setNewSectionName("");
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}
        {sections.length === 0 && (
          <p className="mt-2 text-[11px]" style={{ color: "var(--muted)" }}>
            No sections yet. Create the first one here and it is selected for this proof.
          </p>
        )}
      </section>

      {/* folder */}
      <section>
        <p className="label mb-2">Folder</p>
        <div className="flex flex-wrap gap-2">
          {sectionFolders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFolderId(f.id)}
              aria-pressed={folderId === f.id}
              className={`chip ${folderId === f.id ? "" : "neutral"}`}
              style={folderId === f.id ? { background: "linear-gradient(100deg,#f6a97a,#e07a3f)", color: "#fffdf8" } : undefined}
            >
              {f.name}
            </button>
          ))}
          <button type="button" className="chip add" onClick={() => setFolderSheet(true)}>
            + New folder
          </button>
        </div>
        {sectionFolders.length === 0 && (
          <p className="mt-2 text-[11px]" style={{ color: "var(--muted)" }}>
            {activeSection
              ? `No folders in ${activeSection.title} yet. Make the first one here and it lands in this form.`
              : "A proof needs a folder. Create one here and it lands in this form."}
          </p>
        )}
      </section>

      {/* visibility */}
      <section>
        <p className="label mb-2">Who can see it</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVisibility("private")}
            className={`flex flex-1 items-center gap-2 rounded-xl border p-2.5 text-left ${visibility === "private" ? "" : ""}`}
            style={{ borderColor: visibility === "private" ? "var(--accent)" : "var(--line)", background: "var(--panel)" }}
          >
            <Lock size={14} style={{ color: visibility === "private" ? "var(--accent)" : "var(--muted)" }} />
            <span>
              <span className="block text-[11.5px] font-semibold">Private</span>
              <span className="block text-[10px]" style={{ color: "var(--muted)" }}>Only you</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setVisibility("public")}
            className="flex flex-1 items-center gap-2 rounded-xl border p-2.5 text-left"
            style={{ borderColor: visibility === "public" ? "var(--accent)" : "var(--line)", background: "var(--panel)" }}
          >
            <Globe size={14} style={{ color: visibility === "public" ? "var(--accent)" : "var(--muted)" }} />
            <span>
              <span className="block text-[11.5px] font-semibold">Public</span>
              <span className="block text-[10px]" style={{ color: "var(--muted)" }}>On your profile</span>
            </span>
          </button>
        </div>
      </section>

      {/* verify — collapsed by default; everything about sources lives here */}
      <section className="rounded-2xl border" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
        <button
          type="button"
          onClick={() => setVerifyOpen((v) => !v)}
          aria-expanded={verifyOpen}
          className="flex w-full items-center justify-between px-3.5 py-3 text-left"
        >
          <span className="flex items-center gap-2 text-[12px] font-semibold">
            Verify (optional)
            {verification.status === "verified" && (
              <span className="flex items-center gap-1 text-[11px]" style={{ color: "var(--sage-ink)" }}>
                <Check size={12} /> Verified
              </span>
            )}
          </span>
          <ChevronDown
            size={15}
            style={{ color: "var(--muted)", transform: verifyOpen ? "rotate(180deg)" : undefined }}
          />
        </button>
        {verifyOpen && (
          <div className="space-y-3 border-t px-3.5 py-3" style={{ borderColor: "var(--line)" }}>
            <div>
              <div className="flex items-center gap-2">
                <Github size={15} style={{ color: "var(--muted)" }} />
                <span className="text-[12px] font-semibold">GitHub repository</span>
                {verification.provider === "github" && <Check size={13} style={{ color: "var(--sage-ink)" }} />}
              </div>
              <div className="mt-2 flex gap-2">
                <input className="field flex-1" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/repo or the repo URL" />
                <button type="button" className="btn small" onClick={fetchGithub} disabled={fetching !== null || !repo.trim()}>
                  {fetching === "github" ? <Loader2 size={13} className="animate-spin" /> : "Fetch"}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <Code2 size={15} style={{ color: "var(--muted)" }} />
                <span className="text-[12px] font-semibold">LeetCode profile</span>
                {verification.provider === "leetcode" && <Check size={13} style={{ color: "var(--sage-ink)" }} />}
              </div>
              <div className="mt-2 flex gap-2">
                <input className="field flex-1" value={leetcode} onChange={(e) => setLeetcode(e.target.value)} placeholder="your LeetCode username" />
                <button type="button" className="btn small" onClick={fetchLeetcode} disabled={fetching !== null || !leetcode.trim()}>
                  {fetching === "leetcode" ? <Loader2 size={13} className="animate-spin" /> : "Fetch"}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <Award size={15} style={{ color: "var(--muted)" }} />
                <span className="text-[12px] font-semibold">Certificate link</span>
                {verification.provider === "certificate" && <Check size={13} style={{ color: "var(--sage-ink)" }} />}
              </div>
              <div className="mt-2 flex gap-2">
                <input className="field flex-1" value={certUrl} onChange={(e) => setCertUrl(e.target.value)} placeholder="https://… certificate or credential page" inputMode="url" />
                <button type="button" className="btn small" onClick={fetchCertificate} disabled={fetching !== null || !certUrl.trim()}>
                  {fetching === "certificate" ? <Loader2 size={13} className="animate-spin" /> : "Fetch"}
                </button>
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed" style={{ color: "var(--muted-2)" }}>
                A certificate link is checked that the page loads — it proves the link is live, not who issued it or
                who earned it. Nothing here is shown as verified unless it was fetched.
              </p>
            </div>

            {fetched && (
              <div className="rounded-2xl border p-3" style={{ borderColor: "var(--sage-line)", background: "#fbfdf8" }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold" style={{ color: "var(--sage-ink)" }}>
                    Fetched — not typed
                  </span>
                  <VerificationBadge verification={fetched} compact />
                </div>
                <p className="mono mt-2 break-words text-[10.5px]" style={{ color: "#40532f" }}>
                  {fetched.fact}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <a href={fetched.sourceUrl} target="_blank" rel="noreferrer" className="mono truncate text-[10px]" style={{ color: "var(--sage-ink)" }}>
                    {fetched.sourceUrl}
                  </a>
                  <div className="flex gap-1.5">
                    <button type="button" className="btn small" onClick={() => { setFetched(null); setVerification({ status: "self" }); }}>
                      <X size={12} />
                    </button>
                    <button type="button" className="btn small fill" onClick={() => setVerification(fetched)}>
                      Use this proof
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div>
              <p className="label mb-2">Proof link (optional)</p>
              <input className="field" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…" inputMode="url" />
            </div>

            <div>
              <p className="text-[11px] font-semibold">This proof will show</p>
              <div className="mt-2 flex items-center gap-2">
                <VerificationBadge verification={verification} />
                {verification.fact && (
                  <span className="mono truncate text-[10px]" style={{ color: "var(--muted-2)" }}>
                    {verification.fact}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      <ErrorLine message={error} />

      <button type="submit" className="btn fill w-full" disabled={saving}>
        {saving ? <Loader2 size={16} className="animate-spin" /> : null}
        {saving ? "Saving…" : "Save proof"}
      </button>
      <p className="mono pb-2 text-center text-[9.5px]" style={{ color: "var(--muted-2)" }}>
        {activeFolder
          ? `goes to ${activeSection ? `${activeSection.title} › ` : ""}${activeFolder.name}`
          : activeSection
            ? `in ${activeSection.title} · no folder yet`
            : "no section yet"} · {date} · {visibility}
      </p>

      {folderSheet && (
        <FolderSheet
          onClose={() => setFolderSheet(false)}
          onSave={async (name, color) => {
            const created = await store.addFolder(userId, name, color, sectionId);
            await onFoldersChanged();
            setFolderId(created.id);
          }}
        />
      )}
    </form>
  );
}
