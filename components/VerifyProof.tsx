"use client";

import { useState } from "react";
import { Award, Check, Code2, Github, Loader2, X } from "lucide-react";
import { verifyCertificate, verifyGithub, verifyLeetcode } from "@/lib/verify";
import * as store from "@/lib/store";
import type { Proof, Verification } from "@/lib/types";
import { VerificationBadge } from "./Badge";
import { ErrorLine } from "./Sheets";

type SourceKey = "github" | "leetcode" | "certificate";

/** Prefill the repo input from the proof's own links, if one names GitHub. */
function githubFromLinks(proof: Proof): string {
  if (proof.verification.provider === "github" && proof.verification.sourceUrl) {
    return proof.verification.sourceUrl;
  }
  const link = proof.links.find((l) => /github\.com/i.test(l.url));
  return link ? link.url : "";
}

/**
 * Owner-only: verify an existing proof after it was saved. Fetches
 * server-side through the same /api/verify/* endpoints the add form uses,
 * then stores the returned verification on the proof. Nothing is marked
 * verified without a fetch.
 */
export function VerifyProof({ proof, onApplied }: { proof: Proof; onApplied: () => void }) {
  const [repo, setRepo] = useState(() => githubFromLinks(proof));
  const [leetcode, setLeetcode] = useState("");
  const [certUrl, setCertUrl] = useState("");
  const [fetching, setFetching] = useState<SourceKey | null>(null);
  const [fetched, setFetched] = useState<Verification | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function run(key: SourceKey, fn: () => Promise<Verification>) {
    setFetching(key);
    setError("");
    try {
      const next = await fn();
      setFetched(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not fetch that source.");
    } finally {
      setFetching(null);
    }
  }

  async function apply() {
    if (!fetched) return;
    setSaving(true);
    setError("");
    try {
      await store.updateProof(proof.id, { verification: fetched });
      onApplied();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the verification.");
    } finally {
      setSaving(false);
    }
  }

  const fetchGithub = () =>
    run("github", async () => {
      const fact = await verifyGithub(repo);
      return {
        status: "verified",
        provider: "github",
        label: fact.label,
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      } as Verification;
    });

  const fetchLeetcode = () =>
    run("leetcode", async () => {
      const fact = await verifyLeetcode(leetcode);
      return {
        status: "verified",
        provider: "leetcode",
        label: fact.label,
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      } as Verification;
    });

  const fetchCertificate = () =>
    run("certificate", async () => {
      const fact = await verifyCertificate(certUrl);
      return {
        status: "verified",
        provider: "certificate",
        label: fact.label,
        sourceUrl: fact.sourceUrl,
        fact: fact.fact,
        checkedAt: new Date().toISOString(),
      } as Verification;
    });

  return (
    <section className="mt-4 rounded-2xl border p-3.5" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
      <p className="text-[12px] font-semibold">Verify this proof</p>
      <p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
        Fetch the source server-side and attach the result. A certificate link is only checked that it loads —
        it does not prove the issuer or the holder.
      </p>

      <div className="mt-3 space-y-3">
        <div>
          <div className="flex items-center gap-2">
            <Github size={14} style={{ color: "var(--muted)" }} />
            <span className="text-[11.5px] font-semibold">GitHub repository</span>
          </div>
          <div className="mt-1.5 flex gap-2">
            <input className="field flex-1" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/repo or the repo URL" />
            <button type="button" className="btn small" onClick={() => void fetchGithub()} disabled={fetching !== null || !repo.trim()}>
              {fetching === "github" ? <Loader2 size={13} className="animate-spin" /> : "Fetch"}
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <Code2 size={14} style={{ color: "var(--muted)" }} />
            <span className="text-[11.5px] font-semibold">LeetCode profile</span>
          </div>
          <div className="mt-1.5 flex gap-2">
            <input className="field flex-1" value={leetcode} onChange={(e) => setLeetcode(e.target.value)} placeholder="your LeetCode username" />
            <button type="button" className="btn small" onClick={() => void fetchLeetcode()} disabled={fetching !== null || !leetcode.trim()}>
              {fetching === "leetcode" ? <Loader2 size={13} className="animate-spin" /> : "Fetch"}
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <Award size={14} style={{ color: "var(--muted)" }} />
            <span className="text-[11.5px] font-semibold">Certificate link</span>
          </div>
          <div className="mt-1.5 flex gap-2">
            <input className="field flex-1" value={certUrl} onChange={(e) => setCertUrl(e.target.value)} placeholder="https://… certificate page" inputMode="url" />
            <button type="button" className="btn small" onClick={() => void fetchCertificate()} disabled={fetching !== null || !certUrl.trim()}>
              {fetching === "certificate" ? <Loader2 size={13} className="animate-spin" /> : "Fetch"}
            </button>
          </div>
        </div>
      </div>

      {fetched && (
        <div className="mt-3 rounded-2xl border p-3" style={{ borderColor: "var(--sage-line)", background: "#fbfdf8" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold" style={{ color: "var(--sage-ink)" }}>
              Fetched — not typed
            </span>
            <VerificationBadge verification={fetched} compact />
          </div>
          <p className="mono mt-2 break-words text-[10.5px]" style={{ color: "#40532f" }}>
            {fetched.fact}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="mono truncate text-[10px]" style={{ color: "var(--sage-ink)" }}>
              {fetched.sourceUrl}
            </span>
            <div className="flex gap-1.5">
              <button type="button" className="btn small" onClick={() => setFetched(null)}>
                <X size={12} />
              </button>
              <button type="button" className="btn small fill" onClick={() => void apply()} disabled={saving}>
                {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                Use this proof
              </button>
            </div>
          </div>
        </div>
      )}

      <ErrorLine message={error} />
    </section>
  );
}
