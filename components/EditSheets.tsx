"use client";

// One editor per part of the profile. There is no single "Edit profile" form:
// tapping the photo edits the photo, the pencil by the name edits the name,
// the goal edits the goal. Each sheet saves just its own fields.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ImagePlus, Loader2, Plus, X } from "lucide-react";
import { safeUsername } from "@/lib/format";
import { compressPhoto } from "@/lib/image";
import * as store from "@/lib/store";
import type { Profile, ProfileLink } from "@/lib/types";
import {
  BACKGROUND_STRENGTHS,
  BACKGROUND_STRENGTH_LABELS,
  PROFILE_LINK_KINDS,
  PROFILE_LINK_KIND_LABELS,
  normalizeLinkUrl,
} from "@/lib/types";
import { ImageCropper, type CropKind } from "./ImageCropper";
import { ErrorLine, Sheet } from "./Sheets";

type Patch = (patch: Partial<Profile>) => Promise<void>;

/** The shape each fixed frame has. A banner is 3:1, a background 4:5. */
const TARGET_ASPECT: Record<CropKind, number> = { avatar: 1, banner: 3, background: 4 / 5 };

/** An image file's width/height ratio, read before anything is saved. */
function imageAspect(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img.width / img.height);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });
}

const BACKGROUND_PRESETS = [
  ["paper", "Paper"],
  ["plain", "Plain"],
  ["dots", "Dots"],
  ["lines", "Lines"],
  ["sunrise", "Sunrise"],
] as const;

/** Pick → crop → upload → save one image slot (avatar, banner, background). */
export function ImageControl({
  profile,
  kind,
  current,
  label,
  onPatch,
}: {
  profile: Profile;
  kind: CropKind;
  current: string | null;
  label: string;
  onPatch: Patch;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropNote, setCropNote] = useState("");

  async function upload(file: File) {
    setBusy(true);
    setError("");
    try {
      const photo = await compressPhoto(file);
      const path = await store.uploadProfileImage(profile.id, photo, kind);
      if (kind === "avatar") await onPatch({ avatarUrl: path });
      else if (kind === "banner") await onPatch({ bannerUrl: path });
      else await onPatch({ background: "custom", backgroundUrl: path });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That image could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      if (kind === "avatar") await onPatch({ avatarUrl: null });
      else if (kind === "banner") await onPatch({ bannerUrl: null });
      else await onPatch({ background: "paper", backgroundUrl: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That image could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  function closeCrop() {
    setCropSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  return (
    <div className="space-y-2">
      <label className="btn fill w-full cursor-pointer text-center">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
        {busy ? "Saving…" : current ? `Replace ${label}` : `Add ${label}`}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            // The avatar is always framed. A banner or a background has a fixed
            // shape of its own: an image that already matches it is uploaded
            // exactly as it is, and one that does not is cropped by the person
            // uploading it, never silently on display.
            if (kind === "avatar") {
              setCropNote("");
              setCropSrc(URL.createObjectURL(file));
              return;
            }
            const target = TARGET_ASPECT[kind];
            void imageAspect(file).then((ratio) => {
              if (Math.abs(ratio - target) / target <= 0.02) {
                void upload(file);
                return;
              }
              setCropNote(
                `This image is not ${target === 3 ? "3:1" : "4:5"} — it came in at ${ratio.toFixed(2)}:1. ` +
                  `Drag to choose the part you want, or upload one at the right shape` +
                  `${target === 3 ? " (for example 1200×300)" : " (for example 1080×1350)"}.`,
              );
              setCropSrc(URL.createObjectURL(file));
            });
          }}
        />
      </label>
      {current && (
        <button type="button" className="btn w-full text-[12px]" onClick={() => void remove()} disabled={busy}>
          Remove {label}
        </button>
      )}
      <ErrorLine message={error} />
      {cropSrc &&
        createPortal(
          <ImageCropper
            src={cropSrc}
            kind={kind}
            note={cropNote}
            onCancel={closeCrop}
            onConfirm={(cropped) => {
              closeCrop();
              void upload(cropped);
            }}
          />,
          document.body,
        )}
    </div>
  );
}

export function PhotoSheet({
  profile,
  onPatch,
  onClose,
}: {
  profile: Profile;
  onPatch: Patch;
  onClose: () => void;
}) {
  return (
    <Sheet title="Profile photo" onClose={onClose}>
      <div className="mb-4 flex justify-center">
        <span className="avatar-ring">
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" className="avatar" />
          ) : (
            <span className="avatar">{profile.name.slice(0, 1).toUpperCase() || "A"}</span>
          )}
        </span>
      </div>
      <ImageControl
        profile={profile}
        kind="avatar"
        current={profile.avatarUrl}
        label="profile photo"
        onPatch={onPatch}
      />
      <p className="mt-3 text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
        Pick a photo, frame it in the circle, then save. It is resized before upload and kept in
        your private folder — only people who can see your profile get a signed link.
      </p>
    </Sheet>
  );
}

export function BannerSheet({
  profile,
  onPatch,
  onClose,
}: {
  profile: Profile;
  onPatch: Patch;
  onClose: () => void;
}) {
  return (
    <Sheet title="Banner" onClose={onClose}>
      <div className="mb-4 overflow-hidden rounded-xl border" style={{ borderColor: "var(--line)" }}>
        {profile.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.bannerUrl}
            alt=""
            className="w-full object-cover"
            style={{ aspectRatio: "3 / 1" }}
          />
        ) : (
          <div className="flex h-28 items-center justify-center text-[11.5px]" style={{ color: "var(--muted-2)" }}>
            No banner yet
          </div>
        )}
      </div>
      <ImageControl
        profile={profile}
        kind="banner"
        current={profile.bannerUrl}
        label="banner"
        onPatch={onPatch}
      />
      <p className="mt-3 text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
        A wide strip across the top of your card. The whole photo shows, at its own shape — nothing is
        cropped or zoomed.
      </p>
    </Sheet>
  );
}

