"use client";

import Link from "next/link";
import { Loader2, LogIn, ShieldCheck } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ProfileView } from "@/components/ProfileView";
import { backendName } from "@/lib/store";
import { useBundle, useSession } from "@/lib/useArchiv";

// The profile a logged-out visitor sees on the home page. Fixed on purpose:
// the Vercel env var was still pointing at a username that does not exist, so
// the preview silently fell back to the sign-in card.
const OWNER_USERNAME = "subashmk";

export default function HomePage() {
  const session = useSession();
  const { bundle, loading, error, refresh } = useBundle(
    null,
    session.userId,
    session.ready && Boolean(session.userId),
  );
  // Public preview for logged-out visitors (Supabase only). This loads the
  // same public bundle /u/[owner] serves, so only public proofs can ever
  // render here — private proofs stay hidden by the bundle query itself.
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

  if (!session.userId && backendName() === "supabase") {
    if (preview.loading && !preview.bundle) {
      return (
        <>
          <TopBar right={<ThemeToggle />} />
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        </>
      );
    }

    if (preview.bundle) {
      return (
        <>
          <TopBar right={<ThemeToggle />} />
          <ProfileView
            bundle={preview.bundle}
            isOwner={false}
            viewerId={null}
            onChange={preview.refresh}
            publicPreview
          />
        </>
      );
    }

    // No public owner profile exists yet — keep the sign-in card as fallback.
    return (
      <>
        <TopBar right={<ThemeToggle />} />
        <div className="mx-4 mt-8 rounded-3xl border p-6" style={{ borderColor: "var(--line)", background: "var(--panel)" }}>
          <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
          <h1 className="serif mt-3 text-2xl font-semibold">Your proof profile</h1>
          <p className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Folders of what you are learning, proofs that name the source they were checked against, and a clear
            line between what was fetched and what only you can attest.
          </p>
          <Link href="/signin" className="btn fill mt-5 w-full">
            <LogIn size={15} /> Sign in
          </Link>
          <p className="mono mt-3 text-center text-[10px]" style={{ color: "var(--muted-2)" }}>
            email link · no password
          </p>
        </div>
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

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <ProfileView bundle={bundle} isOwner viewerId={session.userId} onChange={refresh} />
    </>
  );
}
