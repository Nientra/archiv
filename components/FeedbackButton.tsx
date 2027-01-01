"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2, MessageSquarePlus, Send, X } from "lucide-react";
import * as store from "@/lib/store";

export default function FeedbackButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    setError("");
    try {
      await store.submitFeedback(message.trim(), pathname || "/");
      setDone(true);
      setMessage("");
      setTimeout(() => {
        setDone(false);
        setOpen(false);
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send feedback.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Send feedback"
        title="Send feedback"
        className="fixed bottom-6 right-6 z-40 hidden h-10 w-10 items-center justify-center rounded-full border shadow-md lg:flex print:hidden"
        style={{
          background: "var(--panel)",
          borderColor: "var(--line-2)",
          color: "var(--accent)",
        }}
      >
        <MessageSquarePlus size={17} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center print:hidden"
          style={{ background: "rgba(25,18,12,0.45)" }}
          onClick={() => setOpen(false)}
        >
          <form
            onSubmit={submit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] rounded-2xl border p-4 shadow-xl"
            style={{ background: "var(--panel)", borderColor: "var(--line)" }}
          >
            <div className="flex items-center justify-between">
              <h2 className="serif text-[19px] font-semibold">Share feedback</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full"
                style={{ color: "var(--muted)" }}
              >
                <X size={15} />
              </button>
            </div>
            <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
              Found a bug or have an idea? Tell us directly.
            </p>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What felt confusing, slow, or missing?"
              className="mt-3 w-full rounded-xl border p-2.5 text-[13px] outline-none"
              style={{ borderColor: "var(--line)", background: "var(--panel-2)", color: "var(--text)" }}
            />
            {error && (
              <p className="mt-2 text-[11.5px]" style={{ color: "#a32d2d" }}>
                {error}
              </p>
            )}
            {done && (
              <p className="mt-2 text-[11.5px]" style={{ color: "var(--sage-ink)" }}>
                Thanks — feedback received.
              </p>
            )}
            <button type="submit" disabled={busy || !message.trim()} className="btn fill mt-3 w-full">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Send feedback
            </button>
          </form>
        </div>
      )}
    </>
  );
}
