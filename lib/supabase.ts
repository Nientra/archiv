"use client";

// Supabase backend. Same function names as ./demo.ts, so the UI does not care
// which one is live. Row Level Security does the real enforcement; the queries
// here also filter, so a mistake in a component cannot widen what is shown.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { joinedLabel, safeUsername } from "./format";
import type {
  Folder,
  Profile,
  ProfileBundle,
  Proof,
  Section,
  SectionCard,
  Verification,
  Visibility,
  ReactionCounts,
} from "./types";
import { ACCENTS, SELF_VERIFICATION, normalizeBackgroundStrength, normalizeProfileLinks } from "./types";
import type { ExploreProof, PublicPerson, SearchHit } from "./types";
import type { ProofInput } from "./demo";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey, { auth: { persistSession: true } }) : null;

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

function client(): SupabaseClient {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

const BUCKET = "proof-photos";

// ------------------------------------------------------------------- auth

export async function getUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export async function getSessionInfo(): Promise<{
  userId: string | null;
  email: string | null;
  confirmed: boolean;
}> {
  if (!supabase) return { userId: null, email: null, confirmed: false };
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  return {
    userId: user?.id ?? null,
    email: user?.email ?? null,
    confirmed: Boolean(user?.email_confirmed_at || user?.confirmed_at),
  };
}

export async function signInWithEmail(email: string, next?: string): Promise<void> {
  // Carry the page that asked for the sign-in through the email link, so the
  // person lands back where they were.
  const back = next && next.startsWith("/") && !next.startsWith("//") ? next : "";
  const redirect = `${window.location.origin}/auth/callback${back ? `?next=${encodeURIComponent(back)}` : ""}`;
  const { error } = await client().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirect },
  });
  if (error) throw new Error(error.message);
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export function onAuthChange(cb: (userId: string | null) => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    cb(session?.user.id ?? null);
  });
  return () => data.subscription.unsubscribe();
}

// ------------------------------------------------------------------ mappers

type Row = Record<string, unknown>;

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function mapProfile(row: Row): Profile {
  return {
    id: str(row.id),
    username: str(row.username),
    name: str(row.name),
    bio: str(row.bio),
    location: str(row.location),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    bannerUrl: (row.banner_url as string | null) ?? null,
    theme: (row.theme as Profile["theme"]) ?? "warm",
    themeMode: (row.theme_mode as Profile["themeMode"]) ?? "light",
    background: (row.background as Profile["background"]) ?? "paper",
    backgroundUrl: (row.background_url as string | null) ?? null,
    backgroundStrength: normalizeBackgroundStrength(row.background_strength),
    goalTitle: str(row.goal_title),
    goalProgress: typeof row.goal_progress === "number" ? row.goal_progress : 0,
    joinedLabel: row.created_at ? joinedLabel(str(row.created_at)) : "",
    links: normalizeProfileLinks(row.links),
  };
}

function mapFolder(row: Row): Folder {
  return {
    id: str(row.id),
    sectionId: (row.section_id as string | null) ?? null,
    parentId: (row.parent_id as string | null) ?? null,
    name: str(row.name),
    color: str(row.color) || "#e07a3f",
    order: typeof row.order === "number" ? row.order : 0,
  };
}

function mapSection(row: Row): Section {
  return {
    id: str(row.id),
    visibility: (row.visibility as Visibility) === "public" ? "public" : "private",
    title: str(row.title),
    order: typeof row.order === "number" ? row.order : 0,
    accent: str(row.accent) || "sage",
  };
}

function mapVerification(raw: unknown): Verification {
  if (!raw || typeof raw !== "object") return SELF_VERIFICATION;
  const v = raw as Record<string, unknown>;
  const status = v.status === "verified" ? "verified" : "self";
  return {
    status,
    provider: v.provider as Verification["provider"],
    label: typeof v.label === "string" ? v.label : undefined,
    sourceUrl: typeof v.sourceUrl === "string" ? v.sourceUrl : undefined,
    fact: typeof v.fact === "string" ? v.fact : undefined,
    checkedAt: typeof v.checkedAt === "string" ? v.checkedAt : undefined,
  };
}

