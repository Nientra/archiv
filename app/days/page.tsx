"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Proof } from "@/lib/types";
import { getProofs } from "@/lib/store";
import DaysCalendar from "@/components/DaysCalendar";

export default function DaysPage() {
  const [proofs, setProofs] = useState<Proof[]>([]);

  useEffect(() => {
    getProofs().then(setProofs);
  }, []);

  return (
    <div className="space-y-6 pt-5">
      <header className="rise-in flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">My Days</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Your daily proof, stored one day at a time.</p>
        </div>
        <Link
          href="/add"
          className="inline-flex items-center gap-1.5 rounded-full sunset-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-warm-sm"
        >
          <Plus size={16} /> Add today&rsquo;s proof
        </Link>
      </header>

      <div className="rise-in rise-in-1">
        <DaysCalendar proofs={proofs} />
      </div>
    </div>
  );
}
