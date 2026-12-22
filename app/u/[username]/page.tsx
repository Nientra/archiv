"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ProfileView } from "@/components/ProfileView";
import { useBundle, useSession } from "@/lib/useArchiv";

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username ?? "").toLowerCase();
  const session = useSession();
  const { bundle, loading, error, refresh } = useBundle(username, session.userId, session.ready);

  const isOwner = Boolean(bundle && session.userId && bundle.profile.id === session.userId);

  // Before the session resolves there is no bundle yet, but that is not
  // "this profile does not exist" - keep the spinner up until we know.
  if (!session.ready || (loading && !bundle)) {
    return (
      <>
        <TopBar back="/" title="Profile" right={<ThemeToggle />} />
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
        </div>
      </>
    );
  }

  if (!bundle) {
    return (
      <>
        <TopBar back="/" title="Profile" right={<ThemeToggle />} />
        <div className="mx-4 mt-10 text-center">
          <p className="serif text-2xl font-semibold">@{username} is not on Archiv</p>
          <p className="mt-2 text-[12.5px]" style={{ color: "var(--muted)" }}>
            {error || "No profile with that username. Check the link, or claim it."}
          </p>
          <Link href="/" className="btn mt-5">
            Go to your profile
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar back={isOwner ? "/" : undefined} title={isOwner ? "Your profile" : "Profile"} right={<ThemeToggle />} />
      <ProfileView bundle={bundle} isOwner={isOwner} viewerId={session.userId} onChange={refresh} />
    </>
  );
}
