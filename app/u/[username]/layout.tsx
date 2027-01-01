import type { Metadata } from "next";
import { fetchProfileCounts, fetchPublicProfile } from "@/lib/og";

// Metadata lives in the layout because the page itself is a client
// component. Falls back to a plain title when the profile cannot be read.
export async function generateMetadata({
  params,
}: {
  params: { username: string };
}): Promise<Metadata> {
  const username = decodeURIComponent(params.username ?? "").toLowerCase();
  const profile = await fetchPublicProfile(username);
  if (!profile) {
    return {
      title: { absolute: `@${username}` },
      description: `Profile for @${username}.`,
      robots: { index: false, follow: false },
    };
  }
  const counts = await fetchProfileCounts(profile.id);
  const stats = counts
    ? `${counts.folders} skills · ${counts.proofs} proofs · ${counts.verified} verified`
    : "";
  const displayName = profile.name || username;
  const description =
    profile.bio ||
    `${displayName} (@${username}) — public learning portfolio, projects, and verified proofs.`;
  // Use `title.absolute` so user profiles rank for the person's name/username
  // instead of competing with the homepage for the brand query "Archivv".
  const titleText = `${displayName} (@${username}) — Portfolio`;
  return {
    title: { absolute: titleText },
    description: stats ? `${description} — ${stats}` : description,
    keywords: [username, displayName, `@${username}`, `${displayName} portfolio`],
    alternates: { canonical: `/u/${encodeURIComponent(username)}` },
    openGraph: { title: titleText, description, type: "profile" },
    twitter: { card: "summary_large_image", title: titleText, description },
  };
}

export default function PublicProfileLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
