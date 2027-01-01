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
        <div className="mx-4 mt-8 text-center">
          <p className="serif text-xl font-semibold">Sign in to add a proof</p>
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
      <div className="mx-auto max-w-[780px] px-4 pb-20 pt-6">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
              New entry
            </p>
            <h1 className="serif mt-1 text-[28px] font-semibold leading-tight lg:text-[32px]">Add a proof</h1>
          </div>
          <span className="mono text-[11px]" style={{ color: "var(--muted)" }}>
            {new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
          </span>
        </div>

        <div className="card p-4 sm:p-6">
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
      </div>
    </>
  );
}
