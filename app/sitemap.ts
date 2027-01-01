import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/explore`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/skills`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!sbUrl || !sbKey) return entries;

  const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };

  try {
    const profUrl = new URL(`${sbUrl.replace(/\/$/, "")}/rest/v1/public_profiles`);
    profUrl.searchParams.set("select", "id,username,created_at,is_searchable");
    profUrl.searchParams.set("is_searchable", "eq.true");
    profUrl.searchParams.set("limit", "500");
    const profRes = await fetch(profUrl.toString(), { headers, cache: "no-store" });
    const searchableIds = new Set<string>();

    if (profRes.ok) {
      const rows = (await profRes.json()) as { id?: string; username?: string; created_at?: string }[];
      for (const row of rows) {
        if (!row.username) continue;
        if (row.id) searchableIds.add(row.id);
        entries.push({
          url: `${base}/u/${encodeURIComponent(row.username)}`,
          lastModified: row.created_at ? new Date(row.created_at) : undefined,
          changeFrequency: "weekly",
          priority: 0.5,
        });
      }
    }

    if (searchableIds.size > 0) {
      const proofUrl = new URL(`${sbUrl.replace(/\/$/, "")}/rest/v1/proofs`);
      proofUrl.searchParams.set("select", "id,owner_id,created_at,visibility");
      proofUrl.searchParams.set("visibility", "eq.public");
      proofUrl.searchParams.set("order", "created_at.desc");
      proofUrl.searchParams.set("limit", "500");
      const proofRes = await fetch(proofUrl.toString(), { headers, cache: "no-store" });
      if (proofRes.ok) {
        const proofs = (await proofRes.json()) as { id?: string; owner_id?: string; created_at?: string }[];
        for (const p of proofs) {
          if (!p.id || !p.owner_id || !searchableIds.has(p.owner_id)) continue;
          entries.push({
            url: `${base}/p/${encodeURIComponent(p.id)}`,
            lastModified: p.created_at ? new Date(p.created_at) : undefined,
            changeFrequency: "monthly",
            priority: 0.4,
          });
        }
      }
    }
  } catch {
    /* keep static base routes if Supabase is unreachable */
  }

  return entries;
}
