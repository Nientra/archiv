// Server-only helpers for metadata and Open Graph images. They talk to
// Supabase through its REST API with the anon key — the same public data
// the app itself reads — and return null on any failure, so every caller
// can fall back to a static card. This module must never be imported from
// a client component.

import type { Folder, Profile, ProfileBundle, Proof, ReactionCounts, Section, SectionCard, Verification, Visibility } from "./types";
import { SELF_VERIFICATION, normalizeBackgroundStrength, normalizeProfileLinks } from "./types";
import { joinedLabel } from "./format";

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

function mapVerificationServer(raw: unknown): Verification {
  if (!raw || typeof raw !== "object") return SELF_VERIFICATION;
  const v = raw as Record<string, unknown>;
  return {
    status: v.status === "verified" ? "verified" : "self",
    provider: v.provider as Verification["provider"],
    label: typeof v.label === "string" ? v.label : undefined,
    sourceUrl: typeof v.sourceUrl === "string" ? v.sourceUrl : undefined,
    fact: typeof v.fact === "string" ? v.fact : undefined,
    checkedAt: typeof v.checkedAt === "string" ? v.checkedAt : undefined,
  };
}

function mapProfileServer(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id ?? ""),
    username: String(row.username ?? ""),
    name: String(row.name ?? ""),
    bio: String(row.bio ?? ""),
    location: String(row.location ?? ""),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    bannerUrl: (row.banner_url as string | null) ?? null,
    theme: (row.theme as Profile["theme"]) ?? "warm",
    themeMode: (row.theme_mode as Profile["themeMode"]) ?? "light",
    background: (row.background as Profile["background"]) ?? "paper",
    backgroundUrl: (row.background_url as string | null) ?? null,
    backgroundStrength: normalizeBackgroundStrength(row.background_strength),
    goalTitle: String(row.goal_title ?? ""),
    goalProgress: typeof row.goal_progress === "number" ? row.goal_progress : 0,
    joinedLabel: row.created_at ? joinedLabel(String(row.created_at)) : "",
    links: normalizeProfileLinks(row.links),
    weeklyGoal: typeof row.weekly_goal === "number" ? row.weekly_goal : 3,
    isSearchable: row.is_searchable !== false,
    customDomain: (row.custom_domain as string | null) ?? null,
    githubUsername: (row.github_username as string | null) ?? null,
  };
}

function mapFolderServer(row: Record<string, unknown>): Folder {
  const vis = row.visibility;
  return {
    id: String(row.id ?? ""),
    sectionId: (row.section_id as string | null) ?? null,
    parentId: (row.parent_id as string | null) ?? null,
    name: String(row.name ?? ""),
    color: String(row.color ?? "#e07a3f"),
    order: typeof row.order === "number" ? row.order : 0,
    visibility: vis === "private" || vis === "link" ? vis : "public",
  };
}

function mapSectionServer(row: Record<string, unknown>): Section {
  return {
    id: String(row.id ?? ""),
    title: String(row.title ?? ""),
    order: typeof row.order === "number" ? row.order : 0,
    accent: String(row.accent ?? "sage"),
    visibility: (row.visibility as Visibility) === "public" ? "public" : "private",
  };
}

function mapCardServer(row: Record<string, unknown>): SectionCard {
  return {
    id: String(row.id ?? ""),
    sectionId: String(row.section_id ?? ""),
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    linkLabel: String(row.link_label ?? ""),
    linkUrl: String(row.link_url ?? ""),
    dateLabel: String(row.date_label ?? ""),
    order: typeof row.order === "number" ? row.order : 0,
    verification: mapVerificationServer(row.verification),
  };
}

