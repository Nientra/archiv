import { CalendarDays, MapPin } from "lucide-react";
import type { Profile } from "@/lib/types";

export function formatDateLabel(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function Avatar({ name, avatarUrl, size = 96 }: { name: string; avatarUrl: string | null; size?: number }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  if (avatarUrl) {
    return (
      <span className="gradient-ring inline-block shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatarUrl} alt={name} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />
      </span>
    );
  }
  return (
    <span className="gradient-ring inline-block shrink-0">
      <span
        className="flex items-center justify-center rounded-full bg-cream-100 font-display text-3xl font-bold text-cocoa-700 dark:bg-[#3b2a1e] dark:text-[#f7ead9]"
        style={{ width: size, height: size }}
        aria-label={name}
      >
        {initials}
      </span>
    </span>
  );
}

export default function ProfileHeader({
  profile,
  skillsCount,
  proofsCount,
}: {
  profile: Profile;
  skillsCount: number;
  proofsCount: number;
}) {
  return (
    <section className="watercolour-banner relative overflow-hidden rounded-3xl p-5 shadow-warm sm:p-7">
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start">
        <Avatar name={profile.name} avatarUrl={profile.avatarUrl} size={104} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-bold text-cocoa-800 dark:text-[#f7ead9] sm:text-5xl">
            {profile.name}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-cocoa-700/90 dark:text-[#e8d5c0]">
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} /> {profile.location}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={14} /> {profile.joinedLabel}
            </span>
          </p>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-cocoa-800/90 dark:text-[#f0e0cc] sm:text-base">
            {profile.bio}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-cocoa-700 dark:bg-black/25 dark:text-[#f7ead9]">
              {skillsCount} skills
            </span>
            <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-cocoa-700 dark:bg-black/25 dark:text-[#f7ead9]">
              {proofsCount} proofs
            </span>
            <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-cocoa-700 dark:bg-black/25 dark:text-[#f7ead9]">
              @{profile.username}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
