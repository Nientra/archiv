"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { createAccount } from "@/lib/auth-client";

export default function SignUpPage() {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createAccount(email.trim(), username.trim().toLowerCase(), password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar back="/signin" title="Create an account" right={<ThemeToggle />} />
      <div className="mx-auto mt-6 max-w-[560px] px-4">
        <div className="card p-5">
          <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
          <h1 className="serif mt-3 text-2xl font-semibold">Create your Archiv</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Pick a username and a password. We send one email to confirm the address; after that you can sign in with
            either your username or your email.
          </p>

          {done ? (
            <div className="mt-4 rounded-xl px-3 py-3 text-[12px] leading-relaxed" style={{ background: "var(--sage-bg)", color: "var(--sage-ink)" }}>
              If that address can be used, a confirmation link is on its way. Open it, then sign in with your username
              and password.
              <Link href="/signin" className="mt-3 block font-semibold" style={{ color: "var(--accent-deep)" }}>
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4">
              <label className="label">Email</label>
              <input
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-[13px] outline-none"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
              <label className="label mt-3 block">Username</label>
              <input
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-[13px] outline-none"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="mksubash"
                autoComplete="username"
                minLength={3}
                maxLength={20}
              />
              <p className="mt-1 text-[11px]" style={{ color: "var(--muted-2)" }}>
                3 to 20 letters, numbers or underscores. This is your profile address: /u/{username || "username"}
              </p>
              <label className="label mt-3 block">Password</label>
              <input
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-[13px] outline-none"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                minLength={8}
              />
              {error && (
                <p className="mt-2 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                  {error}
                </p>
              )}
              <button type="submit" className="btn fill mt-4 w-full" disabled={busy}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                Create account
              </button>
              <p className="mt-3 text-[11.5px]" style={{ color: "var(--muted)" }}>
                Already have one?{" "}
                <Link href="/signin" className="font-semibold" style={{ color: "var(--accent-deep)" }}>
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
