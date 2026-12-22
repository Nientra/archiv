"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Mail, ShieldCheck } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { backendName } from "@/lib/store";
import { signInWithEmail } from "@/lib/supabase";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const demo = backendName() === "demo";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signInWithEmail(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar back="/" title="Sign in" right={<ThemeToggle />} />
      <div className="mx-4 mt-6">
        <div className="card p-5">
          <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
          <h1 className="serif mt-3 text-2xl font-semibold">Sign in to Archiv</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            One email link, no password. Your profile is created the first time you sign in, and only you can write to
            it.
          </p>

          {demo ? (
            <div className="mt-4 rounded-xl px-3 py-3 text-[12px] leading-relaxed" style={{ background: "var(--panel-2)", color: "var(--muted)" }}>
              This copy of Archiv is running without a Supabase project, so it saves to this browser only. Add
              <span className="mono"> NEXT_PUBLIC_SUPABASE_URL </span> and
              <span className="mono"> NEXT_PUBLIC_SUPABASE_ANON_KEY </span> to switch on real accounts.
              <Link href="/" className="mt-3 block font-semibold" style={{ color: "var(--accent-deep)" }}>
                <ArrowLeft size={12} className="inline" /> Back to the demo profile
              </Link>
            </div>
          ) : sent ? (
            <div className="mt-4 rounded-xl px-3 py-3 text-[12px] leading-relaxed" style={{ background: "var(--sage-bg)", color: "var(--sage-ink)" }}>
              Check <b>{email}</b> for the sign-in link. Open it on this device and you land back here, signed in.
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4">
              <label className="label">Email</label>
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                <Mail size={14} style={{ color: "var(--muted-2)" }} />
                <input
                  className="w-full bg-transparent text-[13px] outline-none"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>
              {error && (
                <p className="mt-2 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                  {error}
                </p>
              )}
              <button type="submit" className="btn fill mt-4 w-full" disabled={busy}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                Send the link
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
