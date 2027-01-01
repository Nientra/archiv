"use client";

import { useState } from "react";
import { Check, Code2, Download, FileJson, FileText } from "lucide-react";
import { exportBundleAsJson, exportBundleAsMarkdown } from "@/lib/export";
import type { ProfileBundle } from "@/lib/types";

export function ExportAndEmbed({ bundle }: { bundle: ProfileBundle }) {
  const [copied, setCopied] = useState(false);
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://archiv.vercel.app";
  const badgeMd = `[![Archivv](${origin}/api/badge/${bundle.profile.username})](${origin}/u/${bundle.profile.username})`;

  async function copyBadge() {
    try {
      await navigator.clipboard.writeText(badgeMd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="card space-y-3 p-4">
      <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--muted)" }}>
        Data & Embed
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn flex-1 text-[12px]"
          onClick={() => exportBundleAsJson(bundle)}
        >
          <FileJson size={14} /> Export JSON
        </button>
        <button
          type="button"
          className="btn flex-1 text-[12px]"
          onClick={() => exportBundleAsMarkdown(bundle)}
        >
          <FileText size={14} /> Export Markdown
        </button>
        <button
          type="button"
          className="btn flex-1 text-[12px]"
          onClick={() => window.print()}
        >
          <Download size={14} /> Save Resume PDF
        </button>
      </div>

      <div className="rounded-xl border p-2.5" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>
            GitHub README badge
          </span>
          <button
            type="button"
            onClick={copyBadge}
            className="inline-flex items-center gap-1 text-[11px] font-semibold"
            style={{ color: "var(--accent)" }}
          >
            {copied ? <Check size={12} /> : <Code2 size={12} />}
            {copied ? "Copied" : "Copy markdown"}
          </button>
        </div>
        <code className="mono mt-1.5 block break-all text-[10px]" style={{ color: "var(--text-soft)" }}>
          {badgeMd}
        </code>
      </div>
    </div>
  );
}
