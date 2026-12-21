// ============================================================================
// Archiv — Supabase client + data layer
// ============================================================================
// Types are canonical in lib/types.ts and imported here; DB rows are mapped
// from snake_case to camelCase below.
//
// Modes:
//   * Supabase configured (NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY
//     set) -> every function below talks to Supabase.
//   * Not configured -> every function is still safe to call: reads return
//     null/empty and writes throw Error('Supabase not configured'). The
//     front-end falls back to its localStorage demo store in that case
//     (see lib/store.ts, which delegates here when configured).
//
// No streak, no XP, no levels, no flames, no badges-as-game anywhere.
// ============================================================================

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Folder, Profile, Proof, ProofLink, Section, SectionCard } from './types';

export type { Folder, Profile, Proof, ProofLink, Section, SectionCard } from './types';

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

function requireClient(): SupabaseClient {
  if (!supabase) throw new Error('Supabase not configured');
  return supabase;
}

// ---------------------------------------------------------------------------
// Row mappers (DB snake_case -> app camelCase)
// ---------------------------------------------------------------------------

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: row.id as string,
    username: row.username as string,
    name: (row.name as string | null) ?? '',
    bio: (row.bio as string | null) ?? '',
    location: (row.location as string | null) ?? '',
    avatarUrl: (row.avatar_url as string | null) ?? null,
    goalTitle: (row.goal_title as string | null) ?? '',
    goalProgress: (row.goal_progress as number | null) ?? 0,
    joinedLabel: (row.joined_label as string | null) ?? '',
  };
}

function mapFolder(row: Record<string, unknown>): Folder {
  return {
    id: row.id as string,
    name: row.name as string,
    color: (row.color as string) ?? '#e07840',
    order: (row.order as number) ?? 0,
  };
}

function mapSection(row: Record<string, unknown>): Section {
  return {
    id: row.id as string,
    title: row.title as string,
    order: (row.order as number) ?? 0,
  };
}

function mapSectionCard(row: Record<string, unknown>): SectionCard {
  return {
    id: row.id as string,
    sectionId: row.section_id as string,
    title: row.title as string,
    description: (row.description as string) ?? '',
    linkLabel: (row.link_label as string) ?? '',
    linkUrl: (row.link_url as string) ?? '',
    dateLabel: (row.date_label as string) ?? '',
    order: (row.order as number) ?? 0,
  };
}

function mapProof(row: Record<string, unknown>): Proof {
  return {
    id: row.id as string,
    folderId: (row.folder_id as string | null) ?? '',
    title: row.title as string,
    description: (row.description as string) ?? '',
    photoUrl: (row.photo_url as string | null) ?? null,
    links: Array.isArray(row.links) ? (row.links as ProofLink[]) : [],
    date: row.date as string,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at as string,
  };
}

// ---------------------------------------------------------------------------
// Owner resolution
// ---------------------------------------------------------------------------
// For the demo/seed path the owner is the seeded Subash profile. In a
// multi-user deployment, replace this with the signed-in user's id
// (supabase.auth.getUser()) — the RLS policies already enforce that a user
// can only write rows where owner_id = auth.uid().

const SEEDED_OWNER_USERNAME = 'subash';

/** Resolves a username to its profile id, or null when not found / unconfigured. */
export async function getProfileIdByUsername(username: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();
  if (error || !data) return null;
  return (data as { id: string }).id;
}

async function getOwnerId(): Promise<string | null> {
  return getProfileIdByUsername(SEEDED_OWNER_USERNAME);
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

/** Returns the owner's profile (the seeded Subash profile on the demo path). */
export async function getProfile(): Promise<Profile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', SEEDED_OWNER_USERNAME)
    .maybeSingle();
  if (error || !data) return null;
  return mapProfile(data as Record<string, unknown>);
}

// ---------------------------------------------------------------------------
// Folders
// ---------------------------------------------------------------------------

