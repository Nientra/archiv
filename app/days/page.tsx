"use client";

import Link from "next/link";
import { ChevronRight, Loader2 } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ActivityHeatmap } from "@/components/ActivityHeatmap";
import { StatsBlock } from "@/components/StatsBlock";
import { useBundle, useSession } from "@/lib/useArchiv";

export default function DaysPage() {
  const session = useSession();
  const { bundle, loading } = useBundle(null, session.userId, session.ready && Boolean(session.userId));

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <div className="mx-auto max-w-[760px] space-y-5 px-4 pb-24 pt-6">
        <div>
          <p className="mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
            Activity
          </p>
          <h1 className="serif mt-1 text-[28px] font-semibold lg:text-[34px]">Your numbers</h1>
          <p className="mt-1 text-[13px]" style={{ color: "var(--muted)" }}>
            What you have archived so far.
          </p>
        </div>

        {loading && !bundle ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        ) : (
          <>
            <StatsBlock bundle={bundle} />
            {bundle && <ActivityHeatmap proofs={bundle.proofs} weeklyGoal={bundle.profile.weeklyGoal ?? 3} />}
            <Link
              href={bundle ? `/u/${bundle.profile.username}` : "/"}
              className="btn w-full"
            >
              See the proofs <ChevronRight size={14} />
            </Link>
          </>
        )}
      </div>
    </>
  );
}
