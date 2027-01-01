import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";

export default function NotFound() {
  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <main className="mx-auto flex min-h-[70vh] max-w-[560px] flex-col items-center justify-center px-4 pb-24 pt-10 text-center">
        <span
          className="mono rounded-full border px-3 py-1 text-[11px] font-semibold"
          style={{ borderColor: "var(--line)", background: "var(--panel)", color: "var(--accent)" }}
        >
          404 · Not found
        </span>
        <h1 className="mt-5 text-[34px] font-bold tracking-[-0.03em]">
          This page isn’t in the archive.
        </h1>
        <p className="mt-2.5 max-w-[42ch] text-[14.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
          The profile, proof, or link may have been removed, made private, or typed slightly wrong.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <Link href="/" className="btn fill">
            <Home size={14} /> Go home
          </Link>
          <Link href="/explore" className="btn">
            <Compass size={14} /> Explore proofs
          </Link>
        </div>
      </main>
    </>
  );
}
