"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, Plus, Sparkles } from "lucide-react";
import { todayIso } from "@/lib/format";
import * as store from "@/lib/store";
import { trackEvent } from "@/lib/analytics";
import type { ProfileBundle } from "@/lib/types";

const DAILY_PROMPTS = [
  "What one thing clicked for you today?",
  "What small thing did you ship or finish?",
  "What bug or mistake taught you something today?",
  "What did you practice for 20+ minutes today?",
  "What note or link will future-you thank you for saving?",
  "What question did you figure out the answer to?",
  "What could you explain to a friend after today?",
];

function isoOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

export function DailyCheckIn({
  bundle,
  onLogged,
}: {
  bundle: ProfileBundle;
  onLogged?: () => Promise<void> | void;
}) {
  const today = todayIso();
  const [quickText, setQuickText] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState("");

  const prompt = useMemo(() => {
    const dayIndex = new Date().getDay();
    return DAILY_PROMPTS[dayIndex % DAILY_PROMPTS.length];
  }, []);

  const { todayProofs, weekDots, weeklyCount } = useMemo(() => {
    const posted = new Set(bundle.proofs.map((p) => p.date));
    const tProofs = bundle.proofs.filter((p) => p.date === today);

    // Current week Mon -> Sun
    const now = new Date();
    const day = now.getDay(); // 0=Sun..6=Sat
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const dots: { label: string; iso: string; done: boolean; isToday: boolean }[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset + i);
      const iso = isoOf(d);
      dots.push({
        label: DAY_LABELS[i],
        iso,
        done: posted.has(iso),
        isToday: iso === today,
      });
    }
    const count = dots.filter((d) => d.done).length;
    return { todayProofs: tProofs, weekDots: dots, weeklyCount: count };
  }, [bundle.proofs, today]);

  const weeklyGoal = bundle.profile.weeklyGoal ?? 3;
  const loggedToday = todayProofs.length > 0 || justSaved;

  async function quickLog(e: React.FormEvent) {
    e.preventDefault();
    const title = quickText.trim();
    if (!title) return;
    setSaving(true);
    setError("");
    try {
      await store.addProof(bundle.profile.id, {
        folderId: bundle.folders[0]?.id ?? null,
        title: title.slice(0, 120),
        description: "Quick daily log saved privately — add photos, links, or verify later.",
        photoUrl: null,
        links: [],
        date: today,
        pinned: false,
        visibility: "private",
        verification: { status: "self" },
      });
      trackEvent("daily_quick_log", { hasFolder: Boolean(bundle.folders[0]) });
      setQuickText("");
      setJustSaved(true);
      await onLogged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save today's note.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="card p-5"
      style={{
        borderColor: loggedToday ? "var(--sage-line)" : "var(--line-2)",
        background: loggedToday
          ? "color-mix(in srgb, var(--sage-bg) 55%, var(--panel))"
          : "var(--panel)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {loggedToday ? (
              <span className="chip sage">
                <Check size={12} /> Logged today
              </span>
            ) : (
              <span className="chip">
                <Sparkles size={12} /> Daily check-in
              </span>
            )}
            <span className="mono text-[10px]" style={{ color: "var(--muted)" }}>
              {weeklyCount}/{weeklyGoal} days this week
            </span>
          </div>
          <h2 className="serif mt-2 text-[20px] font-semibold leading-snug">
            {loggedToday
              ? "Nice — today is in your archive."
              : prompt}
          </h2>
        </div>

        {/* Mon-Sun momentum strip */}
        <div className="flex items-center gap-1.5" aria-label="This week's progress">
          {weekDots.map((dot) => (
            <div key={dot.iso} className="flex flex-col items-center gap-1">
              <span
                title={`${dot.iso}${dot.done ? " · logged" : ""}`}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold"
                style={{
                  background: dot.done ? "var(--sage)" : "var(--panel-2)",
                  color: dot.done ? "#fff" : "var(--muted)",
                  border: dot.isToday ? "2px solid var(--accent)" : "1px solid var(--line)",
                }}
              >
                {dot.done ? <Check size={12} strokeWidth={3} /> : dot.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 1-line instant capture so daily logging takes <5 seconds */}
      <form onSubmit={quickLog} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder={
            loggedToday
              ? "Add another quick note for today (saved private)..."
              : "Write one line about what you learned or built today..."
          }
          maxLength={120}
          className="flex-1 rounded-full border px-4 py-2.5 text-[13px] outline-none"
          style={{
            borderColor: "var(--line-2)",
            background: "var(--panel)",
            color: "var(--text)",
          }}
        />
        <button type="submit" disabled={saving || !quickText.trim()} className="btn fill sm:px-5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Quick log
        </button>
        <Link href="/add" className="btn sm:px-4">
          Full proof <ArrowRight size={14} />
        </Link>
      </form>

      {error && (
        <p className="mt-2 text-[11.5px]" style={{ color: "#a32d2d" }}>
          {error}
        </p>
      )}

      {todayProofs.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11.5px]" style={{ color: "var(--muted)" }}>
          <span>Today:</span>
          {todayProofs.slice(0, 3).map((p) => (
            <Link
              key={p.id}
              href={`/p/${p.id}`}
              className="rounded-full border px-2.5 py-0.5 font-semibold hover:underline"
              style={{ borderColor: "var(--sage-line)", background: "var(--panel)", color: "var(--sage-ink)" }}
            >
              {p.title}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
