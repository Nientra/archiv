"use client";

import { useMemo } from "react";
import type { Proof } from "@/lib/types";

function isoKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ActivityHeatmap({
  proofs,
  weeklyGoal = 3,
}: {
  proofs: Proof[];
  weeklyGoal?: number;
}) {
  const { weeks, thisWeekCount, totalLast112 } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of proofs) {
      counts.set(p.date, (counts.get(p.date) ?? 0) + 1);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const totalDays = 16 * 7; // 16 weeks
    const cells: { date: string; count: number }[] = [];

    for (let i = totalDays - 1; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = isoKey(d);
      cells.push({ date: key, count: counts.get(key) ?? 0 });
    }

    const wk: { date: string; count: number }[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      wk.push(cells.slice(i, i + 7));
    }

    const last7 = cells.slice(-7).reduce((acc, c) => acc + c.count, 0);
    const total = cells.reduce((acc, c) => acc + c.count, 0);
    return { weeks: wk, thisWeekCount: last7, totalLast112: total };
  }, [proofs]);

  const pct = Math.min(100, Math.round((thisWeekCount / Math.max(1, weeklyGoal)) * 100));

  function colorFor(count: number): string {
    if (count === 0) return "var(--panel-2)";
    if (count === 1) return "rgba(93, 145, 81, 0.35)";
    if (count === 2) return "rgba(93, 145, 81, 0.65)";
    return "#5d9151";
  }

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--muted)" }}>
            Activity · Last 16 weeks
          </p>
          <p className="mt-0.5 text-[13px] font-semibold">
            {totalLast112} proof{totalLast112 === 1 ? "" : "s"} logged · {thisWeekCount}/{weeklyGoal} this week
          </p>
        </div>
        <span className="chip sage">{pct}% weekly goal</span>
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--line)" }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, background: "var(--sage-ink)" }}
        />
      </div>

      <div className="mt-3 flex gap-1 overflow-x-auto pb-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((cell) => (
              <span
                key={cell.date}
                title={`${cell.date}: ${cell.count} proof${cell.count === 1 ? "" : "s"}`}
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 3,
                  background: colorFor(cell.count),
                  border: "1px solid var(--line)",
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
