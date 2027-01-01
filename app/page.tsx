"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  ArrowUpRight,
  Camera,
  Check,
  Download,
  FolderOpen,
  Loader2,
  Pin,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { DailyCheckIn } from "@/components/DailyCheckIn";
import { supabase } from "@/lib/supabase";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { ProfileBundle } from "@/lib/types";

function BentoPreview() {
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-label="Sample portfolio tiles">
      {/* Main verified proof tile */}
      <div
        className="rounded-3xl border p-5 sm:col-span-2"
        style={{
          borderColor: "var(--line)",
          background: "var(--panel)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
            style={{ background: "#fef3c7", color: "#b45309" }}
          >
            <Pin size={10} /> Pinned
          </span>
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
            style={{ background: "#dcfce7", color: "#15803d" }}
          >
            <Check size={11} strokeWidth={3} /> Verified · GitHub
          </span>
        </div>
        <h3 className="mt-4 text-[19px] font-bold tracking-tight" style={{ color: "var(--text)" }}>
          REST API with rate limiting
        </h3>
        <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
          JWT auth, sliding-window throttling, and automated tests — checked directly against the public repo.
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: "#e0f2fe", color: "#0369a1" }}>
            Next.js
          </span>
          <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: "#eff6ff", color: "#1d4ed8" }}>
            TypeScript
          </span>
          <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: "#ffedd5", color: "#c2410c" }}>
            PostgreSQL
          </span>
        </div>
      </div>

      {/* Playful cobalt stat tile */}
      <div
        className="flex flex-col justify-between rounded-3xl p-5 text-white"
        style={{ background: "#2563eb", boxShadow: "0 10px 24px -10px rgba(37,99,235,0.55)" }}
      >
        <span className="text-[12px] font-medium text-blue-100">Checked weekly</span>
        <div className="mt-4">
          <p className="text-[32px] font-extrabold leading-none tracking-tight">100%</p>
          <p className="mt-1 text-[12.5px] text-blue-100">Real fetched sources</p>
        </div>
      </div>

      {/* Warm mint habit tile */}
      <div
        className="flex flex-col justify-between rounded-3xl border p-5"
        style={{ borderColor: "#bbf7d0", background: "#dcfce7", color: "#14532d" }}
      >
        <span className="text-[12px] font-semibold text-green-800">Folders, not feeds</span>
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[16px] font-bold leading-snug">/u/yourname</p>
          <ArrowUpRight size={18} />
        </div>
      </div>
    </div>
  );
}

function LandingPage({
  bundle,
  signedIn = false,
  onRefresh,
}: {
  bundle: ProfileBundle | null;
  signedIn?: boolean;
  onRefresh?: () => Promise<void> | void;
}) {
  const ownProfileHref = bundle?.profile.username ? `/u/${bundle.profile.username}` : "/explore";

  return (
    <div className="mx-auto w-full max-w-[1120px] space-y-8 px-4 pb-20 pt-8 lg:pt-12">
      {signedIn && bundle && (
        <div className="space-y-3">
          <DailyCheckIn bundle={bundle} onLogged={onRefresh} />
          <div className="flex flex-wrap gap-2">
            <Link href={ownProfileHref} className="btn small fill">
              Open profile
            </Link>
            <Link href="/manage" className="btn small">
              Manage proofs
            </Link>
            <Link href="/explore" className="btn small">
              Explore
            </Link>
          </div>
        </div>
      )}

      {/* Bright Bento Hero */}
      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.95fr] lg:items-center">
        <div>
          <h1
            className="text-[40px] font-extrabold leading-[1.06] tracking-[-0.035em] sm:text-[52px]"
            style={{ color: "var(--text)" }}
          >
            Your learning, organized as real proof.
          </h1>
          <p className="mt-4 max-w-[46ch] text-[16px] leading-[1.6]" style={{ color: "var(--muted)" }}>
            Collect projects, demos, and milestones in clean folders. Archivv checks GitHub, LeetCode, and live links on the server — and lets you pick a layout that fits your style.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {signedIn ? (
              <>
                <Link href="/add" className="btn fill px-6">
                  Add proof
                </Link>
                <Link href="/explore" className="btn px-6">
                  Explore proofs
                </Link>
              </>
            ) : (
              <>
                <Link href="/signup" className="btn fill px-6">
                  Create your Archivv
                </Link>
                <Link href="/explore" className="btn px-6">
                  Explore proofs
                </Link>
              </>
            )}
          </div>

          {!signedIn && (
            <p className="mt-4 text-[13px]" style={{ color: "var(--muted)" }}>
              Already have an account?{" "}
              <Link href="/signin" className="font-semibold underline underline-offset-4" style={{ color: "var(--accent)" }}>
                Sign in
              </Link>
            </p>
          )}
        </div>

        <BentoPreview />
      </section>

      {/* Playful Bento Highlights */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card rounded-3xl p-5">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{ background: "#e0f2fe", color: "#0369a1" }}
          >
            <FolderOpen size={19} />
          </span>
          <h2 className="mt-3.5 text-[15.5px] font-bold">Folders &amp; sections</h2>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Sort work your way and pin your best proof to the top.
          </p>
        </div>

        <div className="card rounded-3xl p-5">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{ background: "#dcfce7", color: "#15803d" }}
          >
            <ShieldCheck size={19} />
          </span>
          <h2 className="mt-3.5 text-[15.5px] font-bold">Honest badges</h2>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Verified means fetched from a real source. Otherwise it says self-attested.
          </p>
        </div>

        <div className="card rounded-3xl p-5">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{ background: "#fef3c7", color: "#b45309" }}
          >
            <Camera size={19} />
          </span>
          <h2 className="mt-3.5 text-[15.5px] font-bold">Fast capture</h2>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Snap a photo, paste a screenshot, or embed YouTube and Loom demos.
          </p>
        </div>

        <div className="card rounded-3xl p-5">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{ background: "#ffedd5", color: "#c2410c" }}
          >
            <Share2 size={19} />
          </span>
          <h2 className="mt-3.5 text-[15.5px] font-bold">6 portfolio styles</h2>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Classic, Midnight, Minimal, Editorial, Bento, or your own Custom widgets.
          </p>
        </div>
      </section>

      {/* Clean bottom bar */}
      <footer
        className="flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-[13px]"
        style={{ borderColor: "var(--line)", color: "var(--muted)" }}
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold" style={{ color: "var(--text)" }}>Archivv</span>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <Link href="/terms" className="hover:underline">Terms</Link>
        </div>
        <span className="inline-flex items-center gap-1.5">
          <Download size={13} /> Export JSON, Markdown, or PDF anytime
        </span>
      </footer>
    </div>
  );
}

export default function HomePage() {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!session.userId) return;
    let alive = true;
    supabase?.auth
      .getUser()
      .then(({ data }) => {
        const meta = data.user?.user_metadata as
          | { needs_onboarding?: boolean; needs_recovery_email?: boolean }
          | undefined;
        if (alive && (meta?.needs_onboarding || meta?.needs_recovery_email)) {
          router.replace("/onboarding");
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [session.userId, router]);

  const { bundle, refresh } = useBundle(
    null,
    session.userId,
    session.ready && Boolean(session.userId),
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

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <LandingPage
        bundle={session.userId ? bundle : null}
        signedIn={Boolean(session.userId)}
        onRefresh={refresh}
      />
    </>
  );
}
