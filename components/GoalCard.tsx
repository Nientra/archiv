import { Target } from "lucide-react";
import type { Profile } from "@/lib/types";
import ShareCardButton from "./ShareCardButton";

export default function GoalCard({ profile }: { profile: Profile }) {
  const progress = Math.max(0, Math.min(100, profile.goalProgress));
  return (
    <section className="card-warm rise-in rounded-3xl p-5" aria-label="Current goal">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            <Target size={14} className="text-[var(--accent)]" /> Current Goal
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold">{profile.goalTitle}</h2>
        </div>
        <span className="shrink-0 rounded-full bg-peach-100 px-3 py-1 text-sm font-bold text-sunset-600 dark:bg-[var(--accent-soft)] dark:text-peach-200">
          {progress}% there
        </span>
      </div>
      <div
        className="mt-4 h-3 w-full overflow-hidden rounded-full bg-cream-200 dark:bg-[#4d382a]"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Progress towards ${profile.goalTitle}`}
      >
        <div className="sunset-gradient h-full rounded-full transition-all" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {progress}% towards {profile.goalTitle} — one small proof at a time.
      </p>
      <div className="mt-4">
        <ShareCardButton kind="goal" profile={profile} username={profile.username} />
      </div>
    </section>
  );
}
