import { fetchPublicBundle } from "@/lib/og";
import { PublicProfileClient } from "./PublicProfileClient";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: { username: string };
}) {
  const username = decodeURIComponent(params.username ?? "").toLowerCase();
  const initialBundle = await fetchPublicBundle(username);
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

  const personJsonLd = initialBundle
    ? {
        "@context": "https://schema.org",
        "@type": "Person",
        name: initialBundle.profile.name || username,
        alternateName: `@${username}`,
        description: initialBundle.profile.bio || undefined,
        url: `${base}/u/${username}`,
        sameAs: (initialBundle.profile.links ?? []).map((l) => l.url).filter(Boolean),
      }
    : null;

  return (
    <>
      {personJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
      )}
      <PublicProfileClient username={username} initialBundle={initialBundle} />
    </>
  );
}
