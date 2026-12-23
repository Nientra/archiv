"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, ShieldCheck, X } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { createAccount, passwordSignIn } from "@/lib/auth-client";

/**
 * Sign-up is one screen: email, password, confirm. No email-confirmation hop —
 * the account is confirmed at creation, so a successful submit signs the person
 * in and sends them to onboarding, where they pick their handle and look.
 */
export default function SignUpPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const longEnough = password.length >= 8;
  const matches = password.length > 0 && password === confirm;
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  const canSubmit = emailOk && longEnough && matches && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!emailOk) {
      setError("That email does not look right.");
      return;
    }
    if (!longEnough) {
      setError("Passwords need at least 8 characters.");
      return;
    }
    if (!matches) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const clean = email.trim().toLowerCase();
      await createAccount(clean, password);
      await passwordSignIn(clean, password);
      router.replace("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account.");
      setBusy(false);
    }
  }

  const rule = (ok: boolean, label: string) => (
    <span className="flex items-center gap-1.5" style={{ color: ok ? "var(--sage-ink)" : "var(--muted-2)" }}>
      {ok ? <Check size={12} /> : <X size={12} />}
      {label}
    </span>
  );

  return (
    <>
      <TopBar back="/signin" title="Create an account" right={<ThemeToggle />} />
      <div className="mx-auto mt-6 max-w-[560px] px-4">
        <div className="card p-5">
          <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
          <h1 className="serif mt-3 text-2xl font-semibold">Create your Archiv</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            An email and a password, and you are in. You pick your handle and your look on the next screen.
          </p>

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
            />
            <label className="label mt-3 block">Confirm password</label>
            <input
              className="mt-1.5 w-full rounded-xl border px-3 py-2 text-[13px] outline-none"
              style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Type it again"
              autoComplete="new-password"
            />

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px]">
              {rule(longEnough, "At least 8 characters")}
              {rule(matches, "Both passwords match")}
            </div>

            {error && (
              <p className="mt-3 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                {error}
              </p>
            )}
            <button type="submit" className="btn fill mt-4 w-full" disabled={!canSubmit}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              {busy ? "Creating your account…" : "Create account"}
            </button>
            <p className="mt-3 text-[11.5px]" style={{ color: "var(--muted)" }}>
              Already have one?{" "}
              <Link href="/signin" className="font-semibold" style={{ color: "var(--accent-deep)" }}>
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </>
  );
}
