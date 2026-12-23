"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, FolderOpen, Loader2, LogIn, Share2, ShieldCheck } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { backendName } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { ProfileBundle } from "@/lib/types";

// The featured profile on the home page. Fixed on purpose: the Vercel env
// var was still pointing at a username that does not exist.
const OWNER_USERNAME = "subashmk";

const panel = { border: "1px solid var(--line)", background: "var(--panel)" } as const;

/** The home page: what Archiv is, the featured profile, and how to sign in.
    The profile itself lives at /u/<handle> — the root link never opens it
    directly, signed in or not. */
function LandingPage({
  bundle,
  signedIn = false,
  ownUsername,
}: {
  bundle: ProfileBundle | null;
  signedIn?: boolean;
  ownUsername?: string;
}) {
  const p = bundle?.profile;
  const profileHref = signedIn && ownUsername ? `/u/${ownUsername}` : `/u/${OWNER_USERNAME}`;
  const verified = bundle ? bundle.proofs.filter((pr) => pr.verification.status === "verified").length : 0;
  return (
    <div className="mx-auto w-full max-w-[560px] px-4 pb-16">
      <div className="mt-6 rounded-3xl p-6" style={panel}>
        <p className="mono text-[11px] tracking-[0.18em]" style={{ color: "var(--accent)" }}>
          ARCHIV — YOUR LEARNING, ARCHIVED
        </p>
        <h1 className="serif mt-3 text-[32px] leading-[1.1] font-semibold">Your learning, archived.</h1>
        <p className="mt-3 text-[14px] leading-relaxed" style={{ color: "var(--muted)" }}>
          One small proof at a time. Archiv turns what you learn every day into a permanent, organised proof
          profile — folders, not feeds. No streaks, no noise. Every proof names the source it was checked against.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href={profileHref} className="btn fill w-full">
            {signedIn ? "Open your profile" : "View Subash's profile"} <ArrowRight size={15} />
          </Link>
          {!signedIn && (
            <>
              <Link href="/signin" className="btn w-full">
                <LogIn size={15} /> Sign in
              </Link>
              <p className="mono mt-1 text-center text-[10px]" style={{ color: "var(--muted-2)" }}>
                email link · no password
              </p>
            </>
          )}
        </div>
      </div>

      {p && bundle && (
        <Link href={profileHref} className="mt-4 block rounded-3xl p-5" style={panel}>
          <div className="flex items-center gap-3">
            {p.avatarUrl ? (
              <img src={p.avatarUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
            ) : (
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold"
                style={{ background: "var(--accent)", color: "#fff" }}
              >
                {p.name.charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{p.name}</p>
              <p className="truncate text-[12px]" style={{ color: "var(--muted)" }}>
                @{p.username}
                {p.bio ? ` · ${p.bio}` : ""}
              </p>
            </div>
            <ArrowRight size={16} className="ml-auto shrink-0" style={{ color: "var(--muted)" }} />
          </div>
          <p className="mt-4 text-[13px]" style={{ color: "var(--muted)" }}>
            {bundle.folders.length} folder{bundle.folders.length === 1 ? "" : "s"} · {bundle.proofs.length} proof
            {bundle.proofs.length === 1 ? "" : "s"} · {verified} verified
            {p.goalTitle ? ` · ${p.goalTitle} — ${Math.round(p.goalProgress)}%` : ""}
          </p>
        </Link>
      )}

      <div className="mt-4 grid gap-3">
        <div className="rounded-3xl p-5" style={panel}>
          <FolderOpen size={20} style={{ color: "var(--accent)" }} />
          <p className="mt-2 text-[15px] font-semibold">Proof, not posts</p>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Folders of what you&apos;re learning, with a card for every proof. Nothing scrolls away.
          </p>
        </div>
        <div className="rounded-3xl p-5" style={panel}>
          <ShieldCheck size={20} style={{ color: "var(--accent)" }} />
          <p className="mt-2 text-[15px] font-semibold">Verified, not claimed</p>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            GitHub, LeetCode and certificate checks name the source. The rest stays honestly self-attested.
          </p>
        </div>
        <div className="rounded-3xl p-5" style={panel}>
          <Share2 size={20} style={{ color: "var(--accent)" }} />
          <p className="mt-2 text-[15px] font-semibold">Shareable</p>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            One tap turns a proof or your whole profile into a card for LinkedIn, with a QR back to the live
            profile.
          </p>
        </div>
      </div>

      <p className="mt-6 text-center text-[12px]" style={{ color: "var(--muted-2)" }}>
        Archiv — built by Subash MK
      </p>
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
      <LandingPage bundle={bundle} signedIn ownUsername={bundle.profile.username} />
    </>
  );
}
