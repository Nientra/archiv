"use client";

import Link from "next/link";
import { ChevronRight, Loader2 } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { StatsBlock } from "@/components/StatsBlock";
import { useBundle, useSession } from "@/lib/useArchiv";

/**
 * The numbers page. The calendar that used to live here is gone: the same
 * facts read better as four figures, and the proofs themselves are one tap
 * away on the profile and in Explore.
 */
export default function DaysPage() {
  const session = useSession();
  const { bundle, loading } = useBundle(null, session.userId, session.ready && Boolean(session.userId));

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <div className="px-4 pt-4">
        <h1 className="serif text-[26px] font-semibold">Your numbers</h1>
        <p className="mt-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
          What you have archived so far.
        </p>

        {loading && !bundle ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        ) : (
          <>
            <div className="mt-3">
              <StatsBlock bundle={bundle} />
            </div>

            <Link
              href={bundle ? `/u/${bundle.profile.username}` : "/"}
              className="btn mt-4 w-full"
            >
              See the proofs <ChevronRight size={14} />
            </Link>
          </>
        )}
      </div>
    </>
  );
}
