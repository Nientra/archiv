"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ProofCard } from "@/components/ProofCard";
import { useBundle, useSession } from "@/lib/useArchiv";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export default function DaysPage() {
  const session = useSession();
  const { bundle, loading } = useBundle(null, session.userId, session.ready && Boolean(session.userId));
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selected, setSelected] = useState<string | null>(null);

  const posted = useMemo(() => {
    const set = new Set<string>();
    for (const proof of bundle?.proofs ?? []) set.add(proof.date);
    return set;
  }, [bundle]);

  const cells = useMemo(() => {
    const first = new Date(year, month - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(year, month, 0).getDate();
    const out: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= days; d += 1) out.push(`${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    return out;
  }, [year, month]);

  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const monthCount = [...posted].filter((d) => d.startsWith(`${year}-${String(month).padStart(2, "0")}`)).length;
  const dayProofs = selected ? (bundle?.proofs ?? []).filter((p) => p.date === selected) : [];

  function shift(delta: number) {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
    setSelected(null);
  }

  return (
    <>
      <TopBar right={<ThemeToggle />} />
      <div className="px-4 pt-4">
        <h1 className="serif text-[26px] font-semibold">My days</h1>
        <p className="mt-1 text-[11.5px]" style={{ color: "var(--muted)" }}>
          One day at a time — {monthCount} with a proof this month.
        </p>

        {loading && !bundle ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
          </div>
        ) : (
          <>
            <div className="card mt-3 p-4">
              <div className="flex items-center justify-between">
                <h2 className="serif text-[19px] font-semibold">
                  {new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                </h2>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-full border" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
                    <ChevronLeft size={15} />
                  </button>
                  <button type="button" onClick={() => shift(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-full border" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((d) => (
                  <span key={d} className="label py-1">
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((iso, i) => {
                  if (!iso) return <span key={`b-${i}`} />;
                  const has = posted.has(iso);
                  const isToday = iso === todayIso;
                  const isSelected = iso === selected;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelected(iso)}
                      aria-label={`${iso}${has ? " — has proof" : ""}`}
                      className="flex flex-col items-center rounded-xl py-1.5 text-[12px] font-semibold"
                      style={
                        isSelected
                          ? { background: "linear-gradient(100deg,#f6a97a,#e07a3f)", color: "#fffdf8" }
                          : isToday
                            ? { background: "var(--peach)", color: "var(--accent-deep)" }
                            : { color: "var(--text)" }
                      }
                    >
                      {Number(iso.slice(-2))}
                      <span
                        className="mt-1 h-1.5 w-1.5 rounded-full"
                        style={{ background: has ? (isSelected ? "#fff" : "#7fae72") : "transparent" }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {selected && (
              <section className="mt-5">
                <h3 className="serif text-[18px] font-semibold">
                  {new Date(`${selected}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
                </h3>
                {dayProofs.length === 0 ? (
                  <p className="mt-2 text-[12px]" style={{ color: "var(--muted)" }}>
                    No proof on this day.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {dayProofs.map((proof) => (
                      <ProofCard key={proof.id} proof={proof} fluid onOpen={(p) => (window.location.href = `/p/${p.id}`)} />
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
