"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ImageControl } from "@/components/EditSheets";
import { supabase } from "@/lib/supabase";
import * as store from "@/lib/store";
import { saveRecoveryEmail } from "@/lib/auth-client";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { Profile, ThemeName } from "@/lib/types";

/**
 * First-run onboarding. Five small steps, every one skippable, each saving the
 * moment it is answered so "Skip for now" never costs what was already chosen.
 * Finishing lands on the person's own profile.
 */

type StepId = "handle" | "recovery" | "photo" | "banner" | "background" | "theme";
const ALL_STEPS: StepId[] = ["handle", "recovery", "photo", "banner", "background", "theme"];
const HANDLE = /^[a-z0-9_]{3,20}$/;

const THEMES: [ThemeName, string][] = [
  ["warm", "#e07a3f"],
  ["slate", "#2f6fed"],
  ["moss", "#4f7f2e"],
  ["ink", "#1f1f1f"],
];

const BACKGROUNDS: [Profile["background"], string][] = [
  ["paper", "Paper"],
  ["plain", "Plain"],
  ["dots", "Dots"],
  ["lines", "Lines"],
  ["sunrise", "Sunrise"],
];

type HandleState = "idle" | "checking" | "free" | "taken" | "invalid" | "unknown";

export default function OnboardingPage() {
  const router = useRouter();
  const session = useSession();
  const ready = session.ready && Boolean(session.userId);
  const { bundle, loading, refresh } = useBundle(null, session.userId, ready);
  const profile = bundle?.profile;

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [handle, setHandle] = useState("");
  const [handleState, setHandleState] = useState<HandleState>("idle");
  const handleTouched = useRef(false);
  // A handle picked at sign-up (or an account that already had one) skips the
  // handle step: onboarding starts at the photo instead.
  const [usernameChosen, setUsernameChosen] = useState<boolean | null>(null);
  const [needsRecovery, setNeedsRecovery] = useState<boolean | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState("");

  useEffect(() => {
    let alive = true;
    if (!supabase) {
      setUsernameChosen(false);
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

  const steps = useMemo<StepId[]>(
    () =>
      ALL_STEPS.filter((s) => {
        if (s === "handle") return !usernameChosen;
        if (s === "recovery") return Boolean(needsRecovery);
        return true;
      }),
    [usernameChosen, needsRecovery],
  );

  useEffect(() => {
    if (session.ready && !session.userId) router.replace("/signin");
  }, [session.ready, session.userId, router]);

  useEffect(() => {
    if (profile && !handleTouched.current) setHandle(profile.username);
  }, [profile]);

  const patch = useCallback(
    async (next: Partial<Profile>) => {
      if (!profile) return;
      setSaving(true);
      setError("");
      try {
        await store.updateProfile(profile.id, next);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "That could not be saved.");
      } finally {
        setSaving(false);
      }
    },
    [profile, refresh],
  );

  // Live handle availability, debounced, ignoring the person's own row.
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
    // Onboarding is done, so the home page stops redirecting here.
    try {
      await supabase?.auth.updateUser({ data: { needs_onboarding: false } });
    } catch {
      /* the profile still saves; the flag only decides the next landing page */
    }
    const target = handle.trim().toLowerCase() || profile?.username;
    router.replace(target ? `/u/${target}` : "/");
  }, [handle, profile, router]);

  async function next() {
    setError("");
    if (steps[step] === "recovery") {
      const value = recoveryEmail.trim().toLowerCase();
      if (value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
        setError("That email does not look right.");
        return;
      }
      if (value) {
        setSaving(true);
        try {
          await saveRecoveryEmail(value);
        } catch (e) {
          setError(e instanceof Error ? e.message : "That email could not be saved.");
          setSaving(false);
          return;
        } finally {
          setSaving(false);
        }
      }
    }
    if (steps[step] === "handle" && profile) {
      const value = handle.trim().toLowerCase();
      if (value && value !== profile.username) {
        if (!HANDLE.test(value)) {
          setError("Handles are 3 to 20 letters, numbers or underscores.");
          return;
        }
        if (handleState === "taken") {
          setError("That handle is taken. Try another.");
          return;
        }
        try {
          await patch({ username: value });
        } catch {
          return;
        }
      }
    }
    if (step === steps.length - 1) finish();
    else setStep((s) => s + 1);
  }

  const handleHint = useMemo(() => {
    if (handleState === "checking") return { tone: "muted", text: "Checking…" };
    if (handleState === "taken") return { tone: "bad", text: "That handle is taken." };
    if (handleState === "invalid") return { tone: "bad", text: "3 to 20 letters, numbers or underscores." };
    if (handleState === "unknown") return { tone: "muted", text: "Could not check that handle — you can still try it." };
    if (handleState === "free") return { tone: "good", text: "That handle is free." };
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

  const current = steps[step] ?? steps[0];
  const last = step === steps.length - 1;

  return (
    <>
      <TopBar back={`/u/${profile.username}`} title="Back" right={<ThemeToggle />} />
      <div className="mx-auto mt-4 max-w-[560px] px-4 pb-24">
        <div className="flex items-center justify-between">
          <p className="mono text-[10px] uppercase tracking-[0.18em]" style={{ color: "var(--muted)" }}>
            Step {step + 1} of {steps.length}
          </p>
          <button type="button" onClick={finish} className="text-[12px] font-semibold" style={{ color: "var(--accent-deep)" }}>
            Finish now
          </button>
        </div>
        <div className="mt-2 flex gap-1.5">
          {steps.map((s, i) => (
            <span
              key={s}
              className="h-1 flex-1 rounded-full"
              style={{ background: i <= step ? "var(--accent)" : "var(--line)" }}
            />
          ))}
        </div>

        <div className="card mt-4 p-5">
          {current === "handle" && (
            <div>
              <h1 className="serif text-[22px] font-semibold">Pick your handle</h1>
              <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
                This is your address. You can change it later.
              </p>
              <div className="mt-3 flex items-center gap-1.5 rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                <span className="mono text-[12px]" style={{ color: "var(--muted)" }}>/u/</span>
                <input
                  className="w-full bg-transparent text-[13px] outline-none"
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
                {handleState === "free" && <Check size={14} style={{ color: "var(--sage-ink)" }} />}
                {handleState === "taken" && <X size={14} style={{ color: "#a32d2d" }} />}
              </div>
              <p
                className="mt-1.5 text-[11px]"
                style={{ color: handleHint.tone === "bad" ? "#a32d2d" : handleHint.tone === "good" ? "var(--sage-ink)" : "var(--muted-2)" }}
              >
                {handleHint.text || `${process.env.NEXT_PUBLIC_APP_URL?.replace(/^https?:\/\//, "") || "your-site"}/u/${handle || profile.username}`}
              </p>
            </div>
          )}

          {current === "recovery" && (
            <div>
              <h1 className="serif text-[22px] font-semibold">Add a recovery email</h1>
              <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
                Only used if you forget your password. It is never shown on your profile.
              </p>
              <input
                className="mt-3 w-full rounded-xl border px-3 py-2 text-[13px] outline-none"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                type="email"
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
              <p className="mt-1.5 text-[11px]" style={{ color: "var(--muted-2)" }}>
                You can skip this, but a password reset then has nowhere to go.
              </p>
            </div>
          )}

          {current === "photo" && (
            <div>
              <h1 className="serif text-[22px] font-semibold">Add a profile photo</h1>
              <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
                A face beats an initial. Crop it round; you can change it any time.
              </p>
              <div className="mt-4 flex justify-center">
                <span className="avatar-ring">
                  {profile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.avatarUrl} alt="" className="avatar-img" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[18px] font-bold" style={{ color: "var(--accent-deep)" }}>
                      {(profile.name || profile.username).slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </span>
              </div>
              <div className="mt-4">
                <ImageControl profile={profile} kind="avatar" current={profile.avatarUrl} label="photo" onPatch={patch} />
              </div>
            </div>
          )}

          {current === "banner" && (
            <div>
              <h1 className="serif text-[22px] font-semibold">Add a banner</h1>
              <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
                The wide picture at the top of your profile. Skip it and the paper background shows instead.
              </p>
              {profile.bannerUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.bannerUrl} alt="" className="mt-3 h-28 w-full rounded-xl object-cover" />
              )}
              <div className="mt-3">
                <ImageControl profile={profile} kind="banner" current={profile.bannerUrl} label="banner" onPatch={patch} />
              </div>
            </div>
          )}

          {current === "background" && (
            <div>
              <h1 className="serif text-[22px] font-semibold">Choose a background</h1>
              <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
                The paper your profile sits on, or your own photo.
              </p>
              <div className="mt-3 grid grid-cols-5 gap-2">
                {BACKGROUNDS.map(([name, label]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => void patch({ background: name, backgroundUrl: null })}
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
          )}

          {current === "theme" && (
            <div>
              <h1 className="serif text-[22px] font-semibold">Pick a theme</h1>
              <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
                The accent your profile and your share card wear.
              </p>
              <div className="mt-3 flex gap-2">
                {THEMES.map(([name, color]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => void patch({ theme: name })}
                    aria-label={`Theme ${name}`}
                    className="flex h-11 flex-1 items-center justify-center rounded-lg border text-[11px] font-semibold capitalize"
                    style={{
                      background: color,
                      color: "#fff",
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
                    onClick={() => void patch({ themeMode: mode })}
                    className="flex-1 rounded-lg border py-2 text-[11.5px] font-semibold capitalize"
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

          {error && (
            <p className="mt-3 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
              {error}
            </p>
          )}

          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                // Skipping the recovery step stops the nag; the person can add
                // an address later from the profile.
                if (current === "recovery") {
                  void supabase?.auth.updateUser({ data: { needs_recovery_email: false } }).catch(() => {});
                }
                if (last) void finish();
                else setStep((s) => s + 1);
              }}
              className="btn flex-1"
              disabled={saving}
            >
              Skip for now
            </button>
            <button type="button" onClick={() => void next()} className="btn fill flex-1" disabled={saving}>
              {saving ? <Loader2 size={15} className="animate-spin" /> : last ? <Check size={15} /> : <ArrowRight size={15} />}
              {last ? "Finish" : "Next"}
            </button>
          </div>
          <p className="mt-3 text-center text-[11px]" style={{ color: "var(--muted-2)" }}>
            <Link href={`/u/${profile.username}`} className="font-semibold" style={{ color: "var(--accent-deep)" }}>
              Go to my profile
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
