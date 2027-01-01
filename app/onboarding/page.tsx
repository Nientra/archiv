"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  LayoutGrid,
  Link2,
  Loader2,
  Mail,
  Palette,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ImageControl } from "@/components/EditSheets";
import {
  PORTFOLIO_TEMPLATES,
  loadSavedTemplate,
  saveTemplate,
  type PortfolioTemplate,
} from "@/components/ProfileLayouts";
import {
  PROOF_LAYOUTS,
  loadDefaultProofLayout,
  saveDefaultProofLayout,
  type ProofLayout,
} from "@/lib/proofLayout";
import { initials } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import * as store from "@/lib/store";
import { saveRecoveryEmail } from "@/lib/auth-client";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { Profile, ProfileLink, ProfileLinkKind, ThemeName } from "@/lib/types";

/**
 * Modern first-run onboarding: captures real portfolio basics (name, bio,
 * location, handle), portfolio template style, media, look, and links/goal.
 * Every step is optional and skippable, saving immediately when continued.
 */

type StepId = "basics" | "recovery" | "style" | "media" | "look" | "links";
const ALL_STEPS: StepId[] = ["basics", "recovery", "style", "media", "look", "links"];
const HANDLE = /^[a-z0-9_]{3,20}$/;

const STEP_META: Record<StepId, { label: string; Icon: typeof User; bg: string; fg: string }> = {
  basics: { label: "You", Icon: User, bg: "#e0f2fe", fg: "#0369a1" },
  recovery: { label: "Email", Icon: Mail, bg: "#fef3c7", fg: "#b45309" },
  style: { label: "Style", Icon: LayoutGrid, bg: "#eff6ff", fg: "#1d4ed8" },
  media: { label: "Photo", Icon: Camera, bg: "#ffedd5", fg: "#c2410c" },
  look: { label: "Look", Icon: Palette, bg: "#dcfce7", fg: "#15803d" },
  links: { label: "Links", Icon: Link2, bg: "#fef3c7", fg: "#b45309" },
};

const THEMES: [ThemeName, string, string][] = [
  ["slate", "#2563eb", "Cobalt"],
  ["warm", "#e07a3f", "Warm"],
  ["moss", "#2f7d4b", "Moss"],
  ["ink", "#111827", "Ink"],
];

const BACKGROUNDS: [Profile["background"], string][] = [
  ["paper", "Paper"],
  ["plain", "Plain"],
  ["dots", "Dots"],
  ["lines", "Lines"],
  ["sunrise", "Sunrise"],
];

type HandleState = "idle" | "checking" | "free" | "taken" | "invalid" | "unknown";

function normalizeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function upsertLink(links: ProfileLink[], kind: ProfileLinkKind, label: string, url: string): ProfileLink[] {
  const clean = normalizeUrl(url);
  const rest = links.filter((l) => l.kind !== kind);
  if (!clean) return rest;
  const existing = links.find((l) => l.kind === kind);
  return [...rest, { id: existing?.id ?? `link-${kind}`, kind, label, url: clean }];
}