export async function getFolders(): Promise<Folder[]> {
  if (!supabase) return [];
  const ownerId = await getOwnerId();
  if (!ownerId) return [];
  const { data, error } = await supabase
    .from('folders')
    .select('*')
    .eq('owner_id', ownerId)
    .order('order', { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapFolder);
}

export async function addFolder(name: string, color?: string): Promise<Folder> {
  const client = requireClient();
  const ownerId = await getOwnerId();
  if (!ownerId) throw new Error('Owner profile not found');
  const folders = await getFolders();
  const { data, error } = await client
    .from('folders')
    .insert({
      owner_id: ownerId,
      name,
      color: color ?? '#e07840',
      order: folders.length,
    })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to add folder');
  return mapFolder(data as Record<string, unknown>);
}

export async function renameFolder(id: string, name: string): Promise<Folder> {
  const client = requireClient();
  const { data, error } = await client
    .from('folders')
    .update({ name })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to rename folder');
  return mapFolder(data as Record<string, unknown>);
}

export async function deleteFolder(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('folders').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Sections + section cards
// ---------------------------------------------------------------------------

export async function getSections(): Promise<Section[]> {
  if (!supabase) return [];
  const ownerId = await getOwnerId();
  if (!ownerId) return [];
  const { data, error } = await supabase
    .from('sections')
    .select('*')
    .eq('owner_id', ownerId)
    .order('order', { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapSection);
}

export async function getSectionCards(sectionId: string): Promise<SectionCard[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('section_cards')
    .select('*')
    .eq('section_id', sectionId)
    .order('order', { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapSectionCard);
}

export async function addSectionCard(
  sectionId: string,
  card: Omit<SectionCard, 'id' | 'sectionId' | 'createdAt' | 'order'> & {
    order?: number;
  },
): Promise<SectionCard> {
  const client = requireClient();
  const existing = await getSectionCards(sectionId);
  const { data, error } = await client
    .from('section_cards')
    .insert({
      section_id: sectionId,
      title: card.title,
      description: card.description ?? '',
      link_label: card.linkLabel ?? '',
      link_url: card.linkUrl ?? '',
      date_label: card.dateLabel ?? '',
      order: card.order ?? existing.length,
    })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to add card');
  return mapSectionCard(data as Record<string, unknown>);
}

export async function updateSectionCard(
  id: string,
  patch: Partial<Pick<SectionCard, 'title' | 'description' | 'linkLabel' | 'linkUrl' | 'dateLabel' | 'order'>>,
): Promise<SectionCard> {
  const client = requireClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.linkLabel !== undefined) dbPatch.link_label = patch.linkLabel;
  if (patch.linkUrl !== undefined) dbPatch.link_url = patch.linkUrl;
  if (patch.dateLabel !== undefined) dbPatch.date_label = patch.dateLabel;
  if (patch.order !== undefined) dbPatch.order = patch.order;
  const { data, error } = await client
    .from('section_cards')
    .update(dbPatch)
    .eq('id', id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to update card');
  return mapSectionCard(data as Record<string, unknown>);
}

export async function deleteSectionCard(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('section_cards').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** Moves a card to another section (or reorders it within its section). */
export async function moveSectionCard(
  id: string,
  toSectionId: string,
  toOrder: number,
): Promise<SectionCard> {
  const client = requireClient();
  const { data, error } = await client
    .from('section_cards')
    .update({ section_id: toSectionId, order: toOrder })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to move card');
  return mapSectionCard(data as Record<string, unknown>);
}

// ---------------------------------------------------------------------------
// Proofs
// ---------------------------------------------------------------------------

export interface ProofInput {
  title: string;
  description?: string;
  photoUrl?: string | null;
  links?: ProofLink[];
  date: string; // YYYY-MM-DD
  folderId?: string | null;
  pinned?: boolean;
}

export async function getProofs(folderId?: string): Promise<Proof[]> {
  if (!supabase) return [];
  const ownerId = await getOwnerId();
  if (!ownerId) return [];
  let query = supabase
    .from('proofs')
    .select('*')
    .eq('owner_id', ownerId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });
  if (folderId !== undefined) {
    query = query.eq('folder_id', folderId);
  }
  const { data, error } = await query;
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapProof);
}

export async function addProof(input: ProofInput): Promise<Proof> {
  const client = requireClient();
  const ownerId = await getOwnerId();
  if (!ownerId) throw new Error('Owner profile not found');
  const { data, error } = await client
    .from('proofs')
    .insert({
      owner_id: ownerId,
      folder_id: input.folderId ?? null,
      title: input.title,
      description: input.description ?? '',
      photo_url: input.photoUrl ?? null,
      links: input.links ?? [],
      date: input.date,
      pinned: input.pinned ?? false,
    })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to add proof');
  return mapProof(data as Record<string, unknown>);
}

export async function updateProof(
  id: string,
  patch: Partial<ProofInput>,
): Promise<Proof> {
  const client = requireClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.photoUrl !== undefined) dbPatch.photo_url = patch.photoUrl;
  if (patch.links !== undefined) dbPatch.links = patch.links;
  if (patch.date !== undefined) dbPatch.date = patch.date;
  if (patch.folderId !== undefined) dbPatch.folder_id = patch.folderId;
  if (patch.pinned !== undefined) dbPatch.pinned = patch.pinned;
  const { data, error } = await client
    .from('proofs')
    .update(dbPatch)
    .eq('id', id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to update proof');
  return mapProof(data as Record<string, unknown>);
}

export async function deleteProof(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('proofs').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function togglePin(id: string): Promise<Proof> {
  const client = requireClient();
  const { data: current, error: readError } = await client
    .from('proofs')
    .select('pinned')
    .eq('id', id)
    .single();
  if (readError || !current) throw new Error(readError?.message ?? 'Proof not found');
  const { data, error } = await client
    .from('proofs')
    .update({ pinned: !(current as { pinned: boolean }).pinned })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to toggle pin');
  return mapProof(data as Record<string, unknown>);
}

/** Distinct dates (YYYY-MM-DD) on which the owner posted a proof. */
export async function getPostedDays(): Promise<string[]> {
  const proofs = await getProofs();
  return [...new Set(proofs.map((p) => p.date))].sort();
}

// ---------------------------------------------------------------------------
// Follows
// ---------------------------------------------------------------------------

/**
 * Whether the signed-in user follows the given profile. In the demo path
 * there is no signed-in viewer, so this always returns false unless
 * Supabase Auth is wired up (then pass the viewer's profile id).
 */
export async function isFollowing(
  followingId: string,
  followerId?: string,
): Promise<boolean> {
  if (!supabase) return false;
  const viewerId = followerId ?? (await getOwnerId());
  if (!viewerId) return false;
  const { data, error } = await supabase
    .from('follows')
    .select('follower_id')
    .eq('follower_id', viewerId)
    .eq('following_id', followingId)
    .maybeSingle();
  return !error && data !== null;
}

export async function toggleFollow(
  followingId: string,
  followerId?: string,
): Promise<boolean> {
  const client = requireClient();
  const viewerId = followerId ?? (await getOwnerId());
  if (!viewerId) throw new Error('No signed-in user to follow from');
  const currently = await isFollowing(followingId, viewerId);
  if (currently) {
    const { error } = await client
      .from('follows')
      .delete()
      .eq('follower_id', viewerId)
      .eq('following_id', followingId);
    if (error) throw new Error(error.message);
    return false;
  }
  const { error } = await client
    .from('follows')
    .insert({ follower_id: viewerId, following_id: followingId });
  if (error) throw new Error(error.message);
  return true;
}

// ---------------------------------------------------------------------------
// Photo upload
// ---------------------------------------------------------------------------

const PROOF_PHOTOS_BUCKET = 'proof-photos';

/**
 * Uploads a proof photo to the 'proof-photos' storage bucket and returns
 * its public URL. Returns null when Supabase is not configured or the
 * upload fails.
 */
export async function uploadProofPhoto(file: File): Promise<string | null> {
  if (!supabase) return null;
  const ext = file.name.split('.').pop() ?? 'jpg';
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from(PROOF_PHOTOS_BUCKET)
    .upload(path, file, { upsert: false });
  if (error) return null;
  const { data } = supabase.storage
    .from(PROOF_PHOTOS_BUCKET)
    .getPublicUrl(path);
  return data.publicUrl;
}
