"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { safeUsername } from "@/lib/format";
import { compressPhoto } from "@/lib/image";
import * as store from "@/lib/store";
import type { Folder, Profile, ProfileLink, Section, Verification, Visibility } from "@/lib/types";
import { ACCENTS, PROFILE_LINK_KINDS, PROFILE_LINK_KIND_LABELS, normalizeLinkUrl } from "@/lib/types";
import { verifyGithub } from "@/lib/verify";
import { ImageCropper, type CropKind } from "./ImageCropper";

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  // Portalled to <body>: inside the profile the sheet sat in a z-10 stacking
  // context, so the fixed tab bar painted over its bottom and the primary
  // button was unreachable.
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="serif text-xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5" style={{ color: "var(--muted)" }}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function VisibilityChoice({
  value,
  onChange,
}: {
  value: Visibility;
  onChange: (next: Visibility) => void;
}) {
  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      {(["private", "public"] as Visibility[]).map((option) => {
        const active = value === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className="rounded-xl border px-3 py-2 text-left"
            style={{
              borderColor: active ? "var(--accent)" : "var(--line)",
              background: active ? "var(--panel-2)" : "transparent",
            }}
          >
            <span className="block text-[12px] font-semibold">
              {option === "private" ? "Private" : "Public"}
            </span>
            <span className="block text-[10.5px]" style={{ color: "var(--muted)" }}>
              {option === "private" ? "Only you" : "On your profile"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ErrorLine({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="mt-3 rounded-xl px-3 py-2 text-[12px] font-medium" style={{ background: "#fdecec", color: "#a32d2d" }}>
      {message}
    </p>
  );
}

const SWATCHES = ["#e07a3f", "#5d9151", "#5b7fb8", "#d99a35", "#7a5fa8", "#3f9d8a"];

export function FolderSheet({
  folder,
  onSave,
  onClose,
}: {
  folder?: Folder | null;
  onSave: (name: string, color: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(folder?.name ?? "");
  const [color, setColor] = useState(folder?.color ?? SWATCHES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onSave(name.trim(), color);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the folder.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title={folder ? "Rename folder" : "New folder"} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="label">Name</label>
        <input
          className="field mt-1.5"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Hacking"
          maxLength={40}
          autoFocus
          required
        />
        <label className="label mt-4 block">Colour</label>
        <div className="mt-2 flex gap-2">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Colour ${c}`}
              className="h-8 w-8 rounded-full"
              style={{ background: c, outline: color === c ? `2px solid ${c}` : "none", outlineOffset: 2 }}
            />
          ))}
        </div>
        <ErrorLine message={error} />
        <button type="submit" disabled={busy} className="btn fill mt-5 w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          {folder ? "Save folder" : "Create folder"}
        </button>
      </form>
    </Sheet>
  );
}

export function SectionSheet({
  onSave,
  onClose,
}: {
  onSave: (title: string, visibility: Visibility) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onSave(title.trim(), visibility);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the section.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="New section" onClose={onClose}>
      <form onSubmit={submit}>
        <label className="label">Title</label>
        <input
          className="field mt-1.5"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Projects"
          maxLength={30}
          autoFocus
          required
        />
        <p className="mt-3 text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
          A section is a row on your profile — Projects, Achievements, whatever you want. It holds
          folders, cards, or both.
        </p>
        <VisibilityChoice value={visibility} onChange={setVisibility} />
        <ErrorLine message={error} />
        <button type="submit" disabled={busy} className="btn fill mt-5 w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          Create section
        </button>
      </form>
    </Sheet>
  );
}

export interface CardDraft {
  title: string;
  description: string;
  linkLabel: string;
  linkUrl: string;
  dateLabel: string;
  verification: Verification;
}

export function CardSheet({
  sectionTitle,
  onSave,
  onClose,
}: {
  sectionTitle: string;
  onSave: (draft: CardDraft) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [dateLabel, setDateLabel] = useState("");
  const [repo, setRepo] = useState("");
  const [verification, setVerification] = useState<Verification>({ status: "self" });
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function verify() {
    setChecking(true);
    setError("");
    try {
      const fact = await verifyGithub(repo);
      setVerification({
        status: "verified",
        provider: "github",
        label: "GitHub",
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      });
      if (!linkUrl) setLinkUrl(fact.sourceUrl);
      if (!linkLabel) setLinkLabel("GitHub");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify that repository.");
    } finally {
      setChecking(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        linkLabel: linkLabel.trim(),
        linkUrl: linkUrl.trim(),
        dateLabel: dateLabel.trim(),
        verification,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the card.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title={`Add to ${sectionTitle}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Title</label>
          <input className="field mt-1.5" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. TrackMe" maxLength={60} autoFocus required />
        </div>
        <div>
          <label className="label">One line about it</label>
          <textarea className="field mt-1.5" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={160} />
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="label">Link label</label>
            <input className="field mt-1.5" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="GitHub" maxLength={24} />
          </div>
          <div className="flex-[1.4]">
            <label className="label">Link</label>
            <input className="field mt-1.5" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…" inputMode="url" />
          </div>
        </div>
        <div>
          <label className="label">Date label</label>
          <input className="field mt-1.5" value={dateLabel} onChange={(e) => setDateLabel(e.target.value)} placeholder="Dec 2026 (optional)" maxLength={24} />
        </div>

        <div className="rounded-xl border p-3" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
          <p className="text-[11px] font-semibold">Verify this card from GitHub (optional)</p>
          <p className="mt-1 text-[10.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            If this card is a repo, fetch it and the card carries a Verified badge with the repo as its source. Leave it empty and the card is marked Self-attested.
          </p>
          <div className="mt-2 flex gap-2">
            <input className="field flex-1" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/repo" />
            <button type="button" className="btn small" onClick={verify} disabled={checking || !repo.trim()}>
              {checking ? <Loader2 size={13} className="animate-spin" /> : "Fetch"}
            </button>
          </div>
          {verification.status === "verified" && (
            <p className="mono mt-2 text-[10px]" style={{ color: "var(--sage-ink)" }}>
              {verification.fact}
            </p>
          )}
        </div>

        <ErrorLine message={error} />
        <button type="submit" disabled={busy} className="btn fill w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          Save card
        </button>
      </form>
    </Sheet>
  );
}

export function EditProfileSheet({
  profile,
  onSave,
  onClose,
}: {
  profile: Profile;
  onSave: (patch: Partial<Profile>) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location);
  const [goalTitle, setGoalTitle] = useState(profile.goalTitle);
  const [goalProgress, setGoalProgress] = useState(profile.goalProgress);
  const [links, setLinks] = useState<ProfileLink[]>(profile.links ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [look, setLook] = useState<"theme" | "background" | "images">("theme");
  const [uploading, setUploading] = useState("");
  // Crop step: picking a photo opens the cropper first — nothing is uploaded
  // until the user confirms the crop. Cancelling changes nothing.
  const [cropRequest, setCropRequest] = useState<{ kind: CropKind; src: string } | null>(null);

  function pickForCrop(kind: CropKind, file: File) {
    setCropRequest({ kind, src: URL.createObjectURL(file) });
  }

  function closeCrop() {
    setCropRequest((prev) => {
      if (prev) URL.revokeObjectURL(prev.src);
      return null;
    });
  }

  async function apply(patch: Partial<Profile>) {
    setError("");
    try {
      await onSave(patch);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that.");
    }
  }

  async function uploadImage(kind: "avatar" | "banner" | "background", file: File) {
    setUploading(kind);
    setError("");
    try {
      const photo = await compressPhoto(file);
      const path = await store.uploadProfileImage(profile.id, photo, kind);
      if (kind === "avatar") await apply({ avatarUrl: path });
      else if (kind === "banner") await apply({ bannerUrl: path });
      else await apply({ background: "custom", backgroundUrl: path });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that image.");
    } finally {
      setUploading("");
    }
  }

  function addLink() {
    setLinks((prev) => [
      ...prev,
      {
        id: `link-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        label: "",
        url: "",
        kind: "website",
      },
    ]);
  }

  function moveLink(index: number, direction: -1 | 1) {
    setLinks((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const clean = safeUsername(username);
      if (clean.length < 3) throw new Error("Usernames need at least 3 letters, numbers or underscores.");
      // Links: drop empty rows, normalise bare domains to https://, reject bad URLs.
      const cleanLinks: ProfileLink[] = [];
      for (const link of links) {
        const label = link.label.trim();
        const url = normalizeLinkUrl(link.url);
        if (!label && !url) continue;
        if (!label) throw new Error("Every link needs a label.");
        if (!url) throw new Error("Every link needs a URL.");
        try {
          new URL(url);
        } catch {
          throw new Error(`"${label}" is not a valid link — check the URL.`);
        }
        cleanLinks.push({ id: link.id, label: label.slice(0, 40), url: url.slice(0, 300), kind: link.kind });
      }
      await onSave({
        name: name.trim() || "Your name",
        username: clean,
        bio: bio.trim(),
        location: location.trim(),
        goalTitle: goalTitle.trim(),
        goalProgress: Math.max(0, Math.min(100, Number(goalProgress) || 0)),
        links: cleanLinks,
      });
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save your profile.";
      setError(/duplicate|unique/i.test(message) ? "That username is already taken — try another." : message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input className="field mt-1.5" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </div>
        <div>
          <label className="label">Username</label>
          <div className="mt-1.5 flex items-center gap-1.5 rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
            <span className="mono text-[12px]" style={{ color: "var(--muted-2)" }}>/u/</span>
            <input
              className="mono w-full bg-transparent text-[13px] outline-none"
              value={username}
              onChange={(e) => setUsername(safeUsername(e.target.value))}
              maxLength={20}
            />
          </div>
        </div>
        <div>
          <label className="label">Bio</label>
          <textarea className="field mt-1.5" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} placeholder="What you are learning, in a line or two." />
        </div>
        <div>
          <label className="label">Location</label>
          <input className="field mt-1.5" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={40} placeholder="City, Country" />
        </div>
        <div className="rounded-xl border p-3" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
          <p className="label">Links — CV, websites, LinkedIn…</p>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Shown under your photo on your profile. Anyone can see them — add only links you are happy to share.
          </p>
          {links.map((link, i) => (
            <div key={link.id} className="mt-2 space-y-2 rounded-xl border p-2.5" style={{ borderColor: "var(--line)", background: "var(--panel)" }}>
              <div className="flex gap-2">
                <select
                  className="field shrink-0"
                  style={{ width: 110 }}
                  value={link.kind}
                  onChange={(e) =>
                    setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, kind: e.target.value as ProfileLink["kind"] } : l)))
                  }
                  aria-label="Link type"
                >
                  {PROFILE_LINK_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {PROFILE_LINK_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
                <input
                  className="field min-w-0 flex-1"
                  value={link.label}
                  onChange={(e) =>
                    setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, label: e.target.value } : l)))
                  }
                  placeholder="Label, e.g. Portfolio"
                  maxLength={40}
                />
                <button
                  type="button"
                  onClick={() => setLinks((prev) => prev.filter((l) => l.id !== link.id))}
                  className="shrink-0 rounded-full p-1.5"
                  style={{ color: "var(--muted)" }}
                  aria-label="Remove link"
                >
                  <X size={15} />
                </button>
              </div>
              <input
                className="field"
                value={link.url}
                onChange={(e) =>
                  setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, url: e.target.value } : l)))
                }
                placeholder="https://… or just the domain"
                inputMode="url"
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => moveLink(i, -1)}
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-40"
                  style={{ borderColor: "var(--line)" }}
                >
                  ↑ Move up
                </button>
                <button
                  type="button"
                  disabled={i === links.length - 1}
                  onClick={() => moveLink(i, 1)}
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-40"
                  style={{ borderColor: "var(--line)" }}
                >
                  ↓ Move down
                </button>
              </div>
            </div>
          ))}
          <button type="button" onClick={addLink} className="btn mt-2 w-full text-[12px]">
            + Add link
          </button>
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="label">Current goal</label>
            <input className="field mt-1.5" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} maxLength={30} placeholder="e.g. JLPT N4" />
          </div>
          <div className="w-[92px]">
            <label className="label">Progress %</label>
            <input className="field mt-1.5" type="number" min={0} max={100} value={goalProgress} onChange={(e) => setGoalProgress(Number(e.target.value))} />
          </div>
        </div>
        <div className="rounded-xl border p-3" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
          <p className="label">Look</p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg p-1" style={{ background: "var(--panel)" }}>
            {(["theme", "background", "images"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setLook(tab)}
                className="rounded-md py-1.5 text-[11.5px] font-semibold capitalize"
                style={look === tab ? { background: "var(--panel-2)", color: "var(--text)" } : { color: "var(--muted)" }}
              >
                {tab === "images" ? "Photo & banner" : tab}
              </button>
            ))}
          </div>

          {look === "theme" && (
            <div className="mt-3">
              <div className="flex gap-2">
                {([
                  ["warm", "#e07a3f"],
                  ["slate", "#2f6fed"],
                  ["moss", "#4f7f2e"],
                  ["ink", "#1f1f1f"],
                ] as const).map(([name, color]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => void apply({ theme: name })}
                    aria-label={`Theme ${name}`}
                    className="flex h-9 flex-1 items-center justify-center rounded-lg border text-[11px] font-semibold capitalize"
                    style={{
                      background: color,
                      color: "var(--on-accent)",
                      borderColor: profile.theme === name ? "var(--text)" : "transparent",
                      outline: profile.theme === name ? "2px solid var(--text)" : "none",
                      outlineOffset: 1,
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                {(["light", "dark"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void apply({ themeMode: mode })}
                    className="flex-1 rounded-lg border py-1.5 text-[11.5px] font-semibold capitalize"
                    style={{
                      borderColor: "var(--line)",
                      background: profile.themeMode === mode ? "var(--accent)" : "var(--panel)",
                      color: profile.themeMode === mode ? "#fff" : "var(--text)",
                    }}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {look === "background" && (
            <div className="mt-3">
              <div className="grid grid-cols-5 gap-2">
                {([
                  ["paper", "Paper"],
                  ["plain", "Plain"],
                  ["dots", "Dots"],
                  ["lines", "Lines"],
                  ["sunrise", "Sunrise"],
                ] as const).map(([name, label]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => void apply({ background: name })}
                    className={`h-12 rounded-lg border text-[9.5px] font-semibold bg-${name}`}
                    style={{
                      borderColor: profile.background === name ? "var(--accent)" : "var(--line)",
                      color: "var(--text)",
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <label className="btn flex-1 cursor-pointer text-center text-[12px]">
                  {uploading === "background" ? <Loader2 size={14} className="animate-spin" /> : null}
                  Upload your own
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) pickForCrop("background", file);
                    }}
                  />
                </label>
                {profile.backgroundUrl && (
                  <button type="button" className="btn" onClick={() => void apply({ background: "paper", backgroundUrl: null })}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          )}

          {look === "images" && (
            <div className="mt-3 space-y-2">
              <label className="btn w-full cursor-pointer text-center text-[12px]">
                {uploading === "avatar" ? <Loader2 size={14} className="animate-spin" /> : null}
                {profile.avatarUrl ? "Replace profile photo" : "Add a profile photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) pickForCrop("avatar", file);
                  }}
                />
              </label>
              {profile.avatarUrl && (
                <button type="button" className="btn w-full text-[12px]" onClick={() => void apply({ avatarUrl: null })}>
                  Remove profile photo
                </button>
              )}
              <label className="btn w-full cursor-pointer text-center text-[12px]">
                {uploading === "banner" ? <Loader2 size={14} className="animate-spin" /> : null}
                {profile.bannerUrl ? "Replace banner" : "Add a banner"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) pickForCrop("banner", file);
                  }}
                />
              </label>
              {profile.bannerUrl && (
                <button type="button" className="btn w-full text-[12px]" onClick={() => void apply({ bannerUrl: null })}>
                  Remove banner
                </button>
              )}
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                Pick a photo and crop it first — drag to frame it, zoom in, then save. The cropped
                photo is resized before upload and kept private — only people who can see your
                profile get a signed link.
              </p>
            </div>
          )}
        </div>

        <ErrorLine message={error} />
        <button type="submit" disabled={busy} className="btn fill w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          Save profile
        </button>
      </form>

      {cropRequest &&
        createPortal(
          <ImageCropper
            src={cropRequest.src}
            kind={cropRequest.kind}
            onCancel={closeCrop}
            onConfirm={(cropped) => {
              const kind = cropRequest.kind;
              closeCrop();
              void uploadImage(kind, cropped);
            }}
          />,
          document.body,
        )}
    </Sheet>
  );
}

export const ACCENT_NAMES = Object.keys(ACCENTS);
export function SectionMenuSheet({
  section,
  onRename,
  onVisibility,
  onDelete,
  onClose,
}: {
  section: Section;
  onRename: (title: string) => Promise<void>;
  onVisibility: (visibility: Visibility) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(section.title);
  const [visibility, setVisibility] = useState<Visibility>(section.visibility);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <Sheet title={section.title} onClose={onClose}>
      <label className="label">Section title</label>
      <input className="field mt-1.5" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={30} />
      <ErrorLine message={error} />
      <button
        type="button"
        className="btn mt-3 w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await onRename(title.trim() || section.title);
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not rename the section.");
          } finally {
            setBusy(false);
          }
        }}
      >
        Save title
      </button>
      <p className="label mt-4">Who can see this section</p>
      <VisibilityChoice
        value={visibility}
        onChange={async (next) => {
          setVisibility(next);
          setBusy(true);
          setError("");
          try {
            await onVisibility(next);
          } catch (err) {
            setVisibility(section.visibility);
            setError(err instanceof Error ? err.message : "Could not change who sees this section.");
          } finally {
            setBusy(false);
          }
        }}
      />
      <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
        A private section, and the folders and proofs inside it, are yours alone until you make it
        public.
      </p>
      <button
        type="button"
        className="btn mt-2 w-full"
        style={{ color: "#a32d2d", borderColor: "#f0d3d3" }}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onDelete();
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not delete the section.");
            setBusy(false);
          }
        }}
      >
        Delete section and its cards
      </button>
    </Sheet>
  );
}
