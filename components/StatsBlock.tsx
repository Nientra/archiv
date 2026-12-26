"use client";

import type { ProfileBundle } from "@/lib/types";

/** yyyy-mm-dd in local time, the same shape a proof's date is stored in. */
function iso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

/**
 * The numbers, not a calendar. Four figures the data actually supports:
 * proofs in total, proofs this month, skills (folders) tracked, and the run of
 * consecutive days with a proof that ends today or yesterday.
 */
export function StatsBlock({ bundle }: { bundle: ProfileBundle | null }) {
  const proofs = bundle?.proofs ?? [];
  const folders = bundle?.folders ?? [];

  const today = new Date();
  const monthKey = iso(today).slice(0, 7);
  const thisMonth = proofs.filter((proof) => proof.date.startsWith(monthKey)).length;

  const posted = new Set(proofs.map((proof) => proof.date));
  let streak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // A streak that has not been added to yet today is still alive if yesterday
  // has a proof, so the count starts from the most recent day with one.
  if (!posted.has(iso(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (posted.has(iso(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const figures = [
    { value: proofs.length, label: "Proofs" },
    { value: thisMonth, label: "This month" },
    { value: folders.length, label: "Skills" },
    { value: streak, label: "Day streak" },
  ];

  return (
    <div className="stat-row">
      {figures.map((figure) => (
        <div key={figure.label} className="stat">
          <b>{figure.value}</b>
          <span>{figure.label}</span>
        </div>
      ))}
    </div>
  );
}
