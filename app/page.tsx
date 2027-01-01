"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  Download,
  FolderOpen,
  Layers,
  Loader2,
  LogIn,
  Share2,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { DailyCheckIn } from "@/components/DailyCheckIn";
import { supabase } from "@/lib/supabase";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { ProfileBundle } from "@/lib/types";

const panel = {
  border: "1px solid var(--line)",
  background: "var(--panel)",
  boxShadow: "var(--shadow-card)",
} as const;

function ProductHeroShowcase() {
  return (
    <div
      className="relative overflow-hidden rounded-3xl border p-6"
      style={{
        borderColor: "var(--line)",
        background:
          "radial-gradient(500px 260px at 90% 10%, rgba(99,102,241,0.18), transparent 65%), radial-gradient(420px 240px at 10% 90%, rgba(16,185,129,0.14), transparent 65%), var(--panel)",
        boxShadow: "var(--shadow-card)",
      }}
      aria-label="Example verified proof card"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--muted)" }}>
          Example proof
        </span>
        <span className="badge verified">
          <CheckCircle2 size={10} /> Verified <span className="src">GitHub</span>
        </span>
      </div>

      <h3 className="serif mt-4 text-[21px] font-bold leading-snug">
        Built a REST API with rate limiting
      </h3>
      <p className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--text-soft)" }}>
        Implemented JWT auth, token-bucket throttling, and automated tests. Checked directly against the public repo &amp; latest commit.
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <span className="chip neutral">Next.js</span>
        <span className="chip neutral">TypeScript</span>
        <span className="chip neutral">PostgreSQL</span>
      </div>

      <div
        className="mt-5 space-y-1.5 rounded-2xl border p-3.5 text-[12px]"
        style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
      >
        <p style={{ color: "var(--text-soft)" }}>
          <strong className="mono text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>
            What went wrong:{" "}
          </strong>
          In-memory counters reset on serverless cold starts.
        </p>
        <p style={{ color: "var(--text-soft)" }}>
          <strong className="mono text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>
            What I learned:{" "}
          </strong>
          Moved rate limits to a shared store with sliding windows.
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between text-[11px]" style={{ color: "var(--muted)" }}>
        <span className="mono">archivv/u/yourname</span>
        <span className="mono inline-flex items-center gap-1" style={{ color: "var(--sage-ink)" }}>
          <ShieldCheck size={12} /> Source checked
        </span>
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
    <div className="mx-auto w-full max-w-[1140px] space-y-8 px-4 pb-20 pt-5 lg:space-y-12 lg:pt-8">
      {/* Signed-in quick check-in */}
      {signedIn && bundle && (
        <div className="space-y-3">
          <DailyCheckIn bundle={bundle} onLogged={onRefresh} />
          <div className="flex flex-wrap gap-2">
            <Link href={ownProfileHref} className="btn small fill">
              <User size={13} /> Open my profile
            </Link>
            <Link href="/manage" className="btn small">
              <Layers size={13} /> Manage proofs
            </Link>
            <Link href="/explore" className="btn small">
              <Compass size={13} /> Explore
            </Link>
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.95fr] lg:items-center">
        <div className="space-y-5">
          <span className="chip inline-flex items-center gap-1.5">
            <Sparkles size={12} /> Personal learning portfolio
          </span>
          <h1 className="serif text-[36px] font-bold leading-[1.06] tracking-tight sm:text-[46px] lg:text-[54px]">
            Turn what you learn into proof people can verify.
          </h1>
          <p className="max-w-[52ch] text-[15px] leading-relaxed lg:text-[17px]" style={{ color: "var(--muted)" }}>
            Archivv organizes your projects, notes, demos, and milestones into clean folders — not a noisy feed. Every proof clearly shows what was verified server-side and what is self-attested.
          </p>

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center">
            {signedIn ? (
              <>
                <Link href="/add" className="btn fill w-full sm:w-auto sm:px-7">
                  Add a proof <ArrowRight size={15} />
                </Link>
                <Link href="/explore" className="btn w-full sm:w-auto sm:px-7">
                  <Compass size={15} /> Explore proofs
                </Link>
              </>
            ) : (
              <>
                <Link href="/signup" className="btn fill w-full sm:w-auto sm:px-7">
                  Create your Archivv <ArrowRight size={15} />
                </Link>
                <Link href="/explore" className="btn w-full sm:w-auto sm:px-7">
                  <Compass size={15} /> Explore proofs
                </Link>
              </>
            )}
          </div>

          {!signedIn && (
            <p className="text-[12.5px]" style={{ color: "var(--muted)" }}>
              Already have an account?{" "}
              <Link href="/signin" className="inline-flex items-center gap-1 font-semibold underline" style={{ color: "var(--accent-deep)" }}>
                <LogIn size={12} /> Sign in
              </Link>
            </p>
          )}
        </div>

        <ProductHeroShowcase />
      </section>

      {/* How it works */}
      <section className="space-y-4">
        <div className="text-center">
          <p className="mono text-[10px] uppercase tracking-[0.18em]" style={{ color: "var(--accent)" }}>
            How it works
          </p>
          <h2 className="serif mt-1.5 text-[26px] font-bold lg:text-[34px]">
            Three simple steps to real proof
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: Camera,
              title: "Capture in seconds",
              body: "Write one line, paste a GitHub, LeetCode, YouTube, or Loom link, drop a screenshot, or snap a photo on mobile.",
            },
            {
              step: "02",
              icon: ShieldCheck,
              title: "Verify honestly",
              body: "Archivv checks public sources server-side and marks dead links automatically. Unchecked notes stay clearly self-attested.",
            },
            {
              step: "03",
              icon: Share2,
              title: "Share one clean link",
              body: "Send /u/yourname on resumes and applications with folders, activity heatmap, QR share cards, and rich link previews.",
            },
          ].map(({ step, icon: Icon, title, body }) => (
            <div key={step} className="rounded-3xl p-6" style={panel}>
              <div className="flex items-center justify-between">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-2xl"
                  style={{ background: "var(--peach)", color: "var(--accent)" }}
                >
                  <Icon size={19} />
                </span>
                <span className="mono text-[11px] font-bold" style={{ color: "var(--muted-2)" }}>
                  {step}
                </span>
              </div>
              <h3 className="mt-4 text-[17px] font-bold">{title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Why Archivv */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl p-6" style={panel}>
          <FolderOpen size={21} style={{ color: "var(--accent)" }} />
          <p className="mt-3 text-[16px] font-bold">Folders, not feeds</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Organize your learning into folders you own. Nothing scrolls away or gets buried under algorithms.
          </p>
        </div>
        <div className="rounded-3xl p-6" style={panel}>
          <ShieldCheck size={21} style={{ color: "var(--sage)" }} />
          <p className="mt-3 text-[16px] font-bold">No fake gamification</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            No XP, coins, or guilt-tripping streaks. Just dated proofs, honest reflection prompts, and real progress.
          </p>
        </div>
        <div className="rounded-3xl p-6" style={panel}>
          <Download size={21} style={{ color: "var(--accent)" }} />
          <p className="mt-3 text-[16px] font-bold">You own your data</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Keep proofs private or public per item, and export everything as JSON, Markdown, or a print-ready PDF anytime.
          </p>
        </div>
      </section>

      {/* Final CTA */}
      {!signedIn && (
        <section
          className="rounded-3xl border p-8 text-center lg:p-10"
          style={{
            borderColor: "var(--line)",
            background:
              "radial-gradient(600px 240px at 50% 0%, rgba(99,102,241,0.16), transparent 65%), var(--panel)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <h2 className="serif text-[26px] font-bold lg:text-[34px]">
            Ready to build your proof portfolio?
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-[14px]" style={{ color: "var(--muted)" }}>
            Start private, verify what you can, and share when you’re ready.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn fill px-7">
              Get started free <ArrowRight size={15} />
            </Link>
            <Link href="/explore" className="btn px-7">
              Explore public proofs
            </Link>
          </div>
        </section>
      )}

      <footer className="border-t pt-6 text-center text-[12px]" style={{ borderColor: "var(--line)", color: "var(--muted-2)" }}>
        Archivv — personal learning portfolio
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
