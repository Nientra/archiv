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
      title: `@${username} · Archiv`,
      description: "This profile is not on Archiv yet.",
    };
  }
  const counts = await fetchProfileCounts(profile.id);
  const stats = counts
    ? `${counts.folders} skills · ${counts.proofs} proofs · ${counts.verified} verified`
    : "";
  const description =
    profile.bio ||
    `Folders of what ${profile.name || username} is learning, with proofs that name their source.`;
  const title = `${profile.name || username} (@${username}) · Archiv`;
  return {
    title,
    description: stats ? `${description} — ${stats}` : description,
    openGraph: { title, description, type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function PublicProfileLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