function mapProofServer(row: Record<string, unknown>): Proof {
  const vis = row.visibility;
  return {
    id: String(row.id ?? ""),
    folderId: (row.folder_id as string | null) ?? null,
    sectionId: (row.section_id as string | null) ?? null,
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    photoUrl: (row.photo_url as string | null) ?? null,
    photos: Array.isArray(row.photos) ? (row.photos as string[]) : [],
    links: Array.isArray(row.links) ? (row.links as Proof["links"]) : [],
    date: String(row.date ?? ""),
    pinned: Boolean(row.pinned),
    visibility: vis === "public" || vis === "link" ? vis : "private",
    verification: mapVerificationServer(row.verification),
    createdAt: String(row.created_at ?? ""),
    skills: Array.isArray(row.skills) ? (row.skills as string[]) : [],
    whatBuilt: typeof row.what_built === "string" ? row.what_built : "",
    whatWentWrong: typeof row.what_went_wrong === "string" ? row.what_went_wrong : "",
    whatLearned: typeof row.what_learned === "string" ? row.what_learned : "",
    mediaUrl: (row.media_url as string | null) ?? null,
    mediaKind: row.media_kind === "video" || row.media_kind === "audio" ? row.media_kind : null,
    beforeAfter: (row.before_after as Proof["beforeAfter"]) ?? null,
    reviewRequested: Boolean(row.review_requested),
    endorsements: Array.isArray(row.endorsements) ? (row.endorsements as Proof["endorsements"]) : [],
  };
}

async function getRows(path: string, params: Record<string, string>): Promise<Record<string, unknown>[]> {
  const base = restBase();
  if (!base) return [];
  const url = new URL(`${base.url}/rest/v1/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), { headers: base.headers, cache: "no-store" });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
}

/**
 * Server-side public bundle for instant SSR first paint on /u/[username].
 * Uses only the anon key (RLS enforced). Returns null in Demo Mode or on error.
 */
export async function fetchPublicBundle(username: string): Promise<ProfileBundle | null> {
  if (!restBase()) return null;
  try {
    const profRows = await getRows("public_profiles", {
      username: `eq.${username.toLowerCase()}`,
      select: "*",
    });
    const profRow = profRows[0];
    if (!profRow) return null;
    const profile = mapProfileServer(profRow);

    const [folderRows, sectionRows, proofRows] = await Promise.all([
      getRows("folders", { owner_id: `eq.${profile.id}`, order: "order.asc", select: "*" }),
      getRows("sections", { owner_id: `eq.${profile.id}`, order: "order.asc", select: "*" }),
      getRows("proofs", {
        owner_id: `eq.${profile.id}`,
        visibility: "eq.public",
        order: "date.desc,created_at.desc",
        select: "*",
      }),
    ]);

    const sections = sectionRows.map(mapSectionServer);
    const sectionIds = sections.map((s) => s.id);
    const cardRows = sectionIds.length
      ? await getRows("section_cards", {
          section_id: `in.(${sectionIds.join(",")})`,
          order: "order.asc",
          select: "*",
        })
      : [];

    const reactions: Record<string, ReactionCounts> = {};
    return {
      profile,
      reactions,
      folders: folderRows.map(mapFolderServer),
      sections,
      cards: cardRows.map(mapCardServer),
      proofs: proofRows.map(mapProofServer),
    };
  } catch {
    return null;
  }
}

/** Server-side single public proof for instant SSR first paint on /p/[id]. */
export async function fetchPublicProofDetail(
  id: string,
): Promise<{ proof: Proof; folder: Folder | null; profile: Profile } | null> {
  if (!restBase()) return null;
  try {
    const proofRows = await getRows("proofs", { id: `eq.${id}`, select: "*" });
    const row = proofRows[0];
    if (!row || row.visibility !== "public") return null;
    const proof = mapProofServer(row);
    const ownerId = String(row.owner_id ?? "");
    if (!ownerId) return null;

    const [profRows, folderRows] = await Promise.all([
      getRows("public_profiles", { id: `eq.${ownerId}`, select: "*" }),
      proof.folderId ? getRows("folders", { id: `eq.${proof.folderId}`, select: "*" }) : Promise.resolve([]),
    ]);
    const profRow = profRows[0];
    if (!profRow) return null;

    return {
      proof,
      folder: folderRows[0] ? mapFolderServer(folderRows[0]) : null,
      profile: mapProfileServer(profRow),
    };
  } catch {
    return null;
  }
}