function PreviewCard({
  profile,
  displayName,
  displayHandle,
  displayBio,
  displayLocation,
  displayGoal,
  githubUser,
  template,
}: {
  profile: Profile;
  displayName: string;
  displayHandle: string;
  displayBio: string;
  displayLocation: string;
  displayGoal: string;
  githubUser: string;
  template: PortfolioTemplate;
}) {
  const accent = THEMES.find(([name]) => name === profile.theme)?.[1] ?? "#2563eb";
  const isMidnight = template === "split";
  const isEditorial = template === "editorial";
  const isMinimal = template === "minimal";
  const isBento = template === "bento";
  const isCustom = template === "custom";
  const dark = isMidnight || profile.themeMode === "dark";
  const hasCustomBg = !isMidnight && profile.background === "custom" && Boolean(profile.backgroundUrl);
  const bgClass = isMidnight || hasCustomBg ? "" : `bg-${profile.background}`;
  const tplName = PORTFOLIO_TEMPLATES.find((t) => t.id === template)?.name ?? "Classic";

  return (
    <div
      className="overflow-hidden rounded-3xl border"
      style={{
        borderColor: "var(--line)",
        background: isMidnight ? "#0a192f" : dark ? "#0f172a" : "var(--panel)",
        color: dark ? "#e6f1ff" : "var(--text)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div
        className="flex items-center justify-between border-b px-4 py-2.5 text-[11.5px] font-semibold"
        style={{
          borderColor: dark ? "rgba(255,255,255,0.08)" : "var(--line)",
          color: dark ? "#94a3b8" : "var(--muted)",
        }}
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles size={12} style={{ color: isMidnight ? "#64ffda" : accent }} />
          Live preview · {tplName}
        </span>
        <span className="mono truncate text-[10.5px]">/u/{displayHandle || profile.username}</span>
      </div>

      <div
        className={`relative p-4 ${bgClass}`}
        style={
          hasCustomBg
            ? {
                backgroundImage: `url(${profile.backgroundUrl})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : isMidnight
              ? { background: "#0a192f" }
              : isCustom
                ? {
                    backgroundImage: "radial-gradient(rgba(148,163,184,0.35) 1px, transparent 1px)",
                    backgroundSize: "14px 14px",
                  }
                : undefined
        }
      >
        <div
          className="overflow-hidden rounded-2xl border"
          style={{
            borderColor: isMidnight
              ? "rgba(100,255,218,0.18)"
              : dark
                ? "rgba(255,255,255,0.12)"
                : "var(--line)",
            background: isMidnight
              ? "#112240"
              : dark
                ? "rgba(15,23,42,0.9)"
                : "rgba(255,255,255,0.94)",
          }}
        >
          {/* Classic & Bento & Custom show a cover banner strip */}
          {(template === "classic" || isBento || isCustom) && (
            <div
              className="h-20 w-full"
              style={{
                background: profile.bannerUrl
                  ? `url(${profile.bannerUrl}) center / cover no-repeat`
                  : `linear-gradient(120deg, ${accent}28, ${accent}0e)`,
              }}
            />
          )}

          <div className="p-4">
            <div className={`flex items-start gap-3 ${template === "classic" || isBento || isCustom ? "-mt-10 items-end" : ""}`}>
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 text-[20px] font-bold"
                style={{
                  borderColor: isMidnight ? "#112240" : dark ? "#0f172a" : "#ffffff",
                  background: isMidnight ? "rgba(100,255,218,0.12)" : `${accent}1c`,
                  color: isMidnight ? "#64ffda" : accent,
                }}
              >
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(displayName || displayHandle || profile.username)
                )}
              </div>

              <div className="min-w-0 flex-1 pb-0.5">
                <p
                  className={`truncate text-[18px] font-bold tracking-tight ${isEditorial ? "serif text-[22px] font-normal italic" : ""}`}
                >
                  {displayName || "Your name"}
                </p>
                <p className="mono truncate text-[11px]" style={{ color: isMidnight ? "#64ffda" : dark ? "#94a3b8" : "var(--muted)" }}>
                  @{displayHandle || profile.username}
                  {displayLocation ? ` · ${displayLocation}` : ""}
                </p>
              </div>
            </div>

            {displayBio && (
              <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed" style={{ color: dark ? "#cbd5e1" : "var(--muted)" }}>
                {displayBio}
              </p>
            )}

            {(displayGoal || githubUser) && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {displayGoal && (
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold"
                    style={{
                      background: isMidnight ? "rgba(100,255,218,0.14)" : "#fef3c7",
                      color: isMidnight ? "#64ffda" : "#b45309",
                    }}
                  >
                    Goal: {displayGoal}
                  </span>
                )}
                {githubUser && (
                  <span
                    className="mono rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold"
                    style={{
                      background: dark ? "rgba(255,255,255,0.08)" : "#e0f2fe",
                      color: dark ? "#e2e8f0" : "#0369a1",
                    }}
                  >
                    github.com/{githubUser}
                  </span>
                )}
              </div>
            )}

            {/* Template-shaped sample layout block */}
            {isMinimal ? (
              <div className="mt-4 divide-y text-[12px]" style={{ borderColor: dark ? "rgba(255,255,255,0.08)" : "var(--line)" }}>
                {["Pinned proof · Verified", "Projects folder", "Certificates folder"].map((row) => (
                  <div key={row} className="flex items-center justify-between py-2">
                    <span className="font-medium">{row}</span>
                    <span className="mono text-[10px]" style={{ color: dark ? "#94a3b8" : "var(--muted)" }}>→</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`mt-4 grid gap-2 ${isBento ? "grid-cols-3" : "grid-cols-2"}`}>
                <div
                  className={`rounded-xl border p-2.5 ${isBento ? "col-span-2" : ""}`}
                  style={{
                    borderColor: isMidnight ? "rgba(100,255,218,0.14)" : dark ? "rgba(255,255,255,0.1)" : "var(--line)",
                    background: isMidnight ? "#0a192f" : dark ? "rgba(255,255,255,0.04)" : "var(--panel-2)",
                  }}
                >
                  <span className="text-[10px] font-semibold" style={{ color: isMidnight ? "#64ffda" : accent }}>
                    Pinned
                  </span>
                  <p className="mt-1 text-[12px] font-semibold">Best proof first</p>
                </div>
                <div
                  className="rounded-xl border p-2.5"
                  style={{
                    borderColor: isMidnight ? "rgba(100,255,218,0.14)" : dark ? "rgba(255,255,255,0.1)" : "var(--line)",
                    background: isMidnight ? "#0a192f" : dark ? "rgba(255,255,255,0.04)" : "var(--panel-2)",
                  }}
                >
                  <span className="text-[10px] font-semibold" style={{ color: dark ? "#94a3b8" : "var(--muted)" }}>
                    {isCustom ? "Widgets" : "Folders"}
                  </span>
                  <p className="mt-1 text-[12px] font-semibold">{isCustom ? "Drag & resize" : "Your topics"}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const session = useSession();
  const ready = session.ready && Boolean(session.userId);
  const { bundle, loading, refresh } = useBundle(null, session.userId, ready);
  const profile = bundle?.profile;

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Form states mirrored locally so live preview updates on every keystroke.
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [handle, setHandle] = useState("");
  const [handleState, setHandleState] = useState<HandleState>("idle");
  const hydrated = useRef(false);
  const handleTouched = useRef(false);

  const [template, setTemplate] = useState<PortfolioTemplate>("classic");
  const [postLayout, setPostLayout] = useState<ProofLayout>("standard");
  const [githubUser, setGithubUser] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [goalTitle, setGoalTitle] = useState("");

  const [usernameChosen, setUsernameChosen] = useState<boolean | null>(null);
  const [needsRecovery, setNeedsRecovery] = useState<boolean | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState("");

  useEffect(() => {
    let alive = true;
    if (!supabase) {
      setUsernameChosen(false);
      setNeedsRecovery(false);
      return;
    }
    supabase.auth
      .getUser()
      .then(({ data }) => {
        const meta = data.user?.user_metadata as
          | { username_chosen?: boolean; needs_recovery_email?: boolean; recovery_email?: string }
          | undefined;
        if (!alive) return;
        setUsernameChosen(Boolean(meta?.username_chosen));
        setNeedsRecovery(Boolean(meta?.needs_recovery_email));
        setRecoveryEmail(meta?.recovery_email ?? "");
      })
      .catch(() => {
        if (!alive) return;
        setUsernameChosen(false);
        setNeedsRecovery(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!profile || hydrated.current) return;
    hydrated.current = true;
    setName(profile.name === "Your name" ? "" : profile.name || "");
    setBio(profile.bio || "");
    setLocation(profile.location || "");
    setHandle(profile.username);
    setTemplate(loadSavedTemplate(profile.username));
    setPostLayout(loadDefaultProofLayout());
    setGithubUser(profile.githubUsername || "");
    setGoalTitle(profile.goalTitle || "");
    setLinkedinUrl(profile.links.find((l) => l.kind === "linkedin")?.url ?? "");
    setWebsiteUrl(profile.links.find((l) => l.kind === "website")?.url ?? "");
  }, [profile]);

  const steps = useMemo<StepId[]>(
    () => ALL_STEPS.filter((s) => (s === "recovery" ? Boolean(needsRecovery) : true)),
    [needsRecovery],
  );

  useEffect(() => {
    if (session.ready && !session.userId) router.replace("/signin");
  }, [session.ready, session.userId, router]);

  const patch = useCallback(
    async (next: Partial<Profile>) => {
      if (!profile) return;
      setSaving(true);
      setError("");
      try {
        await store.updateProfile(profile.id, next);
        await refresh();
      } catch (e) {
        const message = e instanceof Error ? e.message : "That could not be saved.";
        setError(message);
        throw e;
      } finally {
        setSaving(false);
      }
    },
    [profile, refresh],
  );

  // Live handle check when user edits handle inside Basics step.
  useEffect(() => {
    if (!profile) return;
    const value = handle.trim().toLowerCase();
    if (!value || value === profile.username) {
      setHandleState("idle");
      return;
    }
    if (!HANDLE.test(value)) {
      setHandleState("invalid");
      return;
    }
    setHandleState("checking");
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        if (!supabase) {
          if (alive) setHandleState("free");
          return;
        }
        const { data, error: qError } = await supabase
          .from("profiles")
          .select("id,username")
          .ilike("username", value)
          .limit(1);
        if (!alive) return;
        if (qError) setHandleState("unknown");
        else if (!data || data.length === 0) setHandleState("free");
        else setHandleState((data[0] as { id: string }).id === profile.id ? "free" : "taken");
      } catch {
        if (alive) setHandleState("unknown");
      }
    }, 420);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [handle, profile]);

  const finish = useCallback(async () => {
    try {
      await supabase?.auth.updateUser({ data: { needs_onboarding: false } });
    } catch {
      /* safe fallback */
    }
    const target = handle.trim().toLowerCase() || profile?.username;
    if (target) saveTemplate(target, template);
    router.replace(target ? `/u/${target}` : "/");
  }, [handle, profile, router, template]);

  async function next() {
    if (!profile) return;
    setError("");
    const active = steps[step] ?? steps[0];

    try {
      if (active === "basics") {
        const cleanHandle = handle.trim().toLowerCase();
        if (!usernameChosen && cleanHandle && cleanHandle !== profile.username) {
          if (!HANDLE.test(cleanHandle)) {
            setError("Handles are 3 to 20 lowercase letters, numbers, or underscores.");
            return;
          }
          if (handleState === "taken") {
            setError("That handle is taken. Try another.");
            return;
          }
        }
        const payload: Partial<Profile> = {
          name: name.trim() || profile.name,
          bio: bio.trim(),
          location: location.trim(),
        };
        if (!usernameChosen && cleanHandle && cleanHandle !== profile.username) {
          payload.username = cleanHandle;
        }
        await patch(payload);
      }

      if (active === "recovery") {
        const value = recoveryEmail.trim().toLowerCase();
        if (value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
          setError("That email does not look right.");
          return;
        }
        if (value) {
          setSaving(true);
          try {
            await saveRecoveryEmail(value);
          } finally {
            setSaving(false);
          }
        }
      }

      if (active === "style") {
        const target = handle.trim().toLowerCase() || profile.username;
        saveTemplate(target, template);
        saveDefaultProofLayout(postLayout);
      }

      if (active === "links") {
        const cleanGh = githubUser.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//i, "").replace(/\/.*$/, "");
        let nextLinks = [...profile.links];
        nextLinks = upsertLink(nextLinks, "linkedin", "LinkedIn", linkedinUrl);
        nextLinks = upsertLink(nextLinks, "website", "Website", websiteUrl);
        if (cleanGh) nextLinks = upsertLink(nextLinks, "github", "GitHub", `https://github.com/${cleanGh}`);
        await patch({
          githubUsername: cleanGh || null,
          goalTitle: goalTitle.trim(),
          links: nextLinks,
        });
      }
    } catch {
      return;
    }

    if (step === steps.length - 1) void finish();
    else setStep((s) => s + 1);
  }

  const handleHint = useMemo(() => {
    if (handleState === "checking") return { tone: "muted", text: "Checking…" };
    if (handleState === "taken") return { tone: "bad", text: "That handle is taken." };
    if (handleState === "invalid") return { tone: "bad", text: "3–20 lowercase letters, numbers, or underscores." };
    if (handleState === "free") return { tone: "good", text: "That handle is free!" };
    return { tone: "muted", text: "" };
  }, [handleState]);

  if (loading || !profile || usernameChosen === null || needsRecovery === null) {
    return (
      <>
        <TopBar right={<ThemeToggle />} />
        <div className="flex justify-center py-24">
          <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
        </div>
      </>
    );
  }

  const safeIndex = Math.min(step, steps.length - 1);
  const current = steps[safeIndex] ?? steps[0];
  const last = safeIndex === steps.length - 1;
  const meta = STEP_META[current];
  const ActiveIcon = meta.Icon;

  return (
    <>
      <TopBar back={`/u/${profile.username}`} title="Profile" right={<ThemeToggle />} />

      <div className="mx-auto max-w-[1060px] space-y-6 px-4 pb-24 pt-7">
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[30px] font-bold tracking-[-0.03em]">Set up your Archivv</h1>
            <p className="mt-1 text-[14.5px]" style={{ color: "var(--muted)" }}>
              Tell people who you are, pick your portfolio style, and make it yours.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void finish()}
            className="self-start rounded-xl border px-3.5 py-1.5 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)] md:self-auto"
            style={{ borderColor: "var(--line)", background: "var(--panel)", color: "var(--text-soft)" }}
          >
            Finish &amp; open profile
          </button>
        </header>

        <nav className="flex flex-wrap gap-1.5" aria-label="Setup steps">
          {steps.map((s, i) => {
            const info = STEP_META[s];
            const Icon = info.Icon;
            const active = i === safeIndex;
            const done = i < safeIndex;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStep(i)}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12.5px] font-semibold transition"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--line)",
                  background: active ? "var(--accent)" : done ? "#dcfce7" : "var(--panel)",
                  color: active ? "#ffffff" : done ? "#15803d" : "var(--muted)",
                }}
              >
                {done ? <Check size={12} strokeWidth={2.8} /> : <Icon size={12} />}
                <span>{info.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
          <section
            className="rounded-3xl border p-6 sm:p-7"
            style={{ borderColor: "var(--line)", background: "var(--panel)", boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
                style={{ background: meta.bg, color: meta.fg }}
              >
                <ActiveIcon size={19} />
              </span>
              <span className="mono text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--muted)" }}>
                Step {safeIndex + 1} of {steps.length}
              </span>
            </div>

            <div className="mt-5">
              {current === "basics" && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-[24px] font-bold tracking-[-0.025em]">Tell people who you are</h2>
                    <p className="mt-1 text-[14px]" style={{ color: "var(--muted)" }}>
                      Shows at the top of your portfolio and on shared links.
                    </p>
                  </div>

                  {!usernameChosen && (
                    <div>
                      <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                        Portfolio handle
                      </label>
                      <div
                        className="mt-1.5 flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5"
                        style={{ borderColor: "var(--line-2)", background: "var(--panel-2)" }}
                      >
                        <span className="mono text-[12.5px]" style={{ color: "var(--muted)" }}>archivv.app/u/</span>
                        <input
                          className="w-full bg-transparent text-[14px] font-medium outline-none"
                          style={{ color: "var(--text)" }}
                          value={handle}
                          onChange={(e) => {
                            handleTouched.current = true;
                            setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                          }}
                          placeholder="yourhandle"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                        />
                        {handleState === "checking" && <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />}
                        {handleState === "free" && <Check size={15} style={{ color: "#15803d" }} />}
                        {handleState === "taken" && <X size={15} style={{ color: "#be123c" }} />}
                      </div>
                      {handleHint.text && (
                        <p
                          className="mt-1 text-[12px] font-medium"
                          style={{
                            color: handleHint.tone === "bad" ? "#be123c" : handleHint.tone === "good" ? "#15803d" : "var(--muted)",
                          }}
                        >
                          {handleHint.text}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                      Display name
                    </label>
                    <input
                      className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                      style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Subash MK"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                      Short bio
                    </label>
                    <textarea
                      rows={2}
                      className="mt-1.5 w-full resize-none rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                      style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="What are you building or learning right now?"
                    />
                  </div>

                  <div>
                    <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                      Location <span style={{ color: "var(--muted)" }}>(optional)</span>
                    </label>
                    <input
                      className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                      style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Chennai, India"
                    />
                  </div>
                </div>
              )}

              {current === "recovery" && (
                <div>
                  <h2 className="text-[24px] font-bold tracking-[-0.025em]">Add a recovery email</h2>
                  <p className="mt-1.5 text-[14px]" style={{ color: "var(--muted)" }}>
                    Only used if you forget your password. Never shown publicly on your profile.
                  </p>
                  <input
                    className="mt-4 w-full rounded-2xl border px-3.5 py-2.5 text-[14.5px] outline-none"
                    style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoFocus
                  />
                </div>
              )}

              {current === "style" && (
                <div>
                  <h2 className="text-[24px] font-bold tracking-[-0.025em]">Choose your portfolio style</h2>
                  <p className="mt-1.5 text-[14px]" style={{ color: "var(--muted)" }}>
                    Pick how visitors see your profile. You can switch styles anytime from your profile menu.
                  </p>
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {PORTFOLIO_TEMPLATES.map((tpl) => {
                      const active = template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            setTemplate(tpl.id);
                            saveTemplate(handle.trim().toLowerCase() || profile.username, tpl.id);
                          }}
                          className="flex items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5"
                          style={{
                            borderColor: active ? "var(--accent)" : "var(--line)",
                            background: active ? "#eff6ff" : "var(--panel-2)",
                            boxShadow: active ? "0 0 0 2px rgba(37,99,235,0.2)" : "none",
                          }}
                        >
                          <div className="min-w-0">
                            <p className="text-[14px] font-bold" style={{ color: active ? "#1d4ed8" : "var(--text)" }}>
                              {tpl.name}
                            </p>
                            <p className="mt-0.5 text-[12px]" style={{ color: active ? "#1e40af" : "var(--muted)" }}>
                              {tpl.vibe}
                            </p>
                          </div>
                          {active && (
                            <span
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
                              style={{ background: "var(--accent)" }}
                            >
                              <Check size={12} strokeWidth={3} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-6 border-t pt-5" style={{ borderColor: "var(--line)" }}>
                    <p className="text-[13px] font-semibold" style={{ color: "var(--text)" }}>
                      Default post layout
                    </p>
                    <p className="mt-0.5 text-[12.5px]" style={{ color: "var(--muted)" }}>
                      Pre-selected whenever you add a new proof. You can still change it per post.
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      {PROOF_LAYOUTS.map((opt) => {
                        const active = postLayout === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setPostLayout(opt.id);
                              saveDefaultProofLayout(opt.id);
                            }}
                            className="rounded-2xl border p-3 text-left transition hover:-translate-y-0.5"
                            style={{
                              borderColor: active ? "var(--accent)" : "var(--line)",
                              background: active ? "#eff6ff" : "var(--panel-2)",
                              boxShadow: active ? "0 0 0 2px rgba(37,99,235,0.2)" : "none",
                            }}
                          >
                            <p className="text-[13px] font-bold" style={{ color: active ? "#1d4ed8" : "var(--text)" }}>
                              {opt.label}
                            </p>
                            <p className="mt-0.5 text-[11px]" style={{ color: active ? "#1e40af" : "var(--muted)" }}>
                              {opt.hint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {current === "media" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-[24px] font-bold tracking-[-0.025em]">Add your photo &amp; banner</h2>
                    <p className="mt-1 text-[14px]" style={{ color: "var(--muted)" }}>
                      Skip either one anytime — your background still looks clean without a banner.
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="avatar-ring">
                      {profile.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={profile.avatarUrl} alt="" className="avatar-img" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[20px] font-bold" style={{ color: "var(--accent)" }}>
                          {initials(name || profile.username)}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="mb-1.5 text-[13px] font-semibold">Profile photo</p>
                      <ImageControl profile={profile} kind="avatar" current={profile.avatarUrl} label="photo" onPatch={patch} />
                    </div>
                  </div>

                  <div className="border-t pt-5" style={{ borderColor: "var(--line)" }}>
                    <p className="mb-1.5 text-[13px] font-semibold">Cover banner</p>
                    {profile.bannerUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.bannerUrl}
                        alt=""
                        className="mb-3 h-28 w-full rounded-2xl border object-cover"
                        style={{ borderColor: "var(--line)" }}
                      />
                    )}
                    <ImageControl profile={profile} kind="banner" current={profile.bannerUrl} label="banner" onPatch={patch} />
                  </div>
                </div>
              )}

              {current === "look" && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-[24px] font-bold tracking-[-0.025em]">Customize the look</h2>
                    <p className="mt-1 text-[14px]" style={{ color: "var(--muted)" }}>
                      Pick a subtle background and your signature accent color.
                    </p>
                  </div>

                  <div>
                    <p className="mb-2 text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                      Background
                    </p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {BACKGROUNDS.map(([bg, label]) => {
                        const active = profile.background === bg;
                        return (
                          <button
                            key={bg}
                            type="button"
                            onClick={() => void patch({ background: bg, backgroundUrl: null })}
                            className={`flex h-14 items-end justify-center rounded-2xl border p-2 text-[11px] font-semibold transition hover:-translate-y-0.5 bg-${bg}`}
                            style={{
                              borderColor: active ? "var(--accent)" : "var(--line)",
                              boxShadow: active ? "0 0 0 2px rgba(37,99,235,0.2)" : "none",
                              color: "var(--text)",
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3">
                      <ImageControl
                        profile={profile}
                        kind="background"
                        current={profile.background === "custom" ? profile.backgroundUrl : null}
                        label="background image"
                        onPatch={patch}
                      />
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                      Accent color &amp; mode
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {THEMES.map(([themeName, color, label]) => {
                        const active = profile.theme === themeName;
                        return (
                          <button
                            key={themeName}
                            type="button"
                            onClick={() => void patch({ theme: themeName })}
                            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border text-[12.5px] font-semibold text-white transition hover:-translate-y-0.5"
                            style={{
                              background: color,
                              borderColor: active ? "var(--text)" : "transparent",
                              boxShadow: active ? "0 0 0 2px var(--text)" : "none",
                            }}
                          >
                            {active && <Check size={13} strokeWidth={2.8} />}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 inline-flex w-full rounded-2xl p-1" style={{ background: "var(--panel-2)" }}>
                      {(["light", "dark"] as const).map((mode) => {
                        const active = profile.themeMode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => void patch({ themeMode: mode })}
                            className="flex-1 rounded-xl py-2 text-[12.5px] font-semibold capitalize transition"
                            style={{
                              background: active ? "var(--panel)" : "transparent",
                              color: active ? "var(--text)" : "var(--muted)",
                              boxShadow: active ? "0 1px 3px rgba(17,24,39,0.08)" : "none",
                            }}
                          >
                            {mode} mode
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {current === "links" && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-[24px] font-bold tracking-[-0.025em]">Add your links &amp; current goal</h2>
                    <p className="mt-1 text-[14px]" style={{ color: "var(--muted)" }}>
                      Optional — helps recruiters and peers verify your work and find you.
                    </p>
                  </div>

                  <div>
                    <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                      GitHub username
                    </label>
                    <div
                      className="mt-1.5 flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5"
                      style={{ borderColor: "var(--line-2)", background: "var(--panel-2)" }}
                    >
                      <span className="mono text-[12.5px]" style={{ color: "var(--muted)" }}>github.com/</span>
                      <input
                        className="w-full bg-transparent text-[14px] outline-none"
                        style={{ color: "var(--text)" }}
                        value={githubUser}
                        onChange={(e) => setGithubUser(e.target.value)}
                        placeholder="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                        LinkedIn URL
                      </label>
                      <input
                        className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                        style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="linkedin.com/in/you"
                      />
                    </div>
                    <div>
                      <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                        Website / CV
                      </label>
                      <input
                        className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                        style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                        value={websiteUrl}
                        onChange={(e) => setWebsiteUrl(e.target.value)}
                        placeholder="yoursite.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                      Current learning goal <span style={{ color: "var(--muted)" }}>(optional)</span>
                    </label>
                    <input
                      className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                      style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                      value={goalTitle}
                      onChange={(e) => setGoalTitle(e.target.value)}
                      placeholder="e.g. Ship 3 full-stack AI projects"
                    />
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="mt-4 rounded-xl px-3.5 py-2.5 text-[13px] font-medium" style={{ background: "#fff1f2", color: "#be123c" }}>
                {error}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-2.5 border-t pt-5" style={{ borderColor: "var(--line)" }}>
              {safeIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="btn"
                  disabled={saving}
                >
                  <ArrowLeft size={14} /> Back
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (current === "recovery") {
                    void supabase?.auth.updateUser({ data: { needs_recovery_email: false } }).catch(() => {});
                  }
                  if (last) void finish();
                  else setStep((s) => s + 1);
                }}
                className="btn flex-1"
                disabled={saving}
              >
                Skip
              </button>
              <button type="button" onClick={() => void next()} className="btn fill flex-1" disabled={saving}>
                {saving ? <Loader2 size={15} className="animate-spin" /> : last ? <Check size={15} /> : <ArrowRight size={15} />}
                {last ? "Finish setup" : "Continue"}
              </button>
            </div>

            <p className="mt-4 text-center text-[12px]" style={{ color: "var(--muted)" }}>
              <Link href={`/u/${profile.username}`} className="font-semibold hover:underline" style={{ color: "var(--accent)" }}>
                Go straight to my profile
              </Link>
            </p>
          </section>

          <aside className="lg:sticky lg:top-20">
            <PreviewCard
              profile={profile}
              displayName={name}
              displayHandle={handle.trim().toLowerCase() || profile.username}
              displayBio={bio}
              displayLocation={location}
              displayGoal={goalTitle}
              githubUser={githubUser.trim().replace(/^@/, "")}
              template={template}
            />
          </aside>
        </div>
      </div>
    </>
  );
}