export function IdentitySheet({
  profile,
  onPatch,
  onClose,
}: {
  profile: Profile;
  onPatch: Patch;
  onClose: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const clean = safeUsername(username);
      if (clean.length < 3) throw new Error("Usernames need at least 3 letters, numbers or underscores.");
      await onPatch({
        name: name.trim() || "Your name",
        username: clean,
        bio: bio.trim(),
        location: location.trim(),
      });
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save that.";
      setError(/duplicate|unique/i.test(message) ? "That username is already taken — try another." : message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Name & bio" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input className="field mt-1.5" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </div>
        <div>
          <label className="label">Username</label>
          <div
            className="mt-1.5 flex items-center gap-1.5 rounded-xl border px-3 py-2"
            style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
          >
            <span className="mono text-[12px]" style={{ color: "var(--muted-2)" }}>
              /u/
            </span>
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
          <textarea
            className="field mt-1.5"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={200}
            placeholder="What you are learning, in a line or two."
          />
        </div>
        <div>
          <label className="label">Location</label>
          <input
            className="field mt-1.5"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={40}
            placeholder="City, Country"
          />
        </div>
        <ErrorLine message={error} />
        <button type="submit" disabled={busy} className="btn fill w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={15} />}
          Save
        </button>
      </form>
    </Sheet>
  );
}

export function LinksSheet({
  profile,
  onPatch,
  onClose,
}: {
  profile: Profile;
  onPatch: Patch;
  onClose: () => void;
}) {
  const [links, setLinks] = useState<ProfileLink[]>(profile.links ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const addedRef = useRef<HTMLDivElement | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  // A new row is appended below the fold on a phone: bring it into view so
  // "Add link" visibly does something.
  useEffect(() => {
    if (addedId) addedRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [addedId, links.length]);

  function addLink() {
    const id = `link-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setError("");
    setLinks((prev) => [...prev, { id, label: "", url: "", kind: "website" }]);
    setAddedId(id);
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

  async function save() {
    setBusy(true);
    setError("");
    try {
      const clean: ProfileLink[] = [];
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
        clean.push({ id: link.id, label: label.slice(0, 40), url: url.slice(0, 300), kind: link.kind });
      }
      await onPatch({ links: clean });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your links.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Links" onClose={onClose}>
      <p className="text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
        Shown under your photo. Anyone who can see your profile can see these — add only links you
        are happy to share.
      </p>
      <div className="mt-3 space-y-2">
        {links.length === 0 && (
          <p className="rounded-xl border border-dashed p-3 text-center text-[11.5px]" style={{ borderColor: "#dfc5a6", color: "var(--muted)" }}>
            No links yet.
          </p>
        )}
        {links.map((link, i) => (
          <div
            key={link.id}
            ref={link.id === addedId ? addedRef : undefined}
            className="space-y-2 rounded-xl border p-2.5"
            style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
          >
            <div className="flex gap-2">
              <select
                className="field shrink-0"
                style={{ width: 110 }}
                value={link.kind}
                onChange={(e) =>
                  setLinks((prev) =>
                    prev.map((l) => (l.id === link.id ? { ...l, kind: e.target.value as ProfileLink["kind"] } : l)),
                  )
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
        <button type="button" onClick={addLink} className="btn w-full text-[12px]">
          <Plus size={14} /> Add link
        </button>
      </div>
      <ErrorLine message={error} />
      <button type="button" disabled={busy} className="btn fill mt-3 w-full" onClick={() => void save()}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={15} />}
        Save links
      </button>
    </Sheet>
  );
}

export function GoalSheet({
  profile,
  onPatch,
  onClose,
}: {
  profile: Profile;
  onPatch: Patch;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(profile.goalTitle);
  const [progress, setProgress] = useState(profile.goalProgress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(nextTitle: string, nextProgress: number) {
    setBusy(true);
    setError("");
    try {
      await onPatch({
        goalTitle: nextTitle.trim().slice(0, 30),
        goalProgress: Math.max(0, Math.min(100, Math.round(nextProgress) || 0)),
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your goal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Current goal" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save(title, progress);
        }}
      >
        <div>
          <label className="label">What you are working toward</label>
          <input
            className="field mt-1.5"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={30}
            placeholder="e.g. JLPT N4"
          />
        </div>
        <div>
          <label className="label">Progress — {Math.round(progress)}%</label>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="mt-2 w-full"
            style={{ accentColor: "var(--accent)" }}
          />
        </div>
        <ErrorLine message={error} />
        <button type="submit" disabled={busy} className="btn fill w-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={15} />}
          Save goal
        </button>
        {profile.goalTitle && (
          <button
            type="button"
            className="btn w-full text-[12px]"
            disabled={busy}
            onClick={() => void save("", 0)}
          >
            Clear goal
          </button>
        )}
      </form>
    </Sheet>
  );
}

export function LookSheet({
  profile,
  onPatch,
  onClose,
}: {
  profile: Profile;
  onPatch: Patch;
  onClose: () => void;
}) {
  return (
    <Sheet title="Look" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <p className="label">Theme</p>
          <div className="mt-2 flex gap-2">
            {([
              ["warm", "#e07a3f"],
              ["slate", "#2f6fed"],
              ["moss", "#4f7f2e"],
              ["ink", "#1f1f1f"],
            ] as const).map(([name, color]) => (
              <button
                key={name}
                type="button"
                onClick={() => void onPatch({ theme: name })}
                aria-label={`Theme ${name}`}
                className="flex h-10 flex-1 items-center justify-center rounded-lg border text-[11px] font-semibold capitalize"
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
                onClick={() => void onPatch({ themeMode: mode })}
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

        <div>
          <p className="label">Background</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {BACKGROUND_PRESETS.map(([name, label]) => (
              <button
                key={name}
                type="button"
                onClick={() => void onPatch({ background: name })}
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
          <div className="mt-2">
            <ImageControl
              profile={profile}
              kind="background"
              current={profile.background === "custom" ? profile.backgroundUrl : null}
              label="background image"
              onPatch={onPatch}
            />
          </div>
        </div>

        <div>
          <p className="label">Background strength</p>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
            How clearly your photo shows through the page. Bold keeps the image strongest.
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg p-1" style={{ background: "var(--panel-2)" }}>
            {BACKGROUND_STRENGTHS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => void onPatch({ backgroundStrength: name })}
                className="rounded-md py-1.5 text-[11.5px] font-semibold"
                style={
                  profile.backgroundStrength === name
                    ? { background: "var(--accent)", color: "var(--on-accent)" }
                    : { color: "var(--muted)" }
                }
              >
                {BACKGROUND_STRENGTH_LABELS[name]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
