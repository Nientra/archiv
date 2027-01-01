"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, FolderOpen, Loader2, LogIn, Share2, ShieldCheck } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { DailyCheckIn } from "@/components/DailyCheckIn";
import { backendName } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { ProfileBundle } from "@/lib/types";

// The featured profile on the home page (configurable via env var).
const OWNER_USERNAME = process.env.NEXT_PUBLIC_OWNER_USERNAME || "subashmk";

const panel = { border: "1px solid var(--line)", background: "var(--panel)" } as const;

/** The home page: what Archiv is, the featured profile, and how to sign in.
    The profile itself lives at /u/<handle> — the root link never opens it
    directly, signed in or not. */
function LandingPage({
  bundle,
  signedIn = false,
  ownUsername,
  onRefresh,
}: {
  bundle: ProfileBundle | null;
  signedIn?: boolean;
  ownUsername?: string;
  onRefresh?: () => Promise<void> | void;
}) {
  const p = bundle?.profile;
  const profileHref = signedIn && ownUsername ? `/u/${ownUsername}` : `/u/${OWNER_USERNAME}`;
  const verified = bundle ? bundle.proofs.filter((pr) => pr.verification.status === "verified").length : 0;
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-16 pt-4 lg:pt-8">
      {signedIn && bundle && (
        <div className="mb-6">
          <DailyCheckIn bundle={bundle} onLogged={onRefresh} />
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.9fr] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-3xl p-6 lg:p-10" style={panel}>
          <div>
            <p className="mono text-[11px] tracking-[0.18em]" style={{ color: "var(--accent)" }}>
              ARCHIVV — YOUR LEARNING, ARCHIVED
            </p>
            <h1 className="serif mt-4 text-[34px] leading-[1.08] font-semibold lg:text-[48px]">
              Your learning, archived.
            </h1>
            <p className="mt-4 max-w-[54ch] text-[14.5px] leading-relaxed lg:text-[16px]" style={{ color: "var(--muted)" }}>
              One small proof at a time. Archivv turns what you learn every day into a permanent, organised proof
              profile — folders, not feeds. No streaks, no noise. Every proof names the source it was checked against.
            </p>
          </div>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Link href={profileHref} className="btn fill w-full sm:w-auto sm:px-7">
              {signedIn ? "Open your profile" : "View Subash's profile"} <ArrowRight size={15} />
            </Link>
            {!signedIn ? (
              <Link href="/signin" className="btn w-full sm:w-auto sm:px-7">
                <LogIn size={15} /> Sign in
              </Link>
            ) : (
              <Link href="/add" className="btn w-full sm:w-auto sm:px-7">
                Add a proof
              </Link>
            )}
          </div>
          {!signedIn && (
            <p className="mono mt-2.5 text-[10px]" style={{ color: "var(--muted-2)" }}>
              email or username · password or magic link
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {p && bundle ? (
            <Link
              href={profileHref}
              className="flex h-full flex-col justify-between rounded-3xl p-6 transition hover:opacity-95"
              style={panel}
            >
              <div>
                <p className="mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--muted-2)" }}>
                  {signedIn ? "Your workspace" : "Featured profile"}
                </p>
                <div className="mt-4 flex items-center gap-3.5">
                  {p.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.avatarUrl} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-bold"
                      style={{ background: "var(--accent)", color: "#fff" }}
                    >
                      {p.name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[17px] font-semibold">{p.name}</p>
                    <p className="truncate text-[13px]" style={{ color: "var(--muted)" }}>
                      @{p.username}
                    </p>
                  </div>
                  <ArrowRight size={18} className="shrink-0" style={{ color: "var(--muted)" }} />
                </div>
                {p.bio && (
                  <p className="mt-3 text-[13.5px] leading-relaxed" style={{ color: "var(--text-soft)" }}>
                    {p.bio}
                  </p>
                )}
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border p-3 text-center" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                  <p className="serif text-[22px] font-semibold">{bundle.folders.length}</p>
                  <p className="mono text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>Folders</p>
                </div>
                <div className="rounded-2xl border p-3 text-center" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                  <p className="serif text-[22px] font-semibold">{bundle.proofs.length}</p>
                  <p className="mono text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>Proofs</p>
                </div>
                <div className="rounded-2xl border p-3 text-center" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                  <p className="serif text-[22px] font-semibold" style={{ color: "var(--sage-ink)" }}>{verified}</p>
                  <p className="mono text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>Verified</p>
                </div>
              </div>
              {p.goalTitle && (
                <p className="mt-3 text-[12px]" style={{ color: "var(--muted)" }}>
                  Current goal: <strong>{p.goalTitle}</strong> ({Math.round(p.goalProgress)}%)
                </p>
              )}
            </Link>
          ) : (
            <div className="flex h-full flex-col justify-center rounded-3xl p-6" style={panel}>
              <p className="serif text-[22px] font-semibold">Organised proof, not a noisy feed.</p>
              <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                Create folders for each skill, verify public links server-side, and share a permanent portfolio URL.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl p-6" style={panel}>
          <FolderOpen size={22} style={{ color: "var(--accent)" }} />
          <p className="mt-3 text-[16px] font-semibold">Proof, not posts</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Folders of what you&apos;re learning, with a card for every proof. Nothing scrolls away.
          </p>
        </div>
        <div className="rounded-3xl p-6" style={panel}>
          <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
          <p className="mt-3 text-[16px] font-semibold">Verified, not claimed</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            GitHub, LeetCode and certificate checks name the source. The rest stays honestly self-attested.
          </p>
        </div>
        <div className="rounded-3xl p-6" style={panel}>
          <Share2 size={22} style={{ color: "var(--accent)" }} />
          <p className="mt-3 text-[16px] font-semibold">Shareable</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            One tap turns a proof or your whole profile into a card for LinkedIn, with a QR back to the live
            profile.
          </p>
        </div>
      </div>

      <div className="mt-8 border-t pt-5 text-center text-[12px]" style={{ borderColor: "var(--line)", color: "var(--muted-2)" }}>
        Archivv — personal learning portfolio
      </div>
    </div>
  );
}

export default function HomePage() {
  const session = useSession();
  const router = useRouter();

  // A sign-up that stopped before the handle was picked comes back here signed
  // in. Send them into onboarding rather than to a profile with a placeholder
  // name.
  useEffect(() => {
    if (!session.userId) return;
    let alive = true;
    supabase?.auth
      .getUser()
      .then(({ data }) => {
        const meta = data.user?.user_metadata as
          | { needs_onboarding?: boolean; needs_recovery_email?: boolean }
          | undefined;
        // A half-finished sign-up, or a username account with no recovery
        // address yet, is asked once — skipping clears the nag.
        if (alive && (meta?.needs_onboarding || meta?.needs_recovery_email)) router.replace("/onboarding");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [session.userId, router]);
  const { bundle, loading, error, refresh } = useBundle(
    null,
    session.userId,
    session.ready && Boolean(session.userId),
  );
  // The owner's public bundle, only so the home page can feature his profile
  // card (Supabase only). Only public proofs can ever render from it — the
  // bundle query itself hides private proofs.
  const preview = useBundle(
    OWNER_USERNAME,
    null,
    session.ready && !session.userId && backendName() === "supabase",
  );

  if (!session.ready) {
    return (
      <>
        <TopBar right={<ThemeToggle />} />
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
        </div>
      </>
    );
  }

  // Logged-out visitors get the home page, not the profile. The profile
  // lives at /u/subashmk and is one tap away from here.
  if (!session.userId) {
    if (backendName() === "supabase" && preview.loading && !preview.bundle) {
      return (
        <>
          <TopBar right={<ThemeToggle />} />
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        </>
      );
    }
    return (
      <>
        <TopBar right={<ThemeToggle />} />
        <LandingPage bundle={preview.bundle} />
      </>
    );
  }

  if (loading && !bundle) {
    return (
      <>
        <TopBar right={<ThemeToggle />} />
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
        </div>
      </>
    );
  }

  if (!bundle) {
    return (
      <>
        <TopBar right={<ThemeToggle />} />
        <div className="mx-4 mt-8 rounded-2xl border p-5" style={{ borderColor: "var(--line)", background: "var(--panel)" }}>
          <p className="serif text-lg font-semibold">Setting up your profile…</p>
          <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
            {error || "This takes a moment on the first sign-in."}
          </p>
          <button type="button" className="btn mt-4 w-full" onClick={() => refresh()}>
            Try again
          </button>
        </div>
      </>
    );
  }

  // Signed in, the root is still the home page. Your own profile is one tap
  // away at /u/<handle>, exactly like everyone else's.
  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <LandingPage bundle={bundle} signedIn ownUsername={bundle.profile.username} onRefresh={refresh} />
    </>
  );
}
