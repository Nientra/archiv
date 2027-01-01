"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, Home } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Archivv route error:", error);
  }, [error]);

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <main className="mx-auto flex min-h-[70vh] max-w-[560px] flex-col items-center justify-center px-4 pb-24 pt-10 text-center">
        <span
          className="mono rounded-full border px-3 py-1 text-[11px] font-semibold"
          style={{ borderColor: "#fecdd3", background: "#fff1f2", color: "#be123c" }}
        >
          Something went wrong
        </span>
        <h1 className="mt-5 text-[32px] font-bold tracking-[-0.03em]">
          We hit an unexpected snag.
        </h1>
        <p className="mt-2.5 max-w-[44ch] text-[14.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
          Your saved proofs are safe. Try reloading this view, or head back to the home page.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <button type="button" onClick={reset} className="btn fill">
            <RotateCcw size={14} /> Try again
          </button>
          <Link href="/" className="btn">
            <Home size={14} /> Go home
          </Link>
        </div>
      </main>
    </>
  );
}
