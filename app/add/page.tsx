"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { AddProofForm } from "@/components/AddProofForm";
import { useBundle, useSession } from "@/lib/useArchiv";
import { backendName } from "@/lib/store";

export default function AddPage() {
  const session = useSession();
  const { bundle, loading, refresh } = useBundle(null, session.userId, session.ready && Boolean(session.userId));

  if (backendName() === "supabase" && session.ready && !session.userId) {
    return (
      <>
        <TopBar right={<ThemeToggle />} />
        <div className="mx-4 mt-12 text-center">
          <p className="text-[20px] font-semibold">Sign in to add a proof</p>
          <Link href="/signin?next=%2Fadd" className="btn fill mt-4">
            Sign in
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      {/* Start directly inside the task — zero decorative gradient banner */}
      <div className="mx-auto max-w-[1080px] px-5 pb-24 pt-8 sm:px-6">
        <div className="mb-6 flex items-baseline justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--line)" }}>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">New proof</h1>
          <span className="mono text-[12px]" style={{ color: "var(--muted)" }}>
            {new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
          </span>
        </div>

        {loading && !bundle ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        ) : session.userId ? (
          <AddProofForm
            userId={session.userId}
            folders={bundle?.folders ?? []}
            sections={bundle?.sections ?? []}
            onFoldersChanged={refresh}
          />
        ) : null}
      </div>
    </>
  );
}
