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
  // ?next=/u/name — the page that sent someone here. Only same-site paths.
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
      <div className="mx-auto mt-6 max-w-[560px] px-4">
        <div className="card p-5">
          <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
          <h1 className="serif mt-3 text-2xl font-semibold">Sign in to Archivv</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: "var(--muted)" }}>
            One field for your username or email, one for your password. Only you can write to your profile.
          </p>

          {demo ? (
            <div className="mt-4 rounded-xl px-3 py-3 text-[12px] leading-relaxed" style={{ background: "var(--panel-2)", color: "var(--muted)" }}>
              This copy of Archivv is running without a Supabase project, so it saves to this browser only. Add
              <span className="mono"> NEXT_PUBLIC_SUPABASE_URL </span> and
              <span className="mono"> NEXT_PUBLIC_SUPABASE_ANON_KEY </span> to switch on real accounts.
              <Link href="/" className="mt-3 block font-semibold" style={{ color: "var(--accent-deep)" }}>
                <ArrowLeft size={12} className="inline" /> Back to the demo profile
              </Link>
            </div>
          ) : (
            <>
              {mode === "password" ? (
                <form onSubmit={submitPassword} className="mt-4">
                  <label className="label">Username or email</label>
                  <div className="mt-1.5 flex items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                    <User size={14} style={{ color: "var(--muted-2)" }} />
                    <input
                      className="w-full bg-transparent text-[13px] outline-none"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="subashmk or you@example.com"
                      autoComplete="username"
                      autoFocus
                    />
                  </div>
                  <label className="label mt-3 block">Password</label>
                  <div className="mt-1.5 flex items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                    <input
                      className="w-full bg-transparent text-[13px] outline-none"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your password"
                      autoComplete="current-password"
                    />
                  </div>
                  {error && (
                    <p className="mt-2 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                      {error}
                    </p>
                  )}
                  <button type="submit" className="btn fill mt-4 w-full" disabled={busy}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                    Sign in
                  </button>
                  <div className="mt-3 flex items-center justify-between text-[11.5px]">
                    <Link href="/reset" style={{ color: "var(--muted)" }}>
                      Forgot your password?
                    </Link>
                    <Link href="/signup" className="font-semibold" style={{ color: "var(--accent-deep)" }}>
                      Create an account
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("link");
                      setError("");
                    }}
                    className="mt-3 w-full text-center text-[11.5px] underline-offset-2 hover:underline"
                    style={{ color: "var(--muted)" }}
                  >
                    No password? Email me a sign-in link instead
                  </button>
                </form>
              ) : sent ? (
                <div className="mt-4 rounded-xl px-3 py-3 text-[12px] leading-relaxed" style={{ background: "var(--sage-bg)", color: "var(--sage-ink)" }}>
                  Check <b>{email}</b> for the sign-in link. Open it on this device and you land back here, signed in.
                </div>
              ) : (
                <form onSubmit={submitLink} className="mt-4">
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
                  <div className="mt-3 flex items-center justify-between text-[11.5px]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("password");
                        setError("");
                      }}
                      style={{ color: "var(--muted)" }}
                    >
                      Back to password
                    </button>
                    <Link href="/signup" className="font-semibold" style={{ color: "var(--accent-deep)" }}>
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
