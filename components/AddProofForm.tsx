"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  ChevronDown,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { compressPhoto } from "@/lib/image";
import { hostOf, todayIso } from "@/lib/format";
import { videoEmbedUrl } from "@/lib/video";
import { PROOF_LAYOUTS, loadDefaultProofLayout, saveProofLayout, type ProofLayout } from "@/lib/proofLayout";
import * as store from "@/lib/store";
import { verifyCertificate, verifyGithub, verifyLeetcode } from "@/lib/verify";
import type { Folder, Section, Verification } from "@/lib/types";
import { VerificationBadge } from "./Badge";
import { ErrorLine } from "./Sheets";

type DetectedLink =
  | { kind: "github"; label: string; value: string }
  | { kind: "leetcode"; label: string; value: string }
  | { kind: "social"; label: string; value: string }
  | { kind: "web"; label: string; value: string }
  | null;

function detectLink(raw: string): DetectedLink {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  // GitHub repo URL or owner/repo shorthand
  if (/^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s#?]+/i.test(withProto)) {
    return { kind: "github", label: "GitHub repo", value: withProto };
  }
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)) {
    return { kind: "github", label: "GitHub repo", value: trimmed };
  }

  // LeetCode profile URL
  const lc = withProto.match(/^https?:\/\/(www\.)?leetcode\.com\/(?:u\/)?([A-Za-z0-9_-]{2,32})\/?$/i);
  if (lc) {
    return { kind: "leetcode", label: "LeetCode profile", value: lc[2] };
  }

  // Social post links (kept honest as self-attested external links — no scraping)
  try {
    const u = new URL(withProto);
    const h = u.hostname.replace(/^www\./, "").toLowerCase();
    if (h === "x.com" || h === "twitter.com") {
      return { kind: "social", label: "X post", value: u.toString() };
    }
    if (h === "linkedin.com" || h.endsWith(".linkedin.com")) {
      return { kind: "social", label: "LinkedIn post", value: u.toString() };
    }
    if (h === "instagram.com" || h.endsWith(".instagram.com")) {
      return { kind: "social", label: "Instagram post", value: u.toString() };
    }
    return { kind: "web", label: hostOf(u.toString()), value: u.toString() };
  } catch {
    return null;
  }
}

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
  const cameraRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayIso());
  const [folderId, setFolderId] = useState<string>(folders[0]?.id ?? "");
  const [sectionId, setSectionId] = useState<string>(sections[0]?.id ?? "");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [skillsText, setSkillsText] = useState("");
  const [whatBuilt, setWhatBuilt] = useState("");
  const [whatWentWrong, setWhatWentWrong] = useState("");
  const [whatLearned, setWhatLearned] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);

  const [verification, setVerification] = useState<Verification>({ status: "self" });
  const [verifying, setVerifying] = useState(false);
  const [postLayout, setPostLayout] = useState<ProofLayout>("standard");

  useEffect(() => {
    setPostLayout(loadDefaultProofLayout());
  }, []);

  const [newSectionOpen, setNewSectionOpen] = useState(false);
  const [newSectionName, setNewSectionName] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [creating, setCreating] = useState(false);

  const [photos, setPhotos] = useState<{ blob: Blob; dataUrl: string }[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const detected = useMemo(() => detectLink(linkUrl), [linkUrl]);
  const videoEmbed = useMemo(() => videoEmbedUrl(linkUrl), [linkUrl]);
  const sectionFolders = useMemo(
    () => (sectionId ? folders.filter((f) => f.sectionId === sectionId) : folders),
    [folders, sectionId],
  );

  async function createSectionInline() {
    const name = newSectionName.trim();
    if (!name) return;
    setCreating(true);
    setError("");
    try {
      const created = await store.addSection(userId, name, visibility);
      await onFoldersChanged();
      setSectionId(created.id);
      setFolderId("");
      setNewSectionName("");
      setNewSectionOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create section.");
    } finally {
      setCreating(false);
    }
  }

  async function createFolderInline() {
    const name = newFolderName.trim();
    if (!name) return;
    setCreating(true);
    setError("");
    try {
      const created = await store.addFolder(userId, name, undefined, sectionId || null);
      await onFoldersChanged();
      setFolderId(created.id);
      setNewFolderName("");
      setNewFolderOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create folder.");
    } finally {
      setCreating(false);
    }
  }

  // URL prefill support (for share links, bookmarks, and section "+ Add" buttons)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const t = params.get("title");
    const u = params.get("url");
    const n = params.get("notes");
    const s = params.get("section");
    const f = params.get("folder");
    if (t) setTitle(t.slice(0, 120));
    if (u) setLinkUrl(u);
    if (n) {
      setDescription(n.slice(0, 500));
      setMoreOpen(true);
    }
    if (s && sections.some((sec) => sec.id === s)) setSectionId(s);
    if (f && folders.some((fol) => fol.id === f)) setFolderId(f);
  }, [sections, folders]);

  // Global Ctrl+V screenshot paste support
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const items = Array.from(e.clipboardData?.items ?? []);
      const imgItem = items.find((item) => item.type.startsWith("image/"));
      if (!imgItem) return;
      const file = imgItem.getAsFile();
      if (!file) return;
      e.preventDefault();
      void addFiles([file]);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  async function addFiles(list: File[]) {
    if (list.length === 0) return;
    setPhotoBusy(true);
    setError("");
    try {
      const next: { blob: Blob; dataUrl: string }[] = [];
      for (const file of list) {
        const compressed = await compressPhoto(file);
        next.push({ blob: compressed.blob, dataUrl: compressed.dataUrl });
      }
      setPhotos((prev) => [...prev, ...next].slice(0, 6));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo could not be prepared.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function runVerify() {
    if (!detected || detected.kind === "social") return;
    setVerifying(true);
    setError("");
    try {
      const fact =
        detected.kind === "github"
          ? await verifyGithub(detected.value)
          : detected.kind === "leetcode"
            ? await verifyLeetcode(detected.value)
            : await verifyCertificate(detected.value);

      setVerification({
        status: "verified",
        provider: fact.provider,
        label: fact.label,
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify that link.");
    } finally {
      setVerifying(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Add a short title about what you built or learned.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const uploaded: string[] = [];
      for (const item of photos) {
        uploaded.push(await store.uploadPhoto(userId, item));
      }

      const cleanLink = linkUrl.trim();
      const linkEntry =
        cleanLink && detected
          ? [
              {
                label: detected.label,
                url: /^https?:\/\//i.test(cleanLink)
                  ? cleanLink
                  : detected.kind === "github"
                    ? `https://github.com/${cleanLink}`
                    : `https://${cleanLink}`,
              },
            ]
          : [];

      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);

      const proof = await store.addProof(userId, {
        folderId: folderId || null,
        sectionId: sectionId || null,
        title: title.trim(),
        description: description.trim(),
        photoUrl: uploaded[0] ?? null,
        photos: uploaded,
        links: linkEntry,
        date,
        pinned: false,
        visibility,
        verification,
        skills,
        whatBuilt: whatBuilt.trim(),
        whatWentWrong: whatWentWrong.trim(),
        whatLearned: whatLearned.trim(),
        mediaUrl: videoEmbed ? linkUrl.trim() : null,
        mediaKind: videoEmbed ? "video" : null,
      });

      saveProofLayout(proof.id, postLayout);
      router.push(`/p/${proof.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this proof.");
      setSaving(false);
    }
  }

  const activeFolderName = folders.find((f) => f.id === folderId)?.name ?? null;
  const activeSectionTitle = sections.find((s) => s.id === sectionId)?.title ?? null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] lg:items-start">
      <form onSubmit={save} className="min-w-0 space-y-4">
      {error && <ErrorLine message={error} />}

      {/* 1. Headline — one clear line */}
      <div>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What did you learn or ship?"
          maxLength={120}
          className="w-full bg-transparent text-[22px] font-bold tracking-tight outline-none placeholder:opacity-45 sm:text-[26px]"
          style={{ color: "var(--text)" }}
          required
        />
      </div>

      {/* 2. Smart link box with instant detection */}
      <div className="space-y-2">
        <div
          className="flex items-center gap-2 rounded-2xl border px-3.5 py-2.5"
          style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
        >
          <Link2 size={16} className="shrink-0" style={{ color: "var(--muted)" }} />
          <input
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (verification.status === "verified") setVerification({ status: "self" });
            }}
            placeholder="Paste GitHub repo, LeetCode, certificate, X/LinkedIn, or any link (optional)"
            className="flex-1 bg-transparent text-[13.5px] outline-none"
            style={{ color: "var(--text)" }}
          />
          {linkUrl && (
            <button
              type="button"
              onClick={() => {
                setLinkUrl("");
                setVerification({ status: "self" });
              }}
              aria-label="Clear link"
              style={{ color: "var(--muted)" }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        {videoEmbed && (
          <div className="space-y-2">
            <span className="chip sage">{videoEmbed.label} detected · will embed on your proof</span>
            <div className="aspect-video overflow-hidden rounded-2xl border" style={{ borderColor: "var(--line)" }}>
              <iframe
                src={videoEmbed.embedUrl}
                title={videoEmbed.label}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {detected && !videoEmbed && verification.status !== "verified" && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            {detected.kind === "social" ? (
              <span className="mono text-[11px]" style={{ color: "var(--muted)" }}>
                Detected {detected.label} · saved as <strong>self-attested</strong> external link
              </span>
            ) : (
              <>
                <span className="mono text-[11px]" style={{ color: "var(--muted)" }}>
                  Detected {detected.label}
                </span>
                <button
                  type="button"
                  onClick={runVerify}
                  disabled={verifying}
                  className="btn small"
                  style={{ borderColor: "var(--sage-line)", color: "var(--sage-ink)", background: "var(--sage-bg)" }}
                >
                  {verifying ? <Loader2 size={12} className="animate-spin" /> : <ShieldCheck size={13} />}
                  {detected.kind === "web" ? "Check live link" : `Verify ${detected.label}`}
                </button>
              </>
            )}
          </div>
        )}

        {verification.status === "verified" && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
            style={{ borderColor: "var(--sage-line)", background: "var(--sage-bg)" }}
          >
            <VerificationBadge verification={verification} showInfo />
            <span className="mono text-[10.5px]" style={{ color: "var(--sage-ink)" }}>
              {verification.fact}
            </span>
          </div>
        )}
      </div>

      {/* 3. Camera + Photo / screenshot zone (1-tap camera on mobile, Ctrl+V on PC) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-stretch">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-[13px] font-semibold transition active:scale-[0.98]"
            style={{
              borderColor: "var(--accent)",
              background: "var(--peach)",
              color: "var(--accent-deep)",
            }}
          >
            <Camera size={18} />
            <span>Take photo</span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const files = Array.from(e.dataTransfer.files ?? []).filter((f) => f.type.startsWith("image/"));
              void addFiles(files);
            }}
            className="flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl border border-dashed px-3 py-3 text-[13px] font-semibold transition active:scale-[0.98]"
            style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
          >
            {photoBusy ? <Loader2 size={17} className="animate-spin" /> : <ImagePlus size={18} style={{ color: "var(--muted)" }} />}
            <span className="truncate">
              {photos.length > 0 ? `${photos.length} added · more` : "Gallery / Paste"}
            </span>
          </button>
        </div>

        <p className="mono hidden px-1 text-[10px] sm:block" style={{ color: "var(--muted-2)" }}>
          Tip: Drag an image onto Gallery or press Ctrl+V anywhere to paste a screenshot.
        </p>

        {/* Native rear camera input for mobile */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void addFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        {/* Multi-photo gallery input */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void addFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />

        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {photos.map((p, idx) => (
              <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-xl border" style={{ borderColor: "var(--line)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.dataUrl} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label="Remove image"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full"
                  style={{ background: "rgba(15,23,42,0.72)", color: "#fff" }}
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Compact control row: Visibility, Folder, More details */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <div
          className="inline-flex rounded-full border p-0.5"
          style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
        >
          <button
            type="button"
            onClick={() => setVisibility("private")}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold transition"
            style={{
              background: visibility === "private" ? "var(--panel)" : "transparent",
              color: visibility === "private" ? "var(--text)" : "var(--muted)",
            }}
          >
            <Lock size={12} /> Private
          </button>
          <button
            type="button"
            onClick={() => setVisibility("public")}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold transition"
            style={{
              background: visibility === "public" ? "var(--panel)" : "transparent",
              color: visibility === "public" ? "var(--accent-deep)" : "var(--muted)",
            }}
          >
            <Globe size={12} /> Public
          </button>
        </div>

        {/* Section selector (+ inline create) */}
        <select
          value={sectionId}
          onChange={(e) => {
            if (e.target.value === "__new__") {
              setNewSectionOpen(true);
              return;
            }
            const nextId = e.target.value;
            setSectionId(nextId);
            const firstFolder = nextId
              ? folders.find((f) => f.sectionId === nextId)
              : folders[0];
            setFolderId(firstFolder?.id ?? "");
          }}
          aria-label="Section"
          className="rounded-full border px-3.5 py-2 text-[12px] font-semibold outline-none"
          style={{ borderColor: "var(--line)", background: "var(--panel-2)", color: "var(--text)" }}
        >
          <option value="">No section</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
          <option value="__new__">+ New section</option>
        </select>

        {/* Folder selector (+ inline create) */}
        <select
          value={folderId}
          onChange={(e) => {
            if (e.target.value === "__new__") {
              setNewFolderOpen(true);
              return;
            }
            setFolderId(e.target.value);
          }}
          aria-label="Folder"
          className="rounded-full border px-3.5 py-2 text-[12px] font-semibold outline-none"
          style={{ borderColor: "var(--line)", background: "var(--panel-2)", color: "var(--text)" }}
        >
          <option value="">No folder</option>
          {sectionFolders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
          <option value="__new__">+ New folder</option>
        </select>

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border px-3.5 py-2 text-[12px] font-semibold"
          style={{ borderColor: "var(--line)", color: "var(--muted)" }}
        >
          <Sparkles size={12} />
          More details
          <ChevronDown
            size={13}
            style={{ transform: moreOpen ? "rotate(180deg)" : undefined, transition: "transform 150ms ease" }}
          />
        </button>
      </div>

      {/* Inline creators when user picks "+ New section" or "+ New folder" */}
      {newSectionOpen && (
        <div className="flex items-center gap-2 rounded-2xl border p-2.5" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
          <input
            autoFocus
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void createSectionInline();
              }
            }}
            placeholder="New section name (e.g. Projects)"
            className="flex-1 bg-transparent px-2 text-[13px] outline-none"
            style={{ color: "var(--text)" }}
          />
          <button type="button" onClick={() => void createSectionInline()} disabled={creating || !newSectionName.trim()} className="btn small fill">
            Add
          </button>
          <button type="button" onClick={() => setNewSectionOpen(false)} aria-label="Cancel" className="p-1" style={{ color: "var(--muted)" }}>
            <X size={14} />
          </button>
        </div>
      )}

      {newFolderOpen && (
        <div className="flex items-center gap-2 rounded-2xl border p-2.5" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
          <input
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void createFolderInline();
              }
            }}
            placeholder="New folder name (e.g. React)"
            className="flex-1 bg-transparent px-2 text-[13px] outline-none"
            style={{ color: "var(--text)" }}
          />
          <button type="button" onClick={() => void createFolderInline()} disabled={creating || !newFolderName.trim()} className="btn small fill">
            Add
          </button>
          <button type="button" onClick={() => setNewFolderOpen(false)} aria-label="Cancel" className="p-1" style={{ color: "var(--muted)" }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* 5. Progressive disclosure: optional notes, prompts, skills, date */}
      {moreOpen && (
        <div
          className="space-y-3 rounded-2xl border p-4"
          style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
        >
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary (optional)"
            maxLength={500}
            className="field"
          />

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Skills (comma-separated, e.g. React, SQL)"
              className="field text-[12.5px]"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="field text-[12.5px]"
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              value={whatBuilt}
              onChange={(e) => setWhatBuilt(e.target.value)}
              placeholder="What I built"
              className="field text-[12px]"
            />
            <input
              value={whatWentWrong}
              onChange={(e) => setWhatWentWrong(e.target.value)}
              placeholder="What went wrong"
              className="field text-[12px]"
            />
            <input
              value={whatLearned}
              onChange={(e) => setWhatLearned(e.target.value)}
              placeholder="What I learned"
              className="field text-[12px]"
            />
          </div>
        </div>
      )}

      {/* Post layout picker (how /p/<id> looks when opened) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mono text-[10.5px] uppercase tracking-[0.12em]" style={{ color: "var(--muted)" }}>
          Layout
        </span>
        <div
          className="inline-flex rounded-full border p-0.5"
          style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
          role="radiogroup"
          aria-label="Post layout"
        >
          {PROOF_LAYOUTS.map((opt) => {
            const active = postLayout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                title={opt.hint}
                onClick={() => setPostLayout(opt.id)}
                className="rounded-full px-3 py-1.5 text-[12px] font-semibold transition"
                style={{
                  background: active ? "var(--accent)" : "transparent",
                  color: active ? "#ffffff" : "var(--muted)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Primary action */}
      <div className="flex items-center justify-end gap-3 border-t pt-4" style={{ borderColor: "var(--line)" }}>
        <span className="mono hidden text-[10.5px] sm:inline" style={{ color: "var(--muted-2)" }}>
          {verification.status === "verified" ? "Source verified" : "Self-attested"}
        </span>
        <button type="submit" disabled={saving || !title.trim()} className="btn fill w-full sm:w-auto sm:px-8">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          {visibility === "public" ? "Save & Publish" : "Save private proof"}
        </button>
      </div>
      </form>

      {/* Live Preview Panel (Desktop sticky card — quiet paper style) */}
      <aside className="hidden min-w-0 space-y-2.5 lg:sticky lg:top-20 lg:block">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
            Preview
          </p>
          <span className="chip">{PROOF_LAYOUTS.find((l) => l.id === postLayout)?.label}</span>
        </div>
        <div
          className="overflow-hidden rounded-2xl border"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          {postLayout !== "minimal" && (
          <div
            className={`relative w-full overflow-hidden border-b ${
              postLayout === "gallery" ? "aspect-[16/11]" : "aspect-[16/10]"
            }`}
            style={{
              borderColor: "var(--line)",
              background: "var(--panel-2)",
            }}
          >
            {photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photos[0].dataUrl}
                alt=""
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-end p-5">
                <span className="line-clamp-3 text-[20px] font-semibold leading-[1.2] tracking-[-0.02em]" style={{ color: "var(--text)" }}>
                  {title.trim() || "Title appears here"}
                </span>
              </div>
            )}
          </div>
          )}

          <div className="space-y-2 p-4">
            {photos[0] && (
              <h3 className="line-clamp-2 text-[15.5px] font-semibold leading-snug">
                {title.trim() || "Untitled proof"}
              </h3>
            )}
            {description.trim() && (
              <p className="line-clamp-2 text-[13px]" style={{ color: "var(--muted)" }}>
                {description.trim()}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
              <span>{verification.status === "verified" ? `Verified · ${verification.label}` : visibility === "public" ? "Self-attested" : "Private draft"}</span>
              {activeSectionTitle && <span>· {activeSectionTitle}</span>}
              {activeFolderName && <span>· {activeFolderName}</span>}
              {videoEmbed && <span>· {videoEmbed.label}</span>}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
