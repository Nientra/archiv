"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, Loader2, Shield, Trash2 } from "lucide-react";
import { TopBar, ThemeToggle, forgetOwnerAvatar } from "@/components/Chrome";
import { supabase, signOut } from "@/lib/supabase";
import { useSession } from "@/lib/useArchiv";

export default function AccountPage() {
  const session = useSession();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (confirmText.trim() !== "DELETE") {
      setError("Type DELETE in capital letters to confirm.");
      return;
    }
    if (!supabase) {
      setError("Account deletion requires Supabase to be configured.");
      return;
    }

    setDeleting(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setError("Your session expired. Please sign in again.");
        setDeleting(false);
        return;
      }

      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ confirm: "DELETE" }),
      });

      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(payload.error || "Could not delete account.");
        setDeleting(false);
        return;
      }

      await signOut().catch(() => {});
      forgetOwnerAvatar();
      try {
        window.localStorage.clear();
      } catch {
        /* ignore */
      }
      window.location.href = "/";
    } catch {
      setError("Network error. Please try again.");
      setDeleting(false);
    }
  }

  return (
    <>
      <TopBar back="/explore" title="Explore" right={<ThemeToggle />} />
      <main className="mx-auto max-w-[680px] space-y-6 px-4 pb-24 pt-8">
        <header className="border-b pb-5" style={{ borderColor: "var(--line)" }}>
          <h1 className="text-[30px] font-bold tracking-[-0.03em]">Account settings</h1>
          <p className="mt-1 text-[14px]" style={{ color: "var(--muted)" }}>
            Export your archive, review privacy policies, or permanently delete your account.
          </p>
        </header>

        {!session.ready ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        ) : !session.userId ? (
          <div className="card space-y-3 p-6 text-center">
            <p className="text-[14.5px]" style={{ color: "var(--muted)" }}>
              Sign in to manage your account settings.
            </p>
            <div>
              <Link href="/signin" className="btn fill">
                Sign in
              </Link>
            </div>
          </div>
        ) : (
          <>
            <section className="card space-y-3 p-5">
              <div className="flex items-start gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: "#e0f2fe", color: "#0369a1" }}
                >
                  <Download size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15.5px] font-semibold">Export your data</h2>
                  <p className="mt-0.5 text-[13px]" style={{ color: "var(--muted)" }}>
                    Download your proofs as JSON, Markdown, or PDF before making permanent changes.
                  </p>
                  <div className="mt-3">
                    <Link href="/tools" className="btn small">
                      Open Tools &amp; Export
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            <section className="card space-y-3 p-5">
              <div className="flex items-start gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: "#dcfce7", color: "#15803d" }}
                >
                  <Shield size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15.5px] font-semibold">Privacy &amp; terms</h2>
                  <p className="mt-0.5 text-[13px]" style={{ color: "var(--muted)" }}>
                    Review how Archivv handles public portfolios, verification checks, and storage.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href="/privacy" className="btn small">Privacy Policy</Link>
                    <Link href="/terms" className="btn small">Terms of Service</Link>
                  </div>
                </div>
              </div>
            </section>

            <section
              className="card space-y-4 border p-5"
              style={{ borderColor: "#fecdd3" }}
            >
              <div className="flex items-start gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: "#fff1f2", color: "#be123c" }}
                >
                  <Trash2 size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15.5px] font-semibold" style={{ color: "#9f1239" }}>
                    Delete account
                  </h2>
                  <p className="mt-0.5 text-[13px]" style={{ color: "var(--muted)" }}>
                    This permanently deletes your profile, folders, sections, proofs, and uploaded photos.
                    This action cannot be undone.
                  </p>
                </div>
              </div>

              <form onSubmit={handleDelete} className="space-y-3">
                <label className="block text-[12.5px] font-medium" style={{ color: "var(--text-soft)" }}>
                  Type <strong>DELETE</strong> to confirm
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="DELETE"
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none"
                    style={{ borderColor: "var(--line-2)", background: "var(--panel)", color: "var(--text)" }}
                  />
                </label>

                {error && (
                  <p className="text-[12.5px] font-medium" style={{ color: "#be123c" }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={deleting || confirmText.trim() !== "DELETE"}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ background: "#be123c" }}
                >
                  {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  {deleting ? "Deleting…" : "Delete my account"}
                </button>
              </form>
            </section>
          </>
        )}
      </main>
    </>
  );
}
