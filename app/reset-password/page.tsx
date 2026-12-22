"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, KeyRound } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { supabase } from "@/lib/supabase";
import { setNewPassword } from "@/lib/auth-client";

/** Landing page for a reset link: the recovery session is already in place. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await setNewPassword(password);
      setDone(true);
      setTimeout(() => router.replace("/"), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar back="/signin" title="New password" right={<ThemeToggle />} />
      <div className="mx-auto mt-6 max-w-[560px] px-4">
        <div className="card p-5">
          <KeyRound size={22} style={{ color: "var(--accent)" }} />
          <h1 className="serif mt-3 text-2xl font-semibold">Set a new password</h1>
          {done ? (
            <div className="mt-4 rounded-xl px-3 py-3 text-[12px]" style={{ background: "var(--sage-bg)", color: "var(--sage-ink)" }}>
              Password changed. Taking you to your profile.
            </div>
          ) : ready ? (
            <form onSubmit={submit} className="mt-4">
              <label className="label">New password</label>
              <input
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-[13px] outline-none"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
              {error && (
                <p className="mt-2 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                  {error}
                </p>
              )}
              <button type="submit" className="btn fill mt-4 w-full" disabled={busy}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                Save password
              </button>
            </form>
          ) : (
            <p className="mt-3 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
              This page needs a fresh reset link. Ask for one from the sign-in page and open it on this device.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
