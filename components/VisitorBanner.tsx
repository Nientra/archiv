"use client";

import { Eye } from "lucide-react";

export default function VisitorBanner({ name }: { name: string }) {
  return (
    <div className="mb-5 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)] px-4 py-2.5 text-sm font-medium shadow-sm">
      <Eye size={16} className="shrink-0 text-[var(--accent)]" />
      <span>
        You&rsquo;re viewing <strong>{name}&rsquo;s</strong> profile
      </span>
    </div>
  );
}