function mapCard(row: Row): SectionCard {
  return {
    id: str(row.id),
    sectionId: str(row.section_id),
    title: str(row.title),
    description: str(row.description),
    linkLabel: str(row.link_label),
    linkUrl: str(row.link_url),
    dateLabel: str(row.date_label),
    order: typeof row.order === "number" ? row.order : 0,
    verification: mapVerification(row.verification),
  };
}

function mapProof(row: Row): Proof {
  return {
    id: str(row.id),
    folderId: (row.folder_id as string | null) ?? null,
    sectionId: (row.section_id as string | null) ?? null,
    title: str(row.title),
    description: str(row.description),
    photoUrl: (row.photo_url as string | null) ?? null,
    photos: Array.isArray(row.photos) ? (row.photos as string[]) : [],
    links: Array.isArray(row.links) ? (row.links as Proof["links"]) : [],
    date: str(row.date),
    pinned: Boolean(row.pinned),
    visibility: (row.visibility as Visibility) === "public" ? "public" : "private",
    verification: mapVerification(row.verification),
    createdAt: str(row.created_at),
  };
}

// ------------------------------------------------------------------ reads

async function bundleFor(profileRow: Row, viewerId: string | null): Promise<ProfileBundle> {
  const db = client();
  const profile = mapProfile(profileRow);
  const ownerId = profile.id;
  const isOwner = viewerId === ownerId;

  // Round trip 1: everything that only needs the profile row. The images are
  // signed here too, so their round trips overlap the data ones instead of
  // queueing behind the proofs.
  const assetsDone = attachProfileAssetUrls(profile);
  const [foldersRes, sectionsRes, proofsRes] = await Promise.all([
    db.from("folders").select("*").eq("owner_id", ownerId).order("order", { ascending: true }),
    db.from("sections").select("*").eq("owner_id", ownerId).order("order", { ascending: true }),
    (isOwner
      ? db.from("proofs").select("*").eq("owner_id", ownerId)
      : db.from("proofs").select("*").eq("owner_id", ownerId).eq("visibility", "public")
    )
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  if (foldersRes.error) throw new Error(foldersRes.error.message);
  if (sectionsRes.error) throw new Error(sectionsRes.error.message);
  if (proofsRes.error) throw new Error(proofsRes.error.message);

  const sections = (sectionsRes.data ?? []).map((r) => mapSection(r as Row));
  const sectionIds = sections.map((s) => s.id);
  const proofs = (proofsRes.data ?? []).map((r) => mapProof(r as Row));

  // Round trip 2: the two things that needed ids from the first batch.
  const [cardsRes, reactions] = await Promise.all([
    sectionIds.length
      ? db.from("section_cards").select("*").in("section_id", sectionIds).order("order", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    loadReactionCounts(proofs.map((p) => p.id)),
    attachPhotoUrls(proofs),
    assetsDone,
  ]);
  if (cardsRes.error) throw new Error(cardsRes.error.message);

  return {
    profile,
    reactions,
    folders: (foldersRes.data ?? []).map((r) => mapFolder(r as Row)),
    sections,
    cards: (cardsRes.data ?? []).map((r) => mapCard(r as Row)),
    proofs,
  };
}

// The bucket is private: a photo is only ever served through a short-lived
// signed URL. The storage policies decide whether this viewer may have one —
// the owner for their own objects, anyone for the photo of a public proof.
// A viewer allowed nothing gets null, so the card renders without it.
/** Banner, avatar and custom background live in the private bucket too.
 *
 *  They are signed at the size they are actually drawn at: the full-size
 *  originals were 1.4s of the page's cold load on a phone. Supabase resizes
 *  on the way out, and the CDN caches each size, so the second visit is
 *  cheaper again. If the project has no image transformation available the
 *  call falls back to the untouched file, so the page still works. */
const ASSET_WIDTH: Record<"avatar" | "banner" | "background", number> = {
  avatar: 400,
  banner: 800,
  background: 1200,
};

async function attachProfileAssetUrls(profile: Profile): Promise<void> {
  const db = client();
  const sign = async (
    value: string | null,
    kind: "avatar" | "banner" | "background",
  ): Promise<string | null> => {
    if (!value) return null;
    if (/^(https?:|data:)/.test(value)) return value;
    const width = ASSET_WIDTH[kind];
    // `as never` keeps this compiling on storage-js builds whose typings
    // predate the transform option; the server ignores an unknown option and
    // the plain fallback below covers that case.
    const resized = await db.storage
      .from(BUCKET)
      .createSignedUrl(value, 60 * 60, { transform: { width, resize: "cover" } } as never);
    if (!resized.error && resized.data) return resized.data.signedUrl;
    const plain = await db.storage.from(BUCKET).createSignedUrl(value, 60 * 60);
    return plain.error || !plain.data ? null : plain.data.signedUrl;
  };
  const [avatar, banner, background] = await Promise.all([
    sign(profile.avatarUrl, "avatar"),
    sign(profile.bannerUrl, "banner"),
    sign(profile.backgroundUrl, "background"),
  ]);
  profile.avatarUrl = avatar;
  profile.bannerUrl = banner;
  profile.backgroundUrl = background;
}

/** Upload a profile image (avatar, banner or background) into the user's folder. */
export async function uploadProfileImage(userId: string, blob: Blob, kind: "avatar" | "banner" | "background"): Promise<string> {
  const db = client();
  // A fresh filename every time is what makes the new photo visible: the URL
  // changes, so neither the browser nor the CDN can answer with the old bytes.
  const path = `${userId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await db.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  // …and the photo it replaces is deleted, so one file of each kind is left
  // behind instead of a growing pile of old ones.
  try {
    const { data } = await db.storage.from(BUCKET).list(userId, { limit: 200 });
    const stale = (data ?? [])
      .map((entry) => entry.name)
      .filter((name) => name.startsWith(`${kind}-`) && `${userId}/${name}` !== path)
      .map((name) => `${userId}/${name}`);
    if (stale.length) await db.storage.from(BUCKET).remove(stale);
  } catch {
    /* cleanup is best effort; the new photo is already saved */
  }
  return path;
}

async function attachPhotoUrls(proofs: Proof[]): Promise<void> {
  const db = client();
  await Promise.all(
    proofs.map(async (proof) => {
      const stored = [proof.photoUrl, ...proof.photos].filter(
        (value): value is string => Boolean(value) && !/^(https?:|data:)/.test(String(value)),
      );
      if (stored.length === 0) return;
      const signed = await Promise.all(
        stored.map(async (path) => {
          const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
          return error || !data ? null : data.signedUrl;
        }),
      );
      const usable = signed.filter((value): value is string => Boolean(value));
      proof.photos = usable;
      proof.photoUrl = usable[0] ?? null;
    }),
  );
}

export async function loadBundle(
  username: string,
  viewerId: string | null,
): Promise<ProfileBundle | null> {
  const { data, error } = await client()
    .from("public_profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return bundleFor(data as Row, viewerId);
}

export async function loadBundleByUser(userId: string): Promise<ProfileBundle | null> {
  const { data, error } = await client().from("public_profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return bundleFor(data as Row, userId);
}

// ---------------------------------------------------------------- profile

/** Creates the profile row on first sign-in. Username is derived, then made unique. */
export async function ensureProfile(userId: string, email: string | null): Promise<void> {
  const db = client();
  const { data } = await db.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (data) return;

  const base = safeUsername((email ?? "").split("@")[0] || "user") || "user";
  const fallbackName = base.charAt(0).toUpperCase() + base.slice(1);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const username =
      attempt === 0 ? base : `${base.slice(0, 16)}${Math.random().toString(36).slice(2, 6)}`;
    const { error } = await db.from("profiles").insert({
      id: userId,
      username,
      name: fallbackName,
      bio: "",
      location: "",
      goal_title: "",
      goal_progress: 0,
    });
    if (!error) return;
    if (!/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  }
  throw new Error("Could not create a profile with a free username. Try again.");
}

export async function updateProfile(userId: string, patch: Partial<Profile>): Promise<void> {
  const dbPatch: Row = {};
  if (patch.username !== undefined) dbPatch.username = safeUsername(patch.username);
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.bio !== undefined) dbPatch.bio = patch.bio;
  if (patch.location !== undefined) dbPatch.location = patch.location;
  if (patch.goalTitle !== undefined) dbPatch.goal_title = patch.goalTitle;
  if (patch.goalProgress !== undefined) {
    dbPatch.goal_progress = Math.max(0, Math.min(100, Math.round(patch.goalProgress)));
  }
  if (patch.avatarUrl !== undefined) dbPatch.avatar_url = patch.avatarUrl;
  if (patch.bannerUrl !== undefined) dbPatch.banner_url = patch.bannerUrl;
  if (patch.theme !== undefined) dbPatch.theme = patch.theme;
  if (patch.themeMode !== undefined) dbPatch.theme_mode = patch.themeMode;
  if (patch.background !== undefined) dbPatch.background = patch.background;
  if (patch.backgroundUrl !== undefined) dbPatch.background_url = patch.backgroundUrl;
  if (patch.backgroundStrength !== undefined) {
    dbPatch.background_strength = normalizeBackgroundStrength(patch.backgroundStrength);
  }
  if (patch.links !== undefined) dbPatch.links = normalizeProfileLinks(patch.links);
  const { error } = await client().from("profiles").update(dbPatch).eq("id", userId);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------- folders

export async function addFolder(
  userId: string,
  name: string,
  color?: string,
  sectionId?: string | null,
  parentId?: string | null,
): Promise<Folder> {
  const db = client();
  const { count } = await db
    .from("folders")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", userId);
  const { data, error } = await db
    .from("folders")
    .insert({
      owner_id: userId,
      name: name.trim(),
      color: color ?? "#e07a3f",
      order: count ?? 0,
      section_id: sectionId ?? null,
      parent_id: parentId ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return mapFolder(data as Row);
}

export async function updateFolder(id: string, patch: Partial<Folder>): Promise<void> {
  const dbPatch: Row = {};
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.color !== undefined) dbPatch.color = patch.color;
  if (patch.order !== undefined) dbPatch.order = patch.order;
  const { error } = await client().from("folders").update(dbPatch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteFolder(id: string): Promise<void> {
  const { error } = await client().from("folders").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// --------------------------------------------------------------- sections

export async function addSection(
  userId: string,
  title: string,
  visibility: Visibility = "private",
): Promise<Section> {
  const db = client();
  const { count } = await db
    .from("sections")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", userId);
  const palette = Object.keys(ACCENTS);
  const accent = palette[(count ?? 0) % palette.length];
  const { data, error } = await db
    .from("sections")
    .insert({ owner_id: userId, title: title.trim(), order: count ?? 0, accent, visibility })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return mapSection(data as Row);
}

export async function updateSection(id: string, patch: Partial<Section>): Promise<void> {
  const dbPatch: Row = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.order !== undefined) dbPatch.order = patch.order;
  if (patch.accent !== undefined) dbPatch.accent = patch.accent;
  if (patch.visibility !== undefined) dbPatch.visibility = patch.visibility;
  const { error } = await client().from("sections").update(dbPatch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteSection(id: string): Promise<void> {
  const { error } = await client().from("sections").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ------------------------------------------------------------------ cards

export async function addCard(
  sectionId: string,
  input: Omit<SectionCard, "id" | "sectionId" | "order">,
): Promise<SectionCard> {
  const db = client();
  const { count } = await db
    .from("section_cards")
    .select("id", { count: "exact", head: true })
    .eq("section_id", sectionId);
  const { data, error } = await db
    .from("section_cards")
    .insert({
      section_id: sectionId,
      title: input.title,
      description: input.description ?? "",
      link_label: input.linkLabel ?? "",
      link_url: input.linkUrl ?? "",
      date_label: input.dateLabel ?? "",
      order: count ?? 0,
      verification: input.verification ?? SELF_VERIFICATION,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return mapCard(data as Row);
}

export async function updateCard(id: string, patch: Partial<SectionCard>): Promise<void> {
  const dbPatch: Row = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.linkLabel !== undefined) dbPatch.link_label = patch.linkLabel;
  if (patch.linkUrl !== undefined) dbPatch.link_url = patch.linkUrl;
  if (patch.dateLabel !== undefined) dbPatch.date_label = patch.dateLabel;
  if (patch.order !== undefined) dbPatch.order = patch.order;
  if (patch.verification !== undefined) dbPatch.verification = patch.verification;
  const { error } = await client().from("section_cards").update(dbPatch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteCard(id: string): Promise<void> {
  const { error } = await client().from("section_cards").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function moveCard(id: string, direction: "up" | "down"): Promise<void> {
  const db = client();
  const { data: card, error } = await db.from("section_cards").select("*").eq("id", id).single();
  if (error || !card) throw new Error(error?.message ?? "Card not found");
  const mapped = mapCard(card as Row);
  const { data: siblings, error: siblingsError } = await db
    .from("section_cards")
    .select("*")
    .eq("section_id", mapped.sectionId)
    .order("order", { ascending: true });
  if (siblingsError) throw new Error(siblingsError.message);
  const list = (siblings ?? []).map((r) => mapCard(r as Row));
  const index = list.findIndex((c) => c.id === id);
  const other = list[direction === "up" ? index - 1 : index + 1];
  if (!other) return;
  await updateCard(card.id as string, { order: other.order });
  await updateCard(other.id, { order: mapped.order });
}

// ----------------------------------------------------------------- proofs

export async function addProof(userId: string, input: ProofInput): Promise<Proof> {
  const { data, error } = await client()
    .from("proofs")
    .insert({
      owner_id: userId,
      folder_id: input.folderId,
      title: input.title.trim(),
      description: input.description?.trim() ?? "",
      photo_url: input.photoUrl ?? null,
      photos: input.photos ?? [],
      section_id: input.sectionId ?? null,
      links: input.links ?? [],
      date: input.date,
      pinned: input.pinned ?? false,
      visibility: input.visibility ?? "private",
      verification: input.verification ?? SELF_VERIFICATION,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return mapProof(data as Row);
}

export async function updateProof(id: string, patch: Partial<Proof>): Promise<void> {
  const dbPatch: Row = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.photoUrl !== undefined) dbPatch.photo_url = patch.photoUrl;
  if (patch.links !== undefined) dbPatch.links = patch.links;
  if (patch.date !== undefined) dbPatch.date = patch.date;
  if (patch.folderId !== undefined) dbPatch.folder_id = patch.folderId;
  if (patch.pinned !== undefined) dbPatch.pinned = patch.pinned;
  if (patch.visibility !== undefined) dbPatch.visibility = patch.visibility;
  if (patch.verification !== undefined) dbPatch.verification = patch.verification;
  const { error } = await client().from("proofs").update(dbPatch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteProof(id: string): Promise<void> {
  const { error } = await client().from("proofs").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function togglePin(id: string): Promise<void> {
  const db = client();
  const { data, error } = await db.from("proofs").select("pinned").eq("id", id).single();
  if (error || !data) throw new Error(error?.message ?? "Proof not found");
  const { error: updateError } = await db
    .from("proofs")
    .update({ pinned: !(data as { pinned: boolean }).pinned })
    .eq("id", id);
  if (updateError) throw new Error(updateError.message);
}

/** Uploads to <uid>/<file> and returns the object path, not a URL. Throws with a usable message. */
export async function uploadPhoto(userId: string, blob: Blob): Promise<string> {
  const db = client();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await db.storage.from(BUCKET).upload(path, blob, {
    contentType: "image/jpeg",
    upsert: false,
  });
  if (error) {
    if (/bucket/i.test(error.message)) {
      throw new Error(
        "Photo storage is not set up yet: create the proof-photos bucket (see supabase/schema.sql).",
      );
    }
    throw new Error(`Photo upload failed: ${error.message}`);
  }
  return path;
}

export async function loadReactionCounts(
  proofIds: string[],
): Promise<Record<string, ReactionCounts>> {
  const out: Record<string, ReactionCounts> = {};
  if (proofIds.length === 0) return out;
  const { data, error } = await client()
    .from("proof_reactions")
    .select("proof_id, kind")
    .in("proof_id", proofIds);
  if (error) return out;
  for (const row of (data ?? []) as Row[]) {
    const id = str(row.proof_id);
    const entry = out[id] ?? { likes: 0, saves: 0 };
    if (row.kind === "like") entry.likes += 1;
    else entry.saves += 1;
    out[id] = entry;
  }
  return out;
}

export async function setReaction(
  proofId: string,
  kind: "like" | "save",
  on: boolean,
): Promise<void> {
  const db = client();
  const { data: userData } = await db.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Sign in to react to a post.");
  if (on) {
    const { error } = await db
      .from("proof_reactions")
      .upsert({ proof_id: proofId, user_id: userId, kind }, { onConflict: "proof_id,user_id,kind" });
    if (error) throw new Error(error.message);
  } else {
    const { error } = await db
      .from("proof_reactions")
      .delete()
      .eq("proof_id", proofId)
      .eq("user_id", userId)
      .eq("kind", kind);
    if (error) throw new Error(error.message);
  }
}

/** This viewer's own like/save state on one proof, from the server. */
export async function getMyReactions(proofId: string): Promise<{ liked: boolean; saved: boolean }> {
  const db = client();
  const { data: userData } = await db.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return { liked: false, saved: false };
  const { data, error } = await db
    .from("proof_reactions")
    .select("kind")
    .eq("proof_id", proofId)
    .eq("user_id", userId);
  if (error) return { liked: false, saved: false };
  const kinds = new Set((data ?? []).map((r) => (r as Row).kind));
  return { liked: kinds.has("like"), saved: kinds.has("save") };
}

export async function loadProofById(
  id: string,
  viewerId: string | null,
): Promise<{ proof: Proof; folder: Folder | null; profile: Profile; isOwner: boolean } | null> {
  const db = client();
  const { data, error } = await db.from("proofs").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const ownerId = (data as Row).owner_id as string;
  const bundle = await bundleFor(
    (await db.from("public_profiles").select("*").eq("id", ownerId).maybeSingle()).data as Row,
    viewerId,
  );
  const proof = bundle.proofs.find((p) => p.id === id);
  if (!proof) return null; // private and not yours
  return {
    proof,
    folder: bundle.folders.find((f) => f.id === proof.folderId) ?? null,
    profile: bundle.profile,
    isOwner: viewerId === ownerId,
  };
}

// ---------------------------------------------------------------- follows

/**
 * The profile row a follow points at. The page reads profiles through the
 * public_profiles view, and the base table's select policy can be narrower
 * than that view, so a stranger's follow lookup against `profiles` came back
 * empty and was reported as "that profile does not exist". Look through the
 * same view the page renders from, then fall back to the table.
 */
async function profileIdForUsername(username: string): Promise<string | null> {
  const db = client();
  const clean = (username ?? "").trim().toLowerCase();
  if (!clean) return null;
  const viaView = await db.from("public_profiles").select("id").eq("username", clean).limit(1);
  const fromView = (viaView.data as { id?: string }[] | null)?.[0]?.id;
  if (fromView) return fromView;
  const viaTable = await db.from("profiles").select("id").ilike("username", clean).limit(1);
  return (viaTable.data as { id?: string }[] | null)?.[0]?.id ?? null;
}

export async function isFollowing(viewerId: string | null, username: string): Promise<boolean> {
  if (!viewerId) return false;
  const targetId = await profileIdForUsername(username);
  if (!targetId) return false;
  const { data } = await client()
    .from("follows")
    .select("follower_id")
    .eq("follower_id", viewerId)
    .eq("following_id", targetId)
    .maybeSingle();
  return Boolean(data);
}

export async function toggleFollow(viewerId: string, username: string): Promise<boolean> {
  const db = client();
  const followingId = await profileIdForUsername(username);
  if (!followingId) throw new Error("Could not follow just now. Try again.");
  if (followingId === viewerId) return false;

  const already = await isFollowing(viewerId, username);
  if (already) {
    const { error } = await db
      .from("follows")
      .delete()
      .eq("follower_id", viewerId)
      .eq("following_id", followingId);
    if (error) throw new Error("Could not unfollow just now. Try again.");
    return false;
  }

  const { error } = await db.from("follows").insert({ follower_id: viewerId, following_id: followingId });
  if (error) {
    // A repeat tap can race the first insert; that is not a failure.
    if (error.code === "23505") return true;
    throw new Error("Could not follow just now. Try again.");
  }
  return true;
}

// ------------------------------------------------------------------ explore

/** Strip characters that would change the meaning of a PostgREST or-filter. */
function cleanQuery(raw: string): string {
  return raw.replace(/[,()%*\\]/g, " ").trim().slice(0, 60);
}

/**
 * The discover feed: public profiles and public proofs, and nothing else.
 * Row Level Security already hides a private proof and a private section, so
 * the filters here only narrow what the policies allow.
 */
/** Folders and sections are private to their owner, so this returns nothing
    unless a row's policy lets it through. A blocked read is not an error. */
async function searchOwnedTable(
  table: "folders" | "sections",
  query: string,
  viewerId: string | null,
): Promise<SearchHit[]> {
  const db = client();
  // Search covers the viewer's own folders and sections. The rows are scoped
  // here as well as by RLS, because a folder with no section is readable by
  // anyone (it is part of a public portfolio), and search must not turn that
  // into a window into someone else's structure.
  if (!viewerId) return [];
  const q = cleanQuery(query);
  let req = db
    .from(table)
    .select("id,name,owner_id")
    .eq("owner_id", viewerId)
    .order("order", { ascending: true })
    .limit(20);
  if (q) req = req.ilike("name", `%${q}%`);
  const { data, error } = await req;
  if (error) return [];
  const rows = (data ?? []) as Row[];
  if (!rows.length) return [];
  const owners = Array.from(new Set(rows.map((row) => str(row.owner_id))));
  const { data: profs } = await db.from("public_profiles").select("id,username,name").in("id", owners);
  const byId = new Map<string, Row>();
  ((profs ?? []) as Row[]).forEach((row) => byId.set(str(row.id), row));
  return rows.map((row) => {
    const owner = byId.get(str(row.owner_id));
    return {
      id: str(row.id),
      name: str(row.name),
      username: owner ? str(owner.username) : "",
      ownerName: owner ? str(owner.name) : "",
    };
  });
}

export async function searchFolders(query: string, viewerId: string | null): Promise<SearchHit[]> {
  return searchOwnedTable("folders", query, viewerId);
}

export async function searchSections(query: string, viewerId: string | null): Promise<SearchHit[]> {
  return searchOwnedTable("sections", query, viewerId);
}

export async function explore(
  query: string,
  limit?: number,
): Promise<{ people: PublicPerson[]; proofs: ExploreProof[] }> {
  const db = client();
  const q = cleanQuery(query);
  // Every avatar is a signed URL, so each person costs a round trip. A dozen
  // is enough for a feed header; the search page asks for its own results.
  const peopleLimit = q ? 20 : 12;
  const proofLimit = Math.min(Math.max(limit ?? 24, 12), 96);

  let peopleQuery = db
    .from("public_profiles")
    .select("id,username,name,bio,location,avatar_url")
    .order("username", { ascending: true })
    .limit(peopleLimit);
  if (q) peopleQuery = peopleQuery.or(`name.ilike.%${q}%,username.ilike.%${q}%`);

  let proofQuery = db
    .from("proofs")
    .select("id,owner_id,title,description,photo_url,photos,date,verification,visibility")
    .eq("visibility", "public")
    .order("date", { ascending: false })
    .limit(proofLimit);
  if (q) proofQuery = proofQuery.or(`title.ilike.%${q}%,description.ilike.%${q}%`);

  const [peopleRes, proofRes] = await Promise.all([peopleQuery, proofQuery]);
  if (peopleRes.error) throw new Error(peopleRes.error.message);
  if (proofRes.error) throw new Error(proofRes.error.message);

  const peopleRows = (peopleRes.data ?? []) as Row[];
  const people: PublicPerson[] = peopleRows.map((row) => ({
    id: str(row.id),
    username: str(row.username),
    name: str(row.name),
    bio: str(row.bio),
    location: str(row.location),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    proofs: 0,
    verified: 0,
  }));

  // Avatars live in the private bucket, so each one is signed for this view.
  const asProfiles: Profile[] = people.map((person) => ({
    id: person.id,
    username: person.username,
    name: person.name,
    bio: person.bio,
    location: person.location,
    avatarUrl: person.avatarUrl,
    bannerUrl: null,
    theme: "warm",
    themeMode: "light",
    background: "paper",
    backgroundUrl: null,
    backgroundStrength: "balanced",
    goalTitle: "",
    goalProgress: 0,
    joinedLabel: "",
    links: [],
  }));
  await Promise.all(asProfiles.map((p) => attachProfileAssetUrls(p)));
  people.forEach((person, i) => {
    person.avatarUrl = asProfiles[i].avatarUrl;
  });

  const ids = people.map((p) => p.id);
  if (ids.length > 0) {
    const { data } = await db
      .from("proofs")
      .select("owner_id,verification")
      .eq("visibility", "public")
      .in("owner_id", ids)
      .limit(1000);
    const byId = new Map(people.map((p) => [p.id, p]));
    for (const row of (data ?? []) as Row[]) {
      const person = byId.get(str(row.owner_id));
      if (!person) continue;
      person.proofs += 1;
      if (mapVerification(row.verification).status === "verified") person.verified += 1;
    }
  }

  const proofRows = (proofRes.data ?? []) as Row[];
  const mapped = proofRows.map((row) => mapProof(row));
  await attachPhotoUrls(mapped);

  const ownerIds = [...new Set(proofRows.map((row) => str(row.owner_id)).filter(Boolean))];
  const owners = new Map<string, { name: string; username: string }>();
  if (ownerIds.length > 0) {
    const { data } = await db
      .from("public_profiles")
      .select("id,name,username")
      .in("id", ownerIds);
    for (const row of (data ?? []) as Row[]) {
      owners.set(str(row.id), { name: str(row.name), username: str(row.username) });
    }
  }

  const proofs: ExploreProof[] = mapped.map((proof, i) => {
    const owner = owners.get(str(proofRows[i].owner_id));
    return {
      id: proof.id,
      title: proof.title,
      description: proof.description,
      photoUrl: proof.photoUrl,
      date: proof.date,
      verified: proof.verification.status === "verified",
      ownerName: owner?.name || "Someone",
      ownerUsername: owner?.username || "",
    };
  });

  return { people, proofs };
}
