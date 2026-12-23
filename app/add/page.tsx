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
      <div className="flex items-end justify-between px-4 pt-4">
        <h1 className="serif text-[26px] font-semibold leading-tight">Add a proof</h1>
        <span className="mono text-[10px]" style={{ color: "var(--muted)" }}>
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
    </>
  );
}
