import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/explore`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/skills`, changeFrequency: "weekly", priority: 0.5 },
  ];

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!sbUrl || !sbKey) return entries;

  try {
    const url = new URL(`${sbUrl.replace(/\/$/, "")}/rest/v1/public_profiles`);
    url.searchParams.set("select", "username,created_at,is_searchable");
    url.searchParams.set("is_searchable", "eq.true");
    url.searchParams.set("limit", "500");
    const res = await fetch(url.toString(), {
      headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
      cache: "no-store",
    });
    if (res.ok) {
      const rows = (await res.json()) as { username?: string; created_at?: string }[];
      for (const row of rows) {
        if (!row.username) continue;
        entries.push({
          url: `${base}/u/${encodeURIComponent(row.username)}`,
          lastModified: row.created_at ? new Date(row.created_at) : undefined,
          changeFrequency: "weekly",
          priority: 0.5,
        });
      }
    }
  } catch {
    /* keep static base routes if Supabase is unreachable */
  }

  return entries;
}
