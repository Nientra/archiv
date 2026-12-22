// Server-only helpers for metadata and Open Graph images. They talk to
// Supabase through its REST API with the anon key — the same public data
// the app itself reads — and return null on any failure, so every caller
// can fall back to a static card. This module must never be imported from
// a client component.

export interface OgProfile {
  id: string;
  username: string;
  name: string;
  bio: string;
  goalTitle: string;
  goalProgress: number;
}

export interface OgCounts {
  folders: number;
  proofs: number;
  verified: number;
}

export interface OgProof {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  verified: boolean;
  ownerName: string;
  ownerUsername: string;
}

function restBase(): { url: string; headers: Record<string, string> } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return {
    url: url.replace(/\/$/, ""),
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  };
}

export async function fetchPublicProfile(username: string): Promise<OgProfile | null> {
  const base = restBase();
  if (!base) return null;
  try {
    const url = new URL(`${base.url}/rest/v1/public_profiles`);
    url.searchParams.set("username", `eq.${username.toLowerCase()}`);
    url.searchParams.set("select", "id,username,name,bio,goal_title,goal_progress");
    const res = await fetch(url.toString(), { headers: base.headers, cache: "no-store" });
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, unknown>[];
    const row = rows?.[0];
    if (!row) return null;
    return {
      id: String(row.id ?? ""),
      username: String(row.username ?? ""),
      name: String(row.name ?? ""),
      bio: String(row.bio ?? ""),
      goalTitle: String(row.goal_title ?? ""),
      goalProgress: typeof row.goal_progress === "number" ? row.goal_progress : 0,
    };
  } catch {
    return null;
  }
}

async function fetchPublicProfileById(id: string): Promise<OgProfile | null> {
  const base = restBase();
  if (!base) return null;
  try {
    const url = new URL(`${base.url}/rest/v1/public_profiles`);
    url.searchParams.set("id", `eq.${id}`);
    url.searchParams.set("select", "id,username,name,bio,goal_title,goal_progress");
    const res = await fetch(url.toString(), { headers: base.headers, cache: "no-store" });
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, unknown>[];
    const row = rows?.[0];
    if (!row) return null;
    return {
      id: String(row.id ?? ""),
      username: String(row.username ?? ""),
      name: String(row.name ?? ""),
      bio: String(row.bio ?? ""),
      goalTitle: String(row.goal_title ?? ""),
      goalProgress: typeof row.goal_progress === "number" ? row.goal_progress : 0,
    };
  } catch {
    return null;
  }
}

async function countExact(path: string, params: Record<string, string>): Promise<number | null> {
  const base = restBase();
  if (!base) return null;
  try {
    const url = new URL(`${base.url}/rest/v1/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    url.searchParams.set("select", "id");
    const res = await fetch(url.toString(), {
      method: "HEAD",
      headers: { ...base.headers, Prefer: "count=exact" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const range = res.headers.get("content-range");
    const total = range?.split("/")[1];
    const n = total ? Number.parseInt(total, 10) : Number.NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export async function fetchProfileCounts(ownerId: string): Promise<OgCounts | null> {
  const [folders, proofs, verified] = await Promise.all([
    countExact("folders", { owner_id: `eq.${ownerId}` }),
    countExact("proofs", { owner_id: `eq.${ownerId}`, visibility: "eq.public" }),
    countExact("proofs", {
      owner_id: `eq.${ownerId}`,
      visibility: "eq.public",
      "verification->>status": "eq.verified",
    }),
  ]);
  if (folders === null || proofs === null || verified === null) return null;
  return { folders, proofs, verified };
}

export async function fetchProof(id: string): Promise<OgProof | null> {
  const base = restBase();
  if (!base) return null;
  try {
    const url = new URL(`${base.url}/rest/v1/proofs`);
    url.searchParams.set("id", `eq.${id}`);
    url.searchParams.set("select", "id,title,description,owner_id,visibility,verification");
    const res = await fetch(url.toString(), { headers: base.headers, cache: "no-store" });
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, unknown>[];
    const row = rows?.[0];
    // RLS hides private proofs from the anon key; an empty result means
    // the proof is private or does not exist.
    if (!row || row.visibility !== "public") return null;
    const owner = await fetchPublicProfileById(String(row.owner_id ?? ""));
    const verification = row.verification as { status?: string } | null;
    return {
      id: String(row.id ?? ""),
      title: String(row.title ?? ""),
      description: String(row.description ?? ""),
      ownerId: String(row.owner_id ?? ""),
      verified: verification?.status === "verified",
      ownerName: owner?.name ?? "",
      ownerUsername: owner?.username ?? "",
    };
  } catch {
    return null;
  }
}
