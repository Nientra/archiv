"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Proof } from "@/lib/types";
import { getPostedDays } from "@/lib/store";
import ProofCard from "./ProofCard";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function monthName(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export default function DaysCalendar({ proofs }: { proofs: Proof[] }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1-based
  const [posted, setPosted] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  // Load posted days for the visible month.
  useEffect(() => {
    let cancelled = false;
    getPostedDays(year, month).then((days) => {
      if (!cancelled) setPosted(days);
    });
    return () => {
      cancelled = true;
    };
  }, [year, month]);

  const postedSet = useMemo(() => new Set(posted), [posted]);

  const cells = useMemo(() => {
    const first = new Date(year, month - 1, 1);
    // Monday-first grid
    const lead = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month, 0).getDate();
    const out: (string | null)[] = [];
    for (let i = 0; i < lead; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      out.push(`${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return out;
  }, [year, month]);

  function shift(delta: number) {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
    setSelected(null);
  }

  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const dayProofs = selected ? proofs.filter((p) => p.date === selected) : [];

  return (
    <div>
      <div className="card-warm rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">{monthName(year, month)}</h2>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]">
              <ChevronLeft size={18} />
            </button>
            <button type="button" onClick={() => shift(1)} aria-label="Next month" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-bold text-[var(--muted)]">
          {WEEKDAYS.map((d) => (
            <span key={d} className="py-1">{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((iso, i) => {
            if (!iso) return <span key={`blank-${i}`} />;
            const day = Number(iso.slice(-2));
            const hasProof = postedSet.has(iso);
            const isToday = iso === todayIso;
            const isSelected = iso === selected;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelected(iso)}
                aria-label={`${iso}${hasProof ? " — has proof" : ""}`}
                className={`flex flex-col items-center rounded-xl py-2 text-sm font-semibold transition ${
                  isSelected
                    ? "sunset-gradient text-white shadow-warm-sm"
                    : isToday
                      ? "bg-peach-100 text-sunset-600 dark:bg-[var(--accent-soft)] dark:text-peach-200"
                      : "hover:bg-[var(--panel-2)]"
                }`}
              >
                {day}
                <span
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${hasProof ? (isSelected ? "bg-white" : "bg-sage-400") : "bg-transparent"}`}
                  aria-hidden
                />
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sage-400" /> Posted
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-peach-400" /> Today
          </span>
          <span>{posted.length} {posted.length === 1 ? "day" : "days"} this month</span>
        </div>
      </div>

      {selected && (
        <div className="mt-6">
          <h3 className="font-display text-xl font-bold">
            {new Date(`${selected}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </h3>
          {dayProofs.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--muted)]">No proof posted on this day yet.</p>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {dayProofs.map((p) => (
                <ProofCard key={p.id} proof={p} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
