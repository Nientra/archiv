"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Target,
  Twitter,
  UserPlus,
  Youtube,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { initials, plural, safeHref } from "@/lib/format";
import * as store from "@/lib/store";
import { signOut } from "@/lib/supabase";
import type { Folder, ProfileBundle, ProfileLinkKind, Proof, Section } from "@/lib/types";
import { FolderCard, SectionCardView } from "./Cards";
import { forgetOwnerAvatar, rememberOwnerAvatar } from "./Chrome";
import { ProofCard } from "./ProofCard";
import { StatsBlock } from "./StatsBlock";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { DailyCheckIn } from "./DailyCheckIn";
import { CustomLayoutBuilder } from "./CustomLayoutBuilder";
import {
  BentoProfileLayout,
  EditorialProfileLayout,
  MinimalIndexLayout,
  SplitProfileLayout,
  TemplatePickerBar,
  loadSavedTemplate,
  saveTemplate,
  type PortfolioTemplate,
} from "./ProfileLayouts";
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
  const [template, setTemplate] = useState<PortfolioTemplate>("classic");

  useEffect(() => {
    setTemplate(loadSavedTemplate(profile.username));
  }, [profile.username]);

  function changeTemplate(next: PortfolioTemplate) {
    setTemplate(next);
    saveTemplate(profile.username, next);
  }
  // Adding a proof always goes through the one sheet at /add, which carries the
  // title, note, section and folder. A photo dropped on a section no longer
  // becomes a nameless, folder-less proof behind his back.
  const router = useRouter();
  const [error, setError] = useState("");
  const [followBusy, setFollowBusy] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [following, setFollowing] = useState<boolean | null>(null);

  async function leave(where: "/" | "/signin") {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      // Clearing the browser session is what matters; go anyway.
    }
    // Drop the cached face and handle too, so a reload or a new tab cannot
    // show this account's avatar after sign-out.
    forgetOwnerAvatar();
    window.location.href = where;
  }
  const [note, setNote] = useState("");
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
    if (isOwner) rememberOwnerAvatar(profile.name, profile.avatarUrl, profile.username, profile.id);
  }, [isOwner, profile.name, profile.avatarUrl, profile.id]);

  // Upload straight from a section row: the photo becomes a private proof in
  // that section's first folder, and a folder is created for it if the section
  // has none yet. No card in between.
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

  // A section titled "Skills" is the same thing as the Skills row above it, so
  // its folders and cards are folded into that one section instead of being
  // rendered again under a second "Skills" heading.
  const isSkillsSection = (section: Section) => section.title.trim().toLowerCase() === "skills";
  const skillSections = sections.filter(isSkillsSection);
  const otherSections = sections.filter((section) => !isSkillsSection(section));
  const skillSectionIds = new Set(skillSections.map((section) => section.id));
  const skillCards = cards.filter((card) => skillSectionIds.has(card.sectionId));
  const skillFolders = folders.filter(
    (folder) => !folder.parentId && (!folder.sectionId || skillSectionIds.has(folder.sectionId)),
  );
  const skillAccent = skillSections[0]?.accent ?? "sage";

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
    router.push(`/p/${proof.id}`);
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

  const showCustomBg = template === "classic" && profile.background === "custom" && Boolean(profile.backgroundUrl);

  return (
    <div
      data-theme={profile.theme}
      data-has-bg={showCustomBg ? "true" : undefined}
      className="profile-page relative pt-3 pb-2"
    >
      {/* Full-page background: only rendered in Classic mode so flagship
          templates (Midnight, Minimal, Editorial, Bento) keep pure contrast. */}
      {template === "classic" && (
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
      )}
      <div className="profile-body relative z-10 space-y-5">
        {isOwner && (
          <TemplatePickerBar
            value={template}
            onChange={changeTemplate}
            onEditProfile={() => setSheet({ kind: "identity" })}
            onEditPhoto={() => setSheet({ kind: "photo" })}
            onEditLinks={() => setSheet({ kind: "links" })}
            onAddSection={() => setSheet({ kind: "section" })}
          />
        )}

        {error && (
          <div className="px-4">
            <ErrorLine message={error} />
          </div>
        )}

        {template === "custom" && (
          <CustomLayoutBuilder bundle={bundle} isOwner={isOwner} />
        )}
        {template === "split" && (
          <div className="px-2 sm:px-4">
            <SplitProfileLayout
              bundle={bundle}
              isOwner={isOwner}
              actions={{
                onShare: share,
                onEditIdentity: () => setSheet({ kind: "identity" }),
                onEditPhoto: () => setSheet({ kind: "photo" }),
                onEditLinks: () => setSheet({ kind: "links" }),
                onAddSection: () => setSheet({ kind: "section" }),
                onEditSection: (section) => setSheet({ kind: "menu", section }),
                onAddFolder: (section) => setSheet({ kind: "folder", section }),
              }}
            />
          </div>
        )}
        {template === "minimal" && (
          <div className="px-2 sm:px-4">
            <MinimalIndexLayout
              bundle={bundle}
              isOwner={isOwner}
              actions={{
                onShare: share,
                onEditIdentity: () => setSheet({ kind: "identity" }),
                onEditPhoto: () => setSheet({ kind: "photo" }),
                onEditLinks: () => setSheet({ kind: "links" }),
                onAddSection: () => setSheet({ kind: "section" }),
                onEditSection: (section) => setSheet({ kind: "menu", section }),
                onAddFolder: (section) => setSheet({ kind: "folder", section }),
              }}
            />
          </div>
        )}
        {template === "editorial" && (
          <div className="px-2 sm:px-4">
            <EditorialProfileLayout
              bundle={bundle}
              isOwner={isOwner}
              actions={{
                onShare: share,
                onEditIdentity: () => setSheet({ kind: "identity" }),
                onEditPhoto: () => setSheet({ kind: "photo" }),
                onEditLinks: () => setSheet({ kind: "links" }),
                onAddSection: () => setSheet({ kind: "section" }),
                onEditSection: (section) => setSheet({ kind: "menu", section }),
                onAddFolder: (section) => setSheet({ kind: "folder", section }),
              }}
            />
          </div>
        )}
        {template === "bento" && (
          <div className="px-2 sm:px-4">
            <BentoProfileLayout
              bundle={bundle}
              isOwner={isOwner}
              actions={{
                onShare: share,
                onEditIdentity: () => setSheet({ kind: "identity" }),
                onEditPhoto: () => setSheet({ kind: "photo" }),
                onEditLinks: () => setSheet({ kind: "links" }),
                onAddSection: () => setSheet({ kind: "section" }),
                onEditSection: (section) => setSheet({ kind: "menu", section }),
                onAddFolder: (section) => setSheet({ kind: "folder", section }),
              }}
            />
          </div>
        )}

        {template === "classic" && (
          <>

        {publicPreview && (
          <div
            className="mx-4 flex items-center justify-between gap-2 rounded-full border px-3.5 py-2"
            style={{
              borderColor: "var(--line)",
              background: "transparent",
              backdropFilter: "none",
              WebkitBackdropFilter: "none",
            }}
          >
            <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-semibold">
              <Eye size={13} style={{ color: "var(--accent)" }} />
              <span className="truncate">
                You&rsquo;re viewing {profile.name || `@${profile.username}`}&rsquo;s public profile
              </span>
            </span>
            <Link
              href={`/signin?next=${encodeURIComponent(`/u/${profile.username}`)}`}
              className="shrink-0 text-[11.5px] font-bold"
              style={{ color: "var(--accent-deep)" }}
            >
              Sign in
            </Link>
          </div>
        )}

        {/* ---------------------------------------------------------- banner */}
        <section className="banner rise mx-4 overflow-hidden">
          <div
            className="banner-media"
            data-empty={profile.bannerUrl ? undefined : "true"}
          >
            {profile.bannerUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.bannerUrl} alt="" className="banner-img" />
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

              <div className="name-block min-w-0 flex-1 pt-1">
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
              <p className="profile-bio mt-3 text-[12.5px] leading-[1.55]">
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
                  <>
                    <button type="button" className="chip add" onClick={() => setSheet({ kind: "links" })}>
                      <Pencil size={11} /> Edit links
                    </button>
                    <button
                      type="button"
                      className="chip add"
                      onClick={() => setSheet({ kind: "goal" })}
                      aria-label="Edit your current goal"
                    >
                      <Target size={11} />
                      {profile.goalTitle ? `${Math.round(profile.goalProgress)}% goal` : "Set a goal"}
                    </button>
                  </>
                )}
              </div>
            ) : (
              isOwner && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" className="chip add" onClick={() => setSheet({ kind: "links" })}>
                    <Plus size={11} /> Add links — CV, LinkedIn, site
                  </button>
                  <button
                    type="button"
                    className="chip add"
                    onClick={() => setSheet({ kind: "goal" })}
                    aria-label="Edit your current goal"
                  >
                    <Target size={11} />
                    {profile.goalTitle ? `${Math.round(profile.goalProgress)}% goal` : "Set a goal"}
                  </button>
                </div>
              )
            )}

            {/* The counts and the goal bar live in the edit sheet now: the front
                stays name, links, buttons and proofs. */}
            <div className="action-row mt-4 flex flex-wrap gap-2">
              {!isOwner && (
                <button
                  type="button"
                  className={`btn flex-1 ${isFollowing ? "" : "fill"}`}
                  onClick={() => {
                    // Signed out, the button is the way in: sign in, then come
                    // straight back to this profile.
                    if (!viewerId) {
                      router.push(`/signin?next=${encodeURIComponent(`/u/${profile.username}`)}`);
                      return;
                    }
                    void follow();
                  }}
                  disabled={followBusy}
                  title={viewerId ? undefined : "Sign in to follow"}
                >
                  {followBusy ? <Loader2 size={15} className="animate-spin" /> : isFollowing ? <Check size={15} /> : <UserPlus size={15} />}
                  {isFollowing ? "Following" : viewerId ? "Follow" : "Sign in to follow"}
                </button>
              )}
              {!isOwner &&
                (() => {
                  const priority: ProfileLinkKind[] = ["linkedin", "x", "website", "github", "instagram", "youtube", "cv", "other"];
                  const contact =
                    priority
                      .map((kind) => links.find((l) => l.kind === kind))
                      .find((l) => l && safeHref(l.url)) ?? null;
                  const href = contact ? safeHref(contact.url) : null;
                  if (!contact || !href) return null;
                  return (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="btn flex-1"
                      title={`Contact via ${contact.label}`}
                    >
                      <LinkIcon size={14} /> Contact
                    </a>
                  );
                })()}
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

        {/* Nothing public yet: say so plainly instead of leaving a gap where
            the pinned proofs would be. */}
        {!isOwner && proofs.length === 0 && (
          <section className="px-4">
            <div
              className="glass rounded-2xl border border-dashed px-4 py-3 text-center"
              style={{ borderColor: "color-mix(in srgb, #dfc5a6 80%, transparent)" }}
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
        <div className="profile-sections">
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
              <span className="count">
                {plural(skillFolders.length, "folder")}
                {skillCards.length > 0 ? ` · ${plural(skillCards.length, "skill")}` : ""}
              </span>
              <Link href={`/skills?u=${profile.username}`} className="head-link">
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
            {skillFolders.map((folder) => (
              <FolderCard
                key={folder.id}
                folder={folder}
                proofs={byFolder.get(folder.id)?.proofs ?? 0}
                verified={byFolder.get(folder.id)?.verified ?? 0}
                href={`/folders/${folder.id}?u=${profile.username}`}
              />
            ))}
            {skillCards.map((card) => (
              <SectionCardView key={card.id} card={card} accent={skillAccent} username={profile.username} />
            ))}
            {skillFolders.length === 0 && skillCards.length === 0 && (
              <p className="self-center text-[11.5px]" style={{ color: "var(--muted)" }}>
                No folders yet.
              </p>
            )}
          </div>
        </section>

        {/* ------------------------------------------------------- sections */}
        {otherSections.map((section) => {
          const sectionCards = cards.filter((c) => c.sectionId === section.id);
          const sectionFolders = folders.filter((f) => f.sectionId === section.id && !f.parentId);
          const sectionPosts = proofs.filter((p) => p.sectionId === section.id && !p.folderId);
          // Proofs that sit in one of this section's folders still belong to the section, so the
          // header counts them too: "1 folder · 1 proof", not "1 folder · 0". A proof knows its
          // section directly only when it is unfiled, so walk the folders as well.
          const sectionFolderIds = new Set(sectionFolders.map((f) => f.id));
          for (const f of folders) {
            if (f.sectionId === section.id) sectionFolderIds.add(f.id);
            if (f.parentId && sectionFolderIds.has(f.parentId)) sectionFolderIds.add(f.id);
          }
          const sectionItems =
            proofs.filter((p) => (p.sectionId === section.id && !p.folderId) || (p.folderId && sectionFolderIds.has(p.folderId)))
              .length + sectionCards.length;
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
                    {sectionItems === 0 ? 0 : plural(sectionItems, "proof")}
                    {verifiedCards > 0 ? ` · ${verifiedCards} verified` : ""}
                  </span>
                  {isOwner && (
                    <AddMenu
                      label={`Add to ${section.title}`}
                      items={[
                        { label: "Folder", onClick: () => setSheet({ kind: "folder", section }) },
                        { label: "Post", onClick: () => router.push(`/add?section=${section.id}`) },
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
                    href={`/folders/${folder.id}?u=${profile.username}`}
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
            </section>
          );
        })}
        </div>

        {isOwner && (
          <div className="px-4 pt-1">
            <button
              type="button"
              onClick={() => setSheet({ kind: "section" })}
              className="add-section-btn flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed py-3 text-[12px] font-medium"
            >
              <Plus size={14} style={{ color: "var(--accent)" }} />
              {sections.length === 0 ? "Add your first section" : "Add section"}
            </button>
          </div>
        )}

        {/* --------------------------------------------------------- numbers */}
        <section className="profile-section">
          <div className="row-head">
            <h2>Numbers &amp; Progress</h2>
          </div>
          <div className="space-y-4 px-4">
            <StatsBlock bundle={bundle} />
            <ActivityHeatmap proofs={proofs} weeklyGoal={profile.weeklyGoal ?? 3} />
            {isOwner && <DailyCheckIn bundle={bundle} onLogged={onChange} />}
          </div>
        </section>
          </>
        )}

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
        background: "transparent",
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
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
