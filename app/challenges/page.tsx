"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, Loader2, Plus, Trophy } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { formatDateLabel, todayIso } from "@/lib/format";
import * as store from "@/lib/store";
import { useBundle, useSession } from "@/lib/useArchiv";
import type { Proof } from "@/lib/types";

function isoKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function ChallengesPage() {
  const session = useSession();
  const { bundle, refresh } = useBundle(null, session.userId, session.ready && Boolean(session.userId));

  const today = todayIso();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [quickTitle, setQuickTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  const { last30, proofsByDate, last7Proofs } = useMemo(() => {
    const map = new Map<string, Proof[]>();
    for (const p of bundle?.proofs ?? []) {
      const list = map.get(p.date) ?? [];
      list.push(p);
      map.set(p.date, list);
    }

    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const days: { date: string; count: number; label: string; isToday: boolean }[] = [];
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = isoKey(d);
      days.push({
        date: iso,
        count: map.get(iso)?.length ?? 0,
        label: String(d.getDate()),
        isToday: iso === today,
      });
    }

    const recentDates = new Set(days.slice(-7).map((d) => d.date));
    const recent = (bundle?.proofs ?? []).filter((p) => recentDates.has(p.date));

    return { last30: days, proofsByDate: map, last7Proofs: recent };
  }, [bundle, today]);

  const completed = last30.filter((d) => d.count > 0).length;
  const pct = Math.round((completed / 30) * 100);
  const selectedProofs = proofsByDate.get(selectedDate) ?? [];

  async function quickLog(e: React.FormEvent) {
    e.preventDefault();
    if (!session.userId || !quickTitle.trim()) return;
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      await store.addProof(session.userId, {
        folderId: bundle?.folders[0]?.id ?? null,
        title: quickTitle.trim().slice(0, 120),
        description: "",
        photoUrl: null,
        links: [],
        date: selectedDate,
        pinned: false,
        visibility: "private",
        verification: { status: "self" },
      });
      setQuickTitle("");
      setSavedMsg("Saved privately to your portfolio.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save proof.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <TopBar back="/" title="Home" right={<ThemeToggle />} />
      <div className="mx-auto max-w-[920px] space-y-5 px-4 pb-24 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
              30-Day Proof Log
            </p>
            <h1 className="serif mt-1 text-[28px] font-semibold leading-tight lg:text-[34px]">
              Your last 30 days
            </h1>
            <p className="mt-1 text-[13.5px]" style={{ color: "var(--muted)" }}>
              Every filled square links to a real proof in your portfolio.
            </p>
          </div>
          <Link href="/add" className="btn fill">
            <Plus size={15} /> Add full proof
          </Link>
        </div>

        <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy size={18} style={{ color: "var(--accent)" }} />
              <h2 className="serif text-[20px] font-semibold">Progress</h2>
            </div>
            <span className="chip sage">
              {completed} / 30 days · {pct}%
            </span>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full" style={{ background: "var(--line)" }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, background: "var(--sage-ink)" }}
            />
          </div>

          <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-10">
            {last30.map((day) => {
              const isSelected = day.date === selectedDate;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  title={`${day.date} · ${day.count} proof${day.count === 1 ? "" : "s"}`}
                  className="flex h-11 flex-col items-center justify-center rounded-xl border text-[11px] font-semibold transition"
                  style={{
                    borderColor: isSelected
                      ? "var(--accent)"
                      : day.count > 0
                        ? "var(--sage-ink)"
                        : "var(--line)",
                    borderWidth: isSelected ? 2 : 1,
                    background:
                      day.count > 0 ? "rgba(16, 185, 129, 0.16)" : day.isToday ? "var(--peach)" : "var(--panel-2)",
                    color: day.count > 0 ? "var(--sage-ink)" : "var(--text)",
                  }}
                >
                  <span>{day.label}</span>
                  {day.count > 0 && <span className="h-1 w-1 rounded-full" style={{ background: "var(--sage-ink)" }} />}
                </button>
              );
            })}
          </div>

          <div className="mt-5 rounded-2xl border p-4" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold">
                {selectedDate === today ? "Today" : formatDateLabel(selectedDate)}
              </p>
              <span className="mono text-[10px]" style={{ color: "var(--muted)" }}>
                {selectedProofs.length} proof{selectedProofs.length === 1 ? "" : "s"}
              </span>
            </div>

            {selectedProofs.length > 0 ? (
              <div className="mt-2.5 space-y-2">
                {selectedProofs.map((p) => (
                  <Link
                    key={p.id}
                    href={`/p/${p.id}`}
                    className="flex items-center justify-between rounded-xl border px-3 py-2 text-[12.5px] transition hover:opacity-90"
                    style={{ borderColor: "var(--line)", background: "var(--panel)" }}
                  >
                    <span className="truncate font-semibold">{p.title}</span>
                    <ArrowRight size={13} className="ml-2 shrink-0" style={{ color: "var(--muted)" }} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-[12px]" style={{ color: "var(--muted)" }}>
                No proof logged for this day yet.
              </p>
            )}

            {session.userId ? (
              <form onSubmit={quickLog} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={`Quick note for ${selectedDate === today ? "today" : selectedDate}...`}
                  maxLength={120}
                  className="flex-1 rounded-full border px-4 py-2 text-[12.5px] outline-none"
                  style={{ borderColor: "var(--line-2)", background: "var(--panel)", color: "var(--text)" }}
                />
                <button type="submit" disabled={saving || !quickTitle.trim()} className="btn fill sm:px-5">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  Log day
                </button>
              </form>
            ) : (
              <Link href="/signin" className="btn fill mt-3 text-[12px]">
                Sign in to log proofs
              </Link>
            )}
            {savedMsg && (
              <p className="mt-2 text-[11.5px]" style={{ color: "var(--sage-ink)" }}>
                {savedMsg}
              </p>
            )}
            {error && (
              <p className="mt-2 text-[11.5px]" style={{ color: "#a32d2d" }}>
                {error}
              </p>
            )}
          </div>
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="serif text-[20px] font-semibold">This week</h2>
            <Link href="/days" className="inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: "var(--accent)" }}>
              <CalendarDays size={14} /> Full calendar
            </Link>
          </div>
          {last7Proofs.length === 0 ? (
            <p className="mt-2 text-[13px]" style={{ color: "var(--muted)" }}>
              No proofs logged in the last 7 days yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {last7Proofs.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/p/${p.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-[12.5px]"
                    style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                  >
                    <span className="truncate font-semibold">{p.title}</span>
                    <span className="mono shrink-0 text-[10px]" style={{ color: "var(--muted)" }}>
                      {formatDateLabel(p.date)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
