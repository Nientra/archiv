"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, ShieldCheck, X } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { createAccount, passwordSignIn } from "@/lib/auth-client";

/**
 * Sign-up is one screen: email or username, password, confirm. No confirmation
 * hop — a successful submit signs the person in and sends them straight to
 * onboarding to pick their look.
 */
export default function SignUpPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "username">("email");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const longEnough = password.length >= 8;
  const matches = password.length > 0 && password === confirm;
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  const usernameOk = /^[a-z0-9_]{3,20}$/.test(username.trim());
  const identityOk = mode === "email" ? emailOk : usernameOk;
  const canSubmit = identityOk && longEnough && matches && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (mode === "email" && !emailOk) {
      setError("That email does not look right.");
      return;
    }
    if (mode === "username" && !usernameOk) {
      setError("Usernames are 3 to 20 letters, numbers or underscores.");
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
      const identity =
        mode === "email"
          ? { email: email.trim().toLowerCase() }
          : { username: username.trim().toLowerCase() };
      const made = await createAccount(identity, password);
      await passwordSignIn(identity.email ?? made.username, password);
      router.replace("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account.");
      setBusy(false);
    }
  }

  const rule = (ok: boolean, label: string) => (
    <span className="flex items-center gap-1.5 font-medium" style={{ color: ok ? "#15803d" : "var(--muted)" }}>
      {ok ? <Check size={13} strokeWidth={2.6} /> : <X size={13} />}
      {label}
    </span>
  );

  return (
    <>
      <TopBar back="/signin" title="Sign in" right={<ThemeToggle />} />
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
          <h1 className="mt-4 text-[28px] font-bold tracking-[-0.03em]">Create your Archivv</h1>
          <p className="mt-1.5 text-[14px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Start with email or a username. You go straight to setup — no waiting for confirmation links.
          </p>

          <form onSubmit={submit} className="mt-5">
            <div className="mb-4 flex rounded-2xl p-1" style={{ background: "var(--panel-2)" }}>
              {(["email", "username"] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className="flex-1 rounded-xl py-2 text-[13px] font-semibold transition"
                    style={{
                      background: active ? "var(--panel)" : "transparent",
                      color: active ? "var(--text)" : "var(--muted)",
                      boxShadow: active ? "0 1px 3px rgba(17,24,39,0.08)" : "none",
                    }}
                  >
                    {m === "email" ? "With email" : "With username"}
                  </button>
                );
              })}
            </div>

            {mode === "email" ? (
              <>
                <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                  Email
                </label>
                <input
                  className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                  style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </>
            ) : (
              <>
                <label className="text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
                  Username
                </label>
                <input
                  className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
                  style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="yourhandle"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
                <p className="mt-1.5 text-[12px]" style={{ color: "var(--muted)" }}>
                  Your link will be <span className="mono">/u/{username || "yourhandle"}</span>. Setup asks for a recovery email.
                </p>
              </>
            )}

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
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />

            <label className="mt-4 block text-[12.5px] font-semibold" style={{ color: "var(--text-soft)" }}>
              Confirm password
            </label>
            <input
              className="mt-1.5 w-full rounded-2xl border px-3.5 py-2.5 text-[14px] outline-none"
              style={{ borderColor: "var(--line-2)", background: "var(--panel-2)", color: "var(--text)" }}
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Type it again"
              autoComplete="new-password"
            />

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
              {rule(longEnough, "8+ characters")}
              {rule(matches, "Passwords match")}
            </div>

            {error && (
              <p className="mt-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium" style={{ background: "#fff1f2", color: "#be123c" }}>
                {error}
              </p>
            )}

            <button type="submit" className="btn fill mt-5 w-full py-2.5 text-[14px]" disabled={!canSubmit}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              {busy ? "Creating your account…" : "Create account"}
            </button>

            <p className="mt-4 text-center text-[12.5px]" style={{ color: "var(--muted)" }}>
              Already have one?{" "}
              <Link href="/signin" className="font-semibold hover:underline" style={{ color: "var(--accent)" }}>
                Sign in
              </Link>
            </p>
            <p className="mt-2.5 text-center text-[11.5px]" style={{ color: "var(--muted-2)" }}>
              By creating an account you agree to our{" "}
              <Link href="/terms" className="underline">Terms</Link> and{" "}
              <Link href="/privacy" className="underline">Privacy Policy</Link>.
            </p>
          </form>
        </div>
      </div>
    </>
  );
}
