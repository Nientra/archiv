"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Mail, ShieldCheck, User } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { backendName } from "@/lib/store";
import { signInWithEmail } from "@/lib/supabase";
import { passwordSignIn } from "@/lib/auth-client";

type Mode = "password" | "link";

export default function SignInPage() {
  const [mode, setMode] = useState<Mode>("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [next, setNext] = useState<string | null>(null);
  const demo = backendName() === "demo";

  useEffect(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get("next");
      setNext(raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : null);
    } catch {
      setNext(null);
    }
  }, []);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await passwordSignIn(identifier.trim(), password);
      window.location.href = next ?? "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wrong username or password.");
      setBusy(false);
    }
  }

  async function submitLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signInWithEmail(email.trim(), next ?? undefined);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar back={next ?? "/"} title={next ? "Back" : "Home"} right={<ThemeToggle />} />
      <div className="mx-auto mt-8 max-w-[460px] px-4 pb-20">
        <div
          className="rounded-3xl border p-6 sm:p-7"
          style={{ borderColor: "var(--line)", background: "var(--panel)", boxShadow: "var(--shadow-card)" }}
        >
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl"
            style={{ background: "#eff6ff", color: "var(--accent)" }}
          >
            <ShieldCheck size={22} />
          </span>
          <h1 className="mt-4 text-[28px] font-bold tracking-[-0.03em]">Sign in to Archivv</h1>
          <p className="mt-1.5 text-[14px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Use your username or email and password to manage your portfolio.
          </p>

          {demo ? (
            <div className="mt-5 rounded-2xl px-4 py-3.5 text-[13px] leading-relaxed" style={{ background: "var(--panel-2)", color: "var(--muted)" }}>
              This copy of Archivv is running without a Supabase project, so it saves to this browser only. Add{" "}
              <span className="mono">NEXT_PUBLIC_SUPABASE_URL</span> and{" "}
              <span className="mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> to switch on real accounts.
              <Link href="/" className="mt-3 block font-semibold hover:underline" style={{ color: "var(--accent)" }}>
                <ArrowLeft size={13} className="inline" /> Back home
              </Link>
            </div>
          ) : (
            <>
              {mode === "password" ? (
                <form onSubmit={submitPassword} className="mt-5">
                  <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                    Username or email
                  </label>
                  <div
                    className="mt-1.5 flex items-center gap-2 rounded-2xl border px-3.5 py-2.5"
                    style={{ borderColor: "var(--line-2)", background: "var(--panel-2)" }}
                  >
                    <User size={15} style={{ color: "var(--muted)" }} />
                    <input
                      className="w-full bg-transparent text-[14px] outline-none"
                      style={{ color: "var(--text)" }}
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="yourhandle or you@example.com"
                      autoComplete="username"
                      autoFocus
                    />
                  </div>
                  <label className="mt-4 block text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                    Password
                  </label>
                  <input
                    className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                    style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    autoComplete="current-password"
                  />
                  {error && (
                    <p className="mt-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium" style={{ background: "#fff1f2", color: "#be123c" }}>
                      {error}
                    </p>
                  )}
                  <button type="submit" className="btn fill mt-5 w-full py-2.5 text-[14px]" disabled={busy}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                    Sign in
                  </button>
                  <div className="mt-4 flex items-center justify-between text-[12.5px]">
                    <Link href="/reset" className="hover:underline" style={{ color: "var(--muted)" }}>
                      Forgot password?
                    </Link>
                    <Link href="/signup" className="font-semibold hover:underline" style={{ color: "var(--accent)" }}>
                      Create an account
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("link");
                      setError("");
                    }}
                    className="mt-3.5 w-full text-center text-[12px] underline-offset-2 hover:underline"
                    style={{ color: "var(--muted)" }}
                  >
                    Email me a sign-in link instead
                  </button>
                </form>
              ) : sent ? (
                <div className="mt-5 rounded-2xl px-4 py-3.5 text-[13.5px] leading-relaxed" style={{ background: "#dcfce7", color: "#15803d" }}>
                  Check <b>{email}</b> for the sign-in link. Open it on this device to land back here signed in.
                </div>
              ) : (
                <form onSubmit={submitLink} className="mt-5">
                  <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                    Email
                  </label>
                  <div
                    className="mt-1.5 flex items-center gap-2 rounded-2xl border px-3.5 py-2.5"
                    style={{ borderColor: "var(--line-2)", background: "var(--panel-2)" }}
                  >
                    <Mail size={15} style={{ color: "var(--muted)" }} />
                    <input
                      className="w-full bg-transparent text-[14px] outline-none"
                      style={{ color: "var(--text)" }}
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>
                  {error && (
                    <p className="mt-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium" style={{ background: "#fff1f2", color: "#be123c" }}>
                      {error}
                    </p>
                  )}
                  <button type="submit" className="btn fill mt-5 w-full py-2.5 text-[14px]" disabled={busy}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                    Send the link
                  </button>
                  <div className="mt-4 flex items-center justify-between text-[12.5px]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("password");
                        setError("");
                      }}
                      className="hover:underline"
                      style={{ color: "var(--muted)" }}
                    >
                      Back to password
                    </button>
                    <Link href="/signup" className="font-semibold hover:underline" style={{ color: "var(--accent)" }}>
                      Create an account
                    </Link>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
