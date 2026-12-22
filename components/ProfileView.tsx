"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  ChevronRight,
  Eye,
  FileText,
  Github,
  Globe,
  Instagram,
  Link as LinkIcon,
  Linkedin,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Palette,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  Twitter,
  UserPlus,
  Youtube,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { initials, plural, safeHref, todayIso } from "@/lib/format";
import { compressPhoto } from "@/lib/image";
import * as store from "@/lib/store";
import { loadStarterContent } from "@/lib/starter";
import { signOut } from "@/lib/supabase";
import type { Folder, ProfileBundle, ProfileLinkKind, Proof, Section } from "@/lib/types";
import { FolderCard, SectionCardView } from "./Cards";
import { rememberOwnerAvatar } from "./Chrome";
import { ProofCard } from "./ProofCard";
import ShareCardButton from "./ShareCardButton";
import { BannerSheet, GoalSheet, IdentitySheet, LinksSheet, LookSheet, PhotoSheet } from "./EditSheets";
import { CardSheet, FolderSheet, SectionMenuSheet, SectionSheet, ErrorLine } from "./Sheets";

const LINK_ICONS: Record<ProfileLinkKind, LucideIcon> = {
  cv: FileText,
  website: Globe,
  linkedin: Linkedin,
  github: Github,
  x: Twitter,
  instagram: Instagram,
  youtube: Youtube,
  other: LinkIcon,
};

type SheetKind =
  | { kind: "photo" }
  | { kind: "banner" }
  | { kind: "identity" }
  | { kind: "links" }
  | { kind: "goal" }
  | { kind: "look" }
  | { kind: "folder"; folder?: Folder; section?: Section }
  | { kind: "section" }
  | { kind: "card"; section: Section }
  | { kind: "menu"; section: Section };

