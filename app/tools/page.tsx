"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Briefcase, Check, Github, Loader2, Star, Trophy } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { ActivityHeatmap } from "@/components/ActivityHeatmap";
import { ExportAndEmbed } from "@/components/ExportAndEmbed";
import { matchJobDescription } from "@/lib/jobMatch";
import { todayIso } from "@/lib/format";
import * as store from "@/lib/store";
import { useBundle, useSession } from "@/lib/useArchiv";
import { verifyGithub } from "@/lib/verify";

interface RepoItem {
  name: string;
  fullName: string;
  url: string;
  description: string;
  language: string;
  stars: number;
  pushedAt: string;
  topics: string[];
}

export default function ToolsPage() {
  const session = useSession();
  const { bundle, refresh } = useBundle(null, session.userId, session.ready && Boolean(session.userId));

  // Job matcher state
  const [jd, setJd] = useState("");
  const match = useMemo(() => {
    if (!bundle || !jd.trim()) return null;
    return matchJobDescription(jd, bundle.proofs, bundle.folders);
  }, [bundle, jd]);

  // GitHub import state
  const [ghUser, setGhUser] = useState("");
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [ghBusy, setGhBusy] = useState(false);
  const [ghError, setGhError] = useState("");
  const [importing, setImporting] = useState("");
  const [imported, setImported] = useState<Set<string>>(new Set());

  async function loadRepos(e: React.FormEvent) {
    e.preventDefault();
    if (!ghUser.trim()) return;
    setGhBusy(true);
    setGhError("");
    try {
      const res = await fetch("/api/github/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: ghUser.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load repos.");
      setRepos(json.repos ?? []);
    } catch (err) {
      setGhError(err instanceof Error ? err.message : "Could not load repos.");
    } finally {
      setGhBusy(false);
    }
  }

  async function importRepo(repo: RepoItem) {
    if (!session.userId) return;
    setImporting(repo.fullName);
    setGhError("");
    try {
      let verification: { status: "verified" | "self"; provider?: "github"; label?: string; sourceUrl?: string; fact?: string; checkedAt?: string } = { status: "self" };
      try {
        const fact = await verifyGithub(repo.fullName);
        verification = {
          status: "verified",
          provider: "github",
          label: fact.label,
          sourceUrl: fact.sourceUrl,
          fact: fact.fact,
          checkedAt: new Date().toISOString(),
        };
      } catch {
        /* keep self-attested if verification endpoint rate-limits */
      }

      const skills = [repo.language, ...repo.topics].filter(Boolean).slice(0, 6);
      await store.addProof(session.userId, {
        folderId: bundle?.folders[0]?.id ?? null,
        title: repo.name,
        description: repo.description || `Imported from GitHub (${repo.fullName}).`,
        photoUrl: null,
        links: [{ label: "GitHub repo", url: repo.url }],
        date: todayIso(),
        pinned: false,
        visibility: "private",
        verification,
        skills,
        whatBuilt: repo.description || "",
      });
      setImported((prev) => new Set(prev).add(repo.fullName));
      await refresh();
    } catch (err) {
      setGhError(err instanceof Error ? err.message : "Could not import repository.");
    } finally {
      setImporting("");
    }
  }

  return (
    <>
      <TopBar back="/" title="Tools" right={<ThemeToggle />} />
      <div className="mx-auto max-w-[1080px] space-y-5 px-4 pb-24 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
              Archivv Toolkit
            </p>
            <h1 className="serif mt-1 text-[28px] font-semibold leading-tight">
              Build faster, stand out clearly
            </h1>
          </div>
          <Link href="/challenges" className="btn text-[12px]">
            <Trophy size={14} /> 30-day challenges
          </Link>
        </div>

        {!session.userId && (
          <div className="card p-4">
            <p className="text-[13px]" style={{ color: "var(--muted)" }}>
              Sign in to import repos, copy folder templates, and match jobs against your proofs.
            </p>
            <Link href="/signin" className="btn fill mt-3">
              Sign in
            </Link>
          </div>
        )}

        {bundle && <ActivityHeatmap proofs={bundle.proofs} weeklyGoal={bundle.profile.weeklyGoal ?? 3} />}

        {/* Job description matcher */}
        <section className="card space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Briefcase size={17} style={{ color: "var(--accent)" }} />
            <h2 className="serif text-[20px] font-semibold">Job Description Matcher</h2>
          </div>
          <p className="text-[12.5px]" style={{ color: "var(--muted)" }}>
            Paste a job description below. Archivv highlights which proofs match and which skills are missing.
          </p>
          <textarea
            rows={4}
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Paste job requirements here (e.g. React, TypeScript, SQL, Docker, Python)..."
            className="w-full rounded-xl border p-3 text-[13px] outline-none"
            style={{ borderColor: "var(--line)", background: "var(--panel-2)", color: "var(--text)" }}
          />
          {match && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold">Estimated skill match</span>
                <span className="chip sage">{match.matchPercent}%</span>
              </div>
              {match.matchedSkills.length > 0 && (
                <div>
                  <p className="mono text-[10px] uppercase" style={{ color: "var(--sage-ink)" }}>
                    Covered ({match.matchedSkills.length})
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {match.matchedSkills.map((s) => (
                      <span key={s} className="chip sage">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {match.missingSkills.length > 0 && (
                <div>
                  <p className="mono text-[10px] uppercase" style={{ color: "#a32d2d" }}>
                    Missing / add proof ({match.missingSkills.length})
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {match.missingSkills.map((s) => (
                      <span key={s} className="chip">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {match.recommendedProofs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>
                    Recommended proofs to share
                  </p>
                  {match.recommendedProofs.map(({ proof, reasons }) => (
                    <Link
                      key={proof.id}
                      href={`/p/${proof.id}`}
                      className="flex items-center justify-between rounded-xl border px-3 py-2 text-[12.5px]"
                      style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                    >
                      <span className="truncate font-semibold">{proof.title}</span>
                      <span className="mono ml-2 shrink-0 text-[10px]" style={{ color: "var(--sage-ink)" }}>
                        {reasons.join(", ") || "related"}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* GitHub repo importer */}
        <section className="card space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Github size={17} style={{ color: "var(--accent)" }} />
            <h2 className="serif text-[20px] font-semibold">Import GitHub Repos</h2>
          </div>
          <p className="text-[12.5px]" style={{ color: "var(--muted)" }}>
            Pull your public repositories and turn selected ones into verified draft proof cards (saved private first).
          </p>
          <form onSubmit={loadRepos} className="flex gap-2">
            <input
              value={ghUser}
              onChange={(e) => setGhUser(e.target.value)}
              placeholder="GitHub username (e.g. Nientra)"
              className="flex-1 rounded-xl border px-3 py-2 text-[13px] outline-none"
              style={{ borderColor: "var(--line)", background: "var(--panel-2)", color: "var(--text)" }}
            />
            <button type="submit" disabled={ghBusy || !ghUser.trim()} className="btn fill">
              {ghBusy ? <Loader2 size={14} className="animate-spin" /> : "Fetch"}
            </button>
          </form>
          {ghError && (
            <p className="text-[12px]" style={{ color: "#a32d2d" }}>
              {ghError}
            </p>
          )}
          {repos.length > 0 && (
            <div className="space-y-2">
              {repos.map((repo) => {
                const isDone = imported.has(repo.fullName);
                return (
                  <div
                    key={repo.fullName}
                    className="flex items-center justify-between gap-3 rounded-xl border p-3"
                    style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold">{repo.name}</p>
                      <p className="truncate text-[11.5px]" style={{ color: "var(--muted)" }}>
                        {repo.description || repo.fullName}
                      </p>
                      <div className="mono mt-1 flex items-center gap-2 text-[10px]" style={{ color: "var(--muted-2)" }}>
                        {repo.language && <span>{repo.language}</span>}
                        <span className="inline-flex items-center gap-0.5">
                          <Star size={10} /> {repo.stars}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!session.userId || importing === repo.fullName || isDone}
                      onClick={() => void importRepo(repo)}
                      className={isDone ? "btn text-[11.5px]" : "btn fill text-[11.5px]"}
                    >
                      {importing === repo.fullName ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : isDone ? (
                        <>
                          <Check size={13} /> Added
                        </>
                      ) : (
                        "Import"
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {bundle && <ExportAndEmbed bundle={bundle} />}
      </div>
    </>
  );
}
