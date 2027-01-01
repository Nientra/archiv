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
      <div className="mx-auto max-w-[1120px] px-4 pb-24 pt-6">
        <div
          className="mb-5 flex flex-wrap items-end justify-between gap-3 rounded-3xl border p-5 sm:p-6"
          style={{
            borderColor: "var(--line)",
            background:
              "radial-gradient(500px 200px at 92% 0%, rgba(99,102,241,0.16), transparent 65%), radial-gradient(420px 180px at 6% 100%, rgba(16,185,129,0.12), transparent 65%), var(--panel)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div>
            <p className="mono text-[10px] uppercase tracking-[0.18em]" style={{ color: "var(--accent)" }}>
              New proof entry
            </p>
            <h1 className="serif mt-1 text-[28px] font-bold leading-tight lg:text-[34px]">
              Capture what you built or learned
            </h1>
            <p className="mt-1 text-[13px]" style={{ color: "var(--muted)" }}>
              Paste a GitHub repo, LeetCode profile, YouTube/Loom demo, or snap a photo — live preview updates as you type.
            </p>
          </div>
          <span className="chip neutral mono">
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
