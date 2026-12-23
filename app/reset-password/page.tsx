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
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
  }, []);

  const longEnough = password.length >= 8;
  const matches = password.length > 0 && password === confirm;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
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
      await setNewPassword(password);
      setDone(true);
      // The recovery link already signed them in: take them to their profile.
      let target = "/";
      try {
        const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
        const id = data?.user?.id;
        if (id && supabase) {
          const { data: row } = await supabase.from("profiles").select("username").eq("id", id).maybeSingle();
          const username = (row as { username?: string } | null)?.username;
          if (username) target = `/u/${username}`;
        }
      } catch {
        /* the home page is a fine landing if the lookup fails */
      }
      setTimeout(() => router.replace(target), 1200);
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
                <span style={{ color: longEnough ? "var(--sage-ink)" : "var(--muted-2)" }}>
                  {longEnough ? "✓" : "✗"} At least 8 characters
                </span>
                <span style={{ color: matches ? "var(--sage-ink)" : "var(--muted-2)" }}>
                  {matches ? "✓" : "✗"} Both passwords match
                </span>
              </div>
              {error && (
                <p className="mt-2 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
                  {error}
                </p>
              )}
              <button type="submit" className="btn fill mt-4 w-full" disabled={busy || !longEnough || !matches}>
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
