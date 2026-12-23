"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { requestPasswordReset } from "@/lib/auth-client";

export default function ResetPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordReset(email.trim());
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar back="/signin" title="Reset password" right={<ThemeToggle />} />
      <div className="mx-auto mt-6 max-w-[560px] px-4">
        <div className="card p-5">
          <Mail size={22} style={{ color: "var(--accent)" }} />
          <h1 className="serif mt-3 text-2xl font-semibold">Reset your password</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Type your email, or your username if you signed up with one. We send the link to the address on your
            account. Open it on this device and you can set a new password.
          </p>

          {done ? (
            <div className="mt-4 rounded-xl px-3 py-3 text-[12px] leading-relaxed" style={{ background: "var(--sage-bg)", color: "var(--sage-ink)" }}>
              If that account exists, a reset link is on its way to its email.
              <Link href="/signin" className="mt-3 block font-semibold" style={{ color: "var(--accent-deep)" }}>
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4">
              <label className="label">Email or username</label>
              <input
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-[13px] outline-none"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com or yourhandle"
                autoComplete="username"
              />
              {error && (
                <p className="mt-2 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                  {error}
                </p>
              )}
              <button type="submit" className="btn fill mt-4 w-full" disabled={busy}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                Send the reset link
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