/** A "+" in a section header: the add actions live there, not in the row. */
function AddMenu({
  label,
  items,
}: {
  label: string;
  items: { label: string; onClick: () => void }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className={`head-add ${open ? "on" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-expanded={open}
        title={label}
      >
        <Plus size={14} strokeWidth={2.3} />
      </button>
      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-hidden
            tabIndex={-1}
            onClick={() => setOpen(false)}
          />
          <span className="head-menu" role="menu">
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
              >
                {item.label}
              </button>
            ))}
          </span>
        </>
      )}
    </span>
  );
}

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

export function ProfileView({
  bundle,
  isOwner,
  viewerId,
  onChange,
  publicPreview = false,
}: {
  bundle: ProfileBundle;
  isOwner: boolean;
  viewerId: string | null;
  onChange: () => Promise<void> | void;
  /** Logged-out visitor on the home page: show the "viewing" pill + sign-in. */
  publicPreview?: boolean;
}) {
  const { profile, folders, sections, cards, proofs, reactions } = bundle;
  // Older bundles predate links — treat a missing list as empty.
  const links = profile.links ?? [];
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [busy, setBusy] = useState("");
  const [uploading, setUploading] = useState("");
  const uploadInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const [error, setError] = useState("");
  const [followBusy, setFollowBusy] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [following, setFollowing] = useState<boolean | null>(null);
  const [openDay, setOpenDay] = useState<string | null>(null);

  async function leave(where: "/" | "/signin") {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      // Clearing the browser session is what matters; go anyway.
    }
    window.location.href = where;
  }
  const [note, setNote] = useState("");
  const [starterBusy, setStarterBusy] = useState(false);
  const [starterDone, setStarterDone] = useState(false);

  async function loadStarter() {
    setStarterBusy(true);
    setError("");
    try {
      await loadStarterContent(profile.id);
      setStarterDone(true);
      await onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The starter content could not be added.");
    } finally {
      setStarterBusy(false);
    }
  }

  const verifiedCount = proofs.filter((p) => p.verification.status === "verified").length;
  const pinned = proofs.filter((p) => p.pinned);
  // The blue tick is earned: this profile carries at least one proof that a
  // visitor can check against its source.
  const tick = verifiedCount > 0;

  useEffect(() => {
    if (!viewerId || isOwner) return;
    let alive = true;
    store
      .isFollowing(viewerId, profile.username)
      .then((value) => alive && setFollowing(value))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [viewerId, isOwner, profile.username]);

  // The top bar shows the owner's face on every page from this cache.
  useEffect(() => {
    if (isOwner) rememberOwnerAvatar(profile.name, profile.avatarUrl);
  }, [isOwner, profile.name, profile.avatarUrl]);

  // Upload straight from a section row: the photo becomes a private proof in
  // that section's first folder, and a folder is created for it if the section
  // has none yet. No card in between.
  async function directUpload(section: Section, file: File) {
    setUploading(section.id);
    setError("");
    try {
      const photo = await compressPhoto(file);
      const photoUrl = await store.uploadPhoto(profile.id, photo);
      const title = file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 60) || "Untitled proof";
      await store.addProof(profile.id, {
        folderId: null,
        sectionId: section.id,
        title,
        description: "",
        photoUrl,
        links: [],
        date: todayIso(),
        pinned: false,
        visibility: "private",
        verification: { status: "self" },
      });
      await onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo could not be saved.");
    } finally {
      setUploading("");
    }
  }

  const byFolder = useMemo(() => {
    const map = new Map<string, { proofs: number; verified: number }>();
    for (const folder of folders) map.set(folder.id, { proofs: 0, verified: 0 });
    for (const proof of proofs) {
      if (!proof.folderId) continue;
      const entry = map.get(proof.folderId);
      if (!entry) continue;
      entry.proofs += 1;
      if (proof.verification.status === "verified") entry.verified += 1;
    }
    return map;
  }, [folders, proofs]);

  const folderName = (id: string | null) => folders.find((f) => f.id === id)?.name;

  // The last two weeks, with a dot on the days that carry a proof.
  const recentDays = useMemo(() => {
    const posted = new Set(proofs.map((p) => p.date));
    const out: { iso: string; weekday: string; day: number; has: boolean }[] = [];
    const today = new Date();
    for (let back = 13; back >= 0; back -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      out.push({ iso, weekday: WEEKDAY[d.getDay()], day: d.getDate(), has: posted.has(iso) });
    }
    return out;
  }, [proofs]);

  const dayProofs = openDay ? proofs.filter((p) => p.date === openDay) : [];

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setError("");
    try {
      await fn();
      await onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy("");
    }
  }

  /** A sheet saves its own part and the page refreshes behind it. */
  const patchProfile = async (patch: Parameters<typeof store.updateProfile>[1]) => {
    await store.updateProfile(profile.id, patch);
    await onChange();
  };

  async function share() {
    const url = `${window.location.origin}/u/${profile.username}`;
    try {
      await navigator.clipboard.writeText(url);
      setNote("Profile link copied");
    } catch {
      setNote(url);
    }
    setTimeout(() => setNote(""), 3200);
  }

  async function follow() {
    if (!viewerId) return;
    setFollowBusy(true);
    try {
      const next = await store.toggleFollow(viewerId, profile.username);
      setFollowing(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not follow.");
    } finally {
      setFollowBusy(false);
    }
  }

  const isFollowing = following ?? false;

  useEffect(() => {
    const root = document.documentElement;
    const previousTheme = root.dataset.theme;
    const hadDark = root.classList.contains("dark");
    root.dataset.theme = profile.theme;
    if (profile.themeMode === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    return () => {
      if (previousTheme) root.dataset.theme = previousTheme;
      else delete root.dataset.theme;
      root.classList.toggle("dark", hadDark);
    };
  }, [profile.theme, profile.themeMode]);

  function openProof(proof: Proof) {
    window.location.href = `/p/${proof.id}`;
  }

  const bgClass =
    profile.background === "custom" && profile.backgroundUrl
      ? "bg-custom"
      : profile.background === "plain"
        ? "bg-plain"
        : profile.background === "dots"
          ? "bg-dots"
          : profile.background === "lines"
            ? "bg-lines"
            : profile.background === "sunrise"
              ? "bg-sunrise"
              : "bg-paper";

  const avatarFace = profile.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profile.avatarUrl} alt={profile.name} className="avatar" />
  ) : (
    <span className="avatar">{initials(profile.name)}</span>
  );

  return (
    <div
      data-theme={profile.theme}
      data-has-bg={profile.background === "custom" && profile.backgroundUrl ? "true" : undefined}
      className="profile-page relative pt-3 pb-2"
    >
      {/* Full-page background: a fixed layer behind the whole profile, so the
          background covers the viewport — including while scrolling — instead
          of sitting only on this box. The content below sits above it. */}
      <div
        className={`profile-bg-layer ${bgClass}`}
        data-strength={profile.backgroundStrength || "balanced"}
        style={
          profile.background === "custom" && profile.backgroundUrl
            ? { backgroundImage: `url(${profile.backgroundUrl})` }
            : undefined
        }
        aria-hidden="true"
      />
      <div className="profile-body relative z-10 space-y-5">
        {error && (
          <div className="px-4">
            <ErrorLine message={error} />
          </div>
        )}

        {publicPreview && (
          <div
            className="mx-4 flex items-center justify-between gap-2 rounded-full border px-3.5 py-2"
            style={{
              borderColor: "var(--line)",
              background: "color-mix(in srgb, var(--panel) 85%, transparent)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
            }}
          >
            <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-semibold">
              <Eye size={13} style={{ color: "var(--accent)" }} />
              <span className="truncate">
                You&rsquo;re viewing {profile.name || `@${profile.username}`}&rsquo;s public profile
              </span>
            </span>
            <Link href="/signin" className="shrink-0 text-[11.5px] font-bold" style={{ color: "var(--accent-deep)" }}>
              Sign in
            </Link>
          </div>
        )}

        {/* ---------------------------------------------------------- banner */}
        <section className="banner rise mx-4 overflow-hidden">
          <div className="banner-media">
            {profile.bannerUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.bannerUrl} alt="" className="h-full w-full object-cover" />
            )}
            {isOwner && (
              <button
                type="button"
                className="banner-cam"
                onClick={() => setSheet({ kind: "banner" })}
                aria-label={profile.bannerUrl ? "Change banner" : "Add a banner"}
                title={profile.bannerUrl ? "Change banner" : "Add a banner"}
              >
                <Camera size={14} />
              </button>
            )}
          </div>

          <div className="px-4 pb-4">
            <div className="flex items-start gap-3 md:gap-4">
              <span className={`avatar-ring ${profile.bannerUrl ? "-mt-9" : "-mt-7"}`}>
                {isOwner ? (
                  <button
                    type="button"
                    className="avatar-btn"
                    onClick={() => setSheet({ kind: "photo" })}
                    aria-label="Change profile photo"
                    title="Change profile photo"
                  >
                    {avatarFace}
                    <span className="avatar-cam">
                      <Camera size={11} />
                    </span>
                  </button>
                ) : (
                  avatarFace
                )}
              </span>

              <div className="min-w-0 flex-1 pt-1">
                <h1 className="serif flex items-start gap-1.5 text-[22px] font-semibold leading-[1.08] md:text-[26px]">
                  <span className="min-w-0 break-words">{profile.name || "Your name"}</span>
                  {tick && (
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-label="Has a verified proof"
                      role="img"
                      className="mt-0.5 shrink-0"
                    >
                      <path
                        d="M10 .9l2.3 1.7 2.8-.2 1.1 2.6 2.4 1.5-.7 2.7.7 2.7-2.4 1.5-1.1 2.6-2.8-.2L10 19.1l-2.3-1.7-2.8.2-1.1-2.6-2.4-1.5.7-2.7-.7-2.7L3.8 5l1.1-2.6 2.8.2L10 .9Z"
                        fill="#2f6fed"
                      />
                      <path d="M6.1 10.2 8.8 12.8 13.9 7.4" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setSheet({ kind: "identity" })}
                      className="name-edit"
                      aria-label="Edit name, username, bio and location"
                      title="Edit name & bio"
                    >
                      <Pencil size={12} />
                    </button>
                  )}
                </h1>
                <p className="mono mt-1 text-[10.5px]" style={{ color: "var(--muted)" }}>
                  @{profile.username}
                </p>
                {profile.location && (
                  <p className="mt-1 flex items-center gap-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
                    <MapPin size={11} /> {profile.location}
                  </p>
                )}
              </div>

              {isOwner && (
                <div className="relative flex shrink-0 items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: "look" })}
                    className="head-btn"
                    aria-label="Look — theme and background"
                    title="Look — theme and background"
                  >
                    <Palette size={13} />
                    <span className="hidden sm:inline">Look</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountOpen((v) => !v)}
                    className="head-btn"
                    aria-label="Account"
                    aria-expanded={accountOpen}
                  >
                    {signingOut ? <Loader2 size={13} className="animate-spin" /> : <LogOut size={13} />}
                  </button>
                  {accountOpen && (
                    <div
                      className="card absolute right-0 top-10 z-40 w-44 overflow-hidden p-1 text-left"
                      style={{ boxShadow: "0 12px 28px rgba(60,40,20,0.16)" }}
                    >
                      <button
                        type="button"
                        className="block w-full rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                        onClick={() => leave("/signin")}
                      >
                        Switch account
                      </button>
                      <button
                        type="button"
                        className="block w-full rounded-lg px-3 py-2 text-left text-[12.5px]"
                        style={{ color: "var(--muted)" }}
                        onClick={() => leave("/")}
                      >
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {profile.bio && (
              <p className="profile-bio mt-3 text-[12.5px] leading-[1.55]" style={{ color: "var(--text-soft)" }}>
                {profile.bio}
              </p>
            )}

            {links.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {links.map((link) => {
                  const Icon = LINK_ICONS[link.kind] ?? LinkIcon;
                  // Never trust a stored URL: safeHref only lets http(s) through,
                  // so a javascript: or data: value cannot become a live href.
                  const href = safeHref(link.url);
                  if (!href) return null;
                  return (
                    <a
                      key={link.id}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="chip"
                      aria-label={`${link.label}: ${link.url}`}
                    >
                      <Icon size={12} /> {link.label}
                    </a>
                  );
                })}
                {isOwner && (
                  <button type="button" className="chip add" onClick={() => setSheet({ kind: "links" })}>
                    <Pencil size={11} /> Edit links
                  </button>
                )}
              </div>
            ) : (
              isOwner && (
                <div className="mt-3">
                  <button type="button" className="chip add" onClick={() => setSheet({ kind: "links" })}>
                    <Plus size={11} /> Add links — CV, LinkedIn, site
                  </button>
                </div>
              )
            )}

            <div className="stat-row mt-3 flex items-start">
              <div className="min-w-0 flex-1">
                <div className="serif text-[18px] font-semibold leading-none">{folders.length}</div>
                <div className="label mt-1 whitespace-nowrap">Skills</div>
              </div>
              <div className="min-w-0 flex-1 border-l pl-2.5" style={{ borderColor: "#eedcc6" }}>
                <div className="serif text-[18px] font-semibold leading-none">{proofs.length}</div>
                <div className="label mt-1 whitespace-nowrap">Proofs</div>
              </div>
              <div className="min-w-0 flex-1 border-l pl-2.5" style={{ borderColor: "#eedcc6" }}>
                <div className="serif text-[18px] font-semibold leading-none" style={{ color: "var(--sage-ink)" }}>
                  {verifiedCount}
                </div>
                <div className="label mt-1 whitespace-nowrap">Verified</div>
              </div>
              <div className="min-w-0 flex-1 border-l pl-2.5" style={{ borderColor: "#eedcc6" }}>
                <div className="serif text-[18px] font-semibold leading-none">
                  {profile.goalTitle ? `${Math.round(profile.goalProgress)}%` : "—"}
                </div>
                <div className="label mt-1 whitespace-nowrap">Goal</div>
                {profile.goalTitle && (
                  <div className="mt-0.5 truncate text-[10px]" style={{ color: "var(--muted)" }}>
                    {profile.goalTitle}
                  </div>
                )}
              </div>
            </div>

            {profile.goalTitle ? (
              <button
                type="button"
                className="mt-3 block w-full text-left"
                onClick={() => isOwner && setSheet({ kind: "goal" })}
                style={{ cursor: isOwner ? "pointer" : "default" }}
                aria-label={isOwner ? "Edit your goal" : undefined}
              >
                <div className="progress">
                  <i style={{ width: `${Math.max(0, Math.min(100, profile.goalProgress))}%` }} />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[10px]" style={{ color: "var(--muted)" }}>
                  <span className="min-w-0 truncate">
                    {profile.goalTitle} ·{" "}
                    <b style={{ color: "var(--accent-deep)" }}>{Math.round(profile.goalProgress)}% there</b>
                  </span>
                  {isOwner && <span style={{ color: "var(--muted-2)" }}>Tap to edit</span>}
                </div>
              </button>
            ) : (
              isOwner && (
                <button type="button" className="chip add mt-3" onClick={() => setSheet({ kind: "goal" })}>
                  <Plus size={11} /> Set a current goal
                </button>
              )
            )}

            <div className="action-row mt-4 flex gap-2">
              {!isOwner && (
                <button
                  type="button"
                  className={`btn flex-1 ${isFollowing ? "" : "fill"}`}
                  onClick={follow}
                  disabled={followBusy || !viewerId}
                  title={viewerId ? undefined : "Sign in to follow"}
                >
                  {followBusy ? <Loader2 size={15} className="animate-spin" /> : isFollowing ? <Check size={15} /> : <UserPlus size={15} />}
                  {isFollowing ? "Following" : "Follow"}
                </button>
              )}
              <button type="button" className="btn flex-1" onClick={share}>
                <Share2 size={14} /> Share profile
              </button>
              {/* The card is the owner's: a visitor gets Follow and the profile link. */}
              {isOwner && (
                <span className="flex flex-1">
                  <ShareCardButton
                    kind="profile"
                    profile={profile}
                    stats={{ folders: folders.length, proofs: proofs.length, verified: verifiedCount }}
                    username={profile.username}
                    wide
                  />
                </span>
              )}
            </div>
            {note && (
              <p className="mono mt-2 truncate text-[10px]" style={{ color: "var(--muted-2)" }}>
                {note}
              </p>
            )}
          </div>
        </section>

        {/* ------------------------------------------- starter content (owner, empty profile only) */}
        {isOwner && !starterDone && folders.length === 0 && proofs.length === 0 && (
          <section
            className="mx-4 rounded-2xl border border-dashed p-4"
            style={{
              borderColor: "#dfc5a6",
              background: "color-mix(in srgb, var(--panel) 85%, transparent)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
            }}
          >
            <p className="flex items-center gap-2 text-[13px] font-semibold">
              <Sparkles size={15} style={{ color: "var(--accent)" }} />
              Start with your real work
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
              Load your starter folders &amp; proofs — 8 folders, 4 sections and 12 proofs from your real work
              (Hacking, Japanese, TrackMe, ReconTriage, NVIDIA Inception…). Only the 3 pinned best proofs go
              public; the rest stay private until you open them.
            </p>
            <button type="button" className="btn fill mt-3 w-full" onClick={() => void loadStarter()} disabled={starterBusy}>
              {starterBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {starterBusy ? "Adding…" : "Load my starter folders & proofs"}
            </button>
          </section>
        )}

        {/* Nothing public yet: say so plainly instead of leaving a gap where
            the pinned proofs would be. */}
        {!isOwner && proofs.length === 0 && (
          <section className="px-4">
            <div
              className="rounded-2xl border border-dashed px-4 py-3 text-center"
              style={{ borderColor: "#dfc5a6", background: "color-mix(in srgb, var(--panel) 88%, transparent)" }}
            >
              <p className="text-[12px] font-semibold">No public proofs yet</p>
              <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                {profile.name || `@${profile.username}`} keeps their proofs private for now. Follow them and
                they will show up here when one is opened up.
              </p>
            </div>
          </section>
        )}

        {/* --------------------------------------------------------- pinned */}
        {pinned.length > 0 && (
          <section>
            <div className="row-head">
              <h2>Pinned — best proofs</h2>
              <span className="count">{pinned.length} pinned</span>
            </div>
            <div className="row">
              {pinned.map((proof) => (
                <ProofCard
                  key={proof.id}
                  proof={proof}
                  author={{ name: profile.name, username: profile.username }}
                  counts={reactions[proof.id]}
                  folderName={folderName(proof.folderId)}
                  onOpen={openProof}
                  hidePinChip
                />
              ))}
            </div>
          </section>
        )}

        {/* --------------------------------------------------------- skills */}
        <section>
          <div className="row-head">
            <h2>Skills</h2>
            <span className="flex items-center gap-2">
              <span className="count">{plural(folders.filter((f) => !f.sectionId).length, "folder")}</span>
              <Link href="/skills" className="head-link">
                See all <ChevronRight size={11} />
              </Link>
              {isOwner && (
                <AddMenu
                  label="Add to skills"
                  items={[{ label: "New folder", onClick: () => setSheet({ kind: "folder" }) }]}
                />
              )}
            </span>
          </div>
          <div className="row">
            {folders.filter((f) => !f.sectionId && !f.parentId).map((folder) => (
              <FolderCard
                key={folder.id}
                folder={folder}
                proofs={byFolder.get(folder.id)?.proofs ?? 0}
                verified={byFolder.get(folder.id)?.verified ?? 0}
                href={`/folders/${folder.id}`}
              />
            ))}
            {!isOwner && folders.filter((f) => !f.sectionId).length === 0 && (
              <p className="self-center text-[11.5px]" style={{ color: "var(--muted)" }}>
                No folders yet.
              </p>
            )}
          </div>
        </section>

        {/* ------------------------------------------------------- sections */}
        {sections.map((section) => {
          const sectionCards = cards.filter((c) => c.sectionId === section.id);
          const sectionFolders = folders.filter((f) => f.sectionId === section.id && !f.parentId);
          const sectionPosts = proofs.filter((p) => p.sectionId === section.id && !p.folderId);
          const verifiedCards = sectionCards.filter((c) => c.verification.status === "verified").length;
          return (
            <section key={section.id} className="profile-section">
              <div className="row-head">
                <h2 className="flex items-center gap-2">
                  {section.title}
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setSheet({ kind: "menu", section })}
                      className="name-edit"
                      style={{ color: "var(--muted-2)" }}
                      aria-label={`Edit ${section.title}`}
                    >
                      <Pencil size={12} />
                    </button>
                  )}
                </h2>
                <span className="flex items-center gap-2">
                  <span className="count flex items-center gap-1.5">
                    {section.visibility === "private" ? <Lock size={10} /> : <Globe size={10} />}
                    {sectionFolders.length > 0 ? `${plural(sectionFolders.length, "folder")} · ` : ""}
                    {sectionCards.length}
                    {verifiedCards > 0 ? ` · ${verifiedCards} verified` : ""}
                  </span>
                  {isOwner && (
                    <AddMenu
                      label={`Add to ${section.title}`}
                      items={[
                        { label: "Folder", onClick: () => setSheet({ kind: "folder", section }) },
                        { label: "Post", onClick: () => uploadInputs.current[section.id]?.click() },
                        { label: "Card", onClick: () => setSheet({ kind: "card", section }) },
                      ]}
                    />
                  )}
                </span>
              </div>
              <div className="row">
                {sectionPosts.map((proof) => (
                  <ProofCard
                    key={proof.id}
                    proof={proof}
                    author={{ name: profile.name, username: profile.username }}
                    counts={reactions[proof.id]}
                    onOpen={openProof}
                  />
                ))}
                {sectionFolders.map((folder) => (
                  <FolderCard
                    key={folder.id}
                    folder={folder}
                    proofs={byFolder.get(folder.id)?.proofs ?? 0}
                    verified={byFolder.get(folder.id)?.verified ?? 0}
                    href={`/folders/${folder.id}`}
                  />
                ))}
                {sectionCards.map((card) => (
                  <SectionCardView key={card.id} card={card} accent={section.accent} username={profile.username} />
                ))}
                {!isOwner && sectionCards.length === 0 && sectionFolders.length === 0 && sectionPosts.length === 0 && (
                  <p className="self-center text-[11.5px]" style={{ color: "var(--muted)" }}>
                    Nothing here yet.
                  </p>
                )}
              </div>
              {isOwner && (
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  aria-label={`Upload a photo to ${section.title}`}
                  ref={(el) => {
                    uploadInputs.current[section.id] = el;
                  }}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void directUpload(section, file);
                  }}
                />
              )}
              {uploading === section.id && (
                <p className="mono px-4 pt-1 text-[10px]" style={{ color: "var(--muted-2)" }}>
                  Posting…
                </p>
              )}
            </section>
          );
        })}

        {isOwner && (
          <div className="px-4 pt-1">
            <button
              type="button"
              onClick={() => setSheet({ kind: "section" })}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed py-3 text-[12px] font-medium"
              style={{ borderColor: "#dfc5a6", color: "var(--muted)" }}
            >
              <Plus size={14} style={{ color: "var(--accent)" }} />
              {sections.length === 0 ? "Add your first section" : "Add section"}
            </button>
          </div>
        )}

        {/* ----------------------------------------------------------- days */}
        <section className="profile-section">
          <div className="row-head">
            <h2>Days</h2>
            <Link href="/days" className="head-link">
              Open calendar <ChevronRight size={11} />
            </Link>
          </div>
          <div className="px-4">
            <div className="day-strip">
              {recentDays.map((day) => (
                <button
                  key={day.iso}
                  type="button"
                  className={`day-pill ${day.has ? "has" : ""} ${openDay === day.iso ? "on" : ""}`}
                  onClick={() => setOpenDay((prev) => (prev === day.iso ? null : day.iso))}
                  aria-label={`${day.iso}${day.has ? " — has a proof" : ""}`}
                >
                  <span className="dw">{day.weekday}</span>
                  <span className="dn">{day.day}</span>
                  <span className="dot" />
                </button>
              ))}
            </div>
            {openDay && (
              <div className="mt-2">
                {dayProofs.length === 0 ? (
                  <p className="text-[11.5px]" style={{ color: "var(--muted)" }}>
                    No proof on this day.
                  </p>
                ) : (
                  dayProofs.map((proof) => (
                    <Link key={proof.id} href={`/p/${proof.id}`} className="day-proof">
                      <span className="truncate">{proof.title}</span>
                      <ChevronRight size={12} />
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>
        </section>

        {/* --------------------------------------------------------- sheets */}
        {sheet?.kind === "photo" && (
          <PhotoSheet profile={profile} onPatch={patchProfile} onClose={() => setSheet(null)} />
        )}
        {sheet?.kind === "banner" && (
          <BannerSheet profile={profile} onPatch={patchProfile} onClose={() => setSheet(null)} />
        )}
        {sheet?.kind === "identity" && (
          <IdentitySheet profile={profile} onPatch={patchProfile} onClose={() => setSheet(null)} />
        )}
        {sheet?.kind === "links" && (
          <LinksSheet profile={profile} onPatch={patchProfile} onClose={() => setSheet(null)} />
        )}
        {sheet?.kind === "goal" && (
          <GoalSheet profile={profile} onPatch={patchProfile} onClose={() => setSheet(null)} />
        )}
        {sheet?.kind === "look" && (
          <LookSheet profile={profile} onPatch={patchProfile} onClose={() => setSheet(null)} />
        )}
        {sheet?.kind === "folder" && (
          <FolderSheet
            folder={sheet.folder}
            onClose={() => setSheet(null)}
            onSave={(name, color) =>
              run("folder", () => store.addFolder(profile.id, name, color, sheet.section?.id ?? null))
            }
          />
        )}
        {sheet?.kind === "section" && (
          <SectionSheet
            onClose={() => setSheet(null)}
            onSave={(title, visibility) => run("section", () => store.addSection(profile.id, title, visibility))}
          />
        )}
        {sheet?.kind === "card" && (
          <CardSheet
            sectionTitle={sheet.section.title}
            onClose={() => setSheet(null)}
            onSave={(draft) => run("card", () => store.addCard(sheet.section.id, draft))}
          />
        )}
        {sheet?.kind === "menu" && (
          <SectionMenuSheet
            section={sheet.section}
            onClose={() => setSheet(null)}
            onRename={(title) => run("rename", () => store.updateSection(sheet.section.id, { title }))}
            onVisibility={(visibility) =>
              run("visibility", () => store.updateSection(sheet.section.id, { visibility }))
            }
            onDelete={() => run("delete", () => store.deleteSection(sheet.section.id))}
          />
        )}
      </div>
    </div>
  );
}

export function EmptyProfile({ isOwner }: { isOwner: boolean }) {
  return (
    <div
      className="mx-4 mt-6 rounded-2xl border p-5 text-center"
      style={{
        borderColor: "var(--line)",
        background: "color-mix(in srgb, var(--panel) 85%, transparent)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
      }}
    >
      <Sparkles size={20} style={{ color: "var(--accent)" }} className="mx-auto" />
      <p className="serif mt-2 text-lg font-semibold">{isOwner ? "Start with one folder" : "Nothing here yet"}</p>
      <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
        {isOwner
          ? "Name a folder for something you are learning, then add today's proof to it."
          : "This profile has not published anything yet."}
      </p>
      {isOwner && (
        <Link href="/add" className="btn fill mt-4 w-full">
          <Plus size={15} /> Add a proof
        </Link>
      )}
    </div>
  );
}
