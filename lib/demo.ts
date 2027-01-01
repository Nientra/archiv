"use client";

// Demo backend: one profile, kept in this browser's localStorage.
// Same shape and the same function names as the Supabase backend in
// ./supabase.ts, so the UI never knows which one it is talking to.
//
// There is no seed content: a fresh demo starts empty (one profile you can
// edit, no folders, no proofs) so nothing on screen ever looks like a real
// record that isn't.

import { joinedLabel } from "./format";
import type {
  ExploreProof,
  Folder,
  Profile,
  ProfileBundle,
  Proof,
  PublicPerson,
  Section,
  SectionCard,
  Verification,
  Visibility,
} from "./types";
import { ACCENTS } from "./types";

const KEY = "archiv-demo-v2";
const MAX_BYTES = 4_200_000;

interface DemoState {
  profile: Profile;
  folders: Folder[];
  sections: Section[];
  cards: SectionCard[];
  proofs: Proof[];
  following: string[];
}

const DEMO_USER_ID = "demo-user";
const DEFAULT_USERNAME = "you";

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyState(): DemoState {
  return {
    profile: {
      id: DEMO_USER_ID,
      username: DEFAULT_USERNAME,
      name: "Your name",
      bio: "",
      location: "",
      avatarUrl: null,
      bannerUrl: null,
      theme: "warm",
      themeMode: "light",
      background: "paper",
      backgroundUrl: null,
      backgroundStrength: "balanced",
      goalTitle: "",
      goalProgress: 0,
      joinedLabel: joinedLabel(),
      links: [],
    },
    folders: [],
    sections: [],
    cards: [],
    proofs: [],
    following: [],
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function load(): DemoState {
  if (!isBrowser()) return emptyState();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      const fresh = emptyState();
      window.localStorage.setItem(KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as DemoState;
    if (!parsed.profile || !Array.isArray(parsed.proofs)) return emptyState();
    // Older saved states predate links — fill in the new profile fields.
    const fresh = emptyState();
    return { ...fresh, ...parsed, profile: { ...fresh.profile, ...parsed.profile } };
  } catch {
    return emptyState();
  }
}

function save(state: DemoState): void {
  if (!isBrowser()) return;
  const payload = JSON.stringify(state);
  if (payload.length > MAX_BYTES) {
    throw new Error(
      "This browser's storage is full. Delete an old photo proof, or connect Supabase to keep photos properly.",
    );
  }
  window.localStorage.setItem(KEY, payload);
}

function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order);
}

function sectionIsPublic(state: DemoState, sectionId: string | null): boolean {
  if (!sectionId) return true;
  const section = state.sections.find((s) => s.id === sectionId);
  return Boolean(section && section.visibility === "public");
}

function folderIsPublic(state: DemoState, folderId: string | null): boolean {
  if (!folderId) return true;
  const folder = state.folders.find((f) => f.id === folderId);
  if (!folder) return true;
  return sectionIsPublic(state, folder.sectionId);
}

function toBundle(state: DemoState, viewerId: string | null): ProfileBundle {
  const isOwner = viewerId === state.profile.id;
  const proofs = state.proofs
    .filter((p) => isOwner || (p.visibility === "public" && folderIsPublic(state, p.folderId)))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const sections = sortByOrder(state.sections).filter((s) => isOwner || s.visibility === "public");
  const visibleSectionIds = new Set(sections.map((s) => s.id));
  const folders = sortByOrder(state.folders).filter(
    (f) => isOwner || f.sectionId === null || visibleSectionIds.has(f.sectionId),
  );
  const cards = sortByOrder(state.cards).filter((c) => isOwner || visibleSectionIds.has(c.sectionId));
  const reactions = Object.fromEntries(
    Object.entries(loadReactionCountsSync(proofs.map((p) => p.id))),
  );
  return {
    profile: state.profile,
    reactions,
    folders,
    sections,
    cards,
    proofs,
  };
}

// ------------------------------------------------------------------ reads

export async function loadBundle(
  username: string,
  viewerId: string | null,
): Promise<ProfileBundle | null> {
  const state = load();
  if (state.profile.username !== username.toLowerCase()) return null;
  return toBundle(state, viewerId);
}

export async function loadBundleByUser(userId: string): Promise<ProfileBundle | null> {
  const state = load();
  if (state.profile.id !== userId) return null;
  return toBundle(state, userId);
}

// ---------------------------------------------------------------- profile

export async function ensureProfile(_userId: string, _email: string | null): Promise<void> {
  load();
}

export async function updateProfile(_userId: string, patch: Partial<Profile>): Promise<Profile> {
  const state = load();
  state.profile = { ...state.profile, ...patch, id: state.profile.id };
  save(state);
  return state.profile;
}

// ---------------------------------------------------------------- folders

export async function addFolder(
  _userId: string,
  name: string,
  color?: string,
  sectionId?: string | null,
  parentId?: string | null,
): Promise<Folder> {
  const state = load();
  const folder: Folder = {
    id: uid("folder"),
    sectionId: sectionId ?? null,
    parentId: parentId ?? null,
    name: name.trim(),
    color: color ?? "#e07a3f",
    order: state.folders.length ? Math.max(...state.folders.map((f) => f.order)) + 1 : 1,
  };
  state.folders.push(folder);
  save(state);
  return folder;
}

export async function updateFolder(id: string, patch: Partial<Folder>): Promise<void> {
  const state = load();
  const folder = state.folders.find((f) => f.id === id);
  if (!folder) throw new Error("That folder no longer exists.");
  Object.assign(folder, patch);
  save(state);
}

export async function deleteFolder(id: string): Promise<void> {
  const state = load();
  state.folders = state.folders.filter((f) => f.id !== id);
  state.proofs = state.proofs.map((p) => (p.folderId === id ? { ...p, folderId: null } : p));
  save(state);
}

// --------------------------------------------------------------- sections

export async function addSection(
  _userId: string,
  title: string,
  visibility: Visibility = "private",
): Promise<Section> {
  const state = load();
  const palette = Object.keys(ACCENTS);
  const section: Section = {
    id: uid("section"),
    visibility,
    title: title.trim(),
    order: state.sections.length ? Math.max(...state.sections.map((s) => s.order)) + 1 : 1,
    accent: palette[state.sections.length % palette.length],
  };
  state.sections.push(section);
  save(state);
  return section;
}

export async function updateSection(id: string, patch: Partial<Section>): Promise<void> {
  const state = load();
  const section = state.sections.find((s) => s.id === id);
  if (!section) throw new Error("That section no longer exists.");
  Object.assign(section, patch);
  save(state);
}

export async function deleteSection(id: string): Promise<void> {
  const state = load();
  state.sections = state.sections.filter((s) => s.id !== id);
  state.cards = state.cards.filter((c) => c.sectionId !== id);
  state.folders = state.folders.map((f) => (f.sectionId === id ? { ...f, sectionId: null } : f));
  save(state);
}

// ------------------------------------------------------------------ cards

export async function addCard(
  sectionId: string,
  input: Omit<SectionCard, "id" | "sectionId" | "order">,
): Promise<SectionCard> {
  const state = load();
  const siblings = state.cards.filter((c) => c.sectionId === sectionId);
  const card: SectionCard = {
    ...input,
    id: uid("card"),
    sectionId,
    order: siblings.length ? Math.max(...siblings.map((c) => c.order)) + 1 : 1,
  };
  state.cards.push(card);
  save(state);
  return card;
}

export async function updateCard(id: string, patch: Partial<SectionCard>): Promise<void> {
  const state = load();
  const card = state.cards.find((c) => c.id === id);
  if (!card) throw new Error("That card no longer exists.");
  Object.assign(card, patch);
  save(state);
}

export async function deleteCard(id: string): Promise<void> {
  const state = load();
  state.cards = state.cards.filter((c) => c.id !== id);
  save(state);
}

export async function moveCard(id: string, direction: "up" | "down"): Promise<void> {
  const state = load();
  const card = state.cards.find((c) => c.id === id);
  if (!card) return;
  const siblings = sortByOrder(state.cards.filter((c) => c.sectionId === card.sectionId));
  const index = siblings.findIndex((c) => c.id === id);
  const swapWith = siblings[direction === "up" ? index - 1 : index + 1];
  if (!swapWith) return;
  const tmp = card.order;
  card.order = swapWith.order;
  swapWith.order = tmp;
  save(state);
}

// ----------------------------------------------------------------- proofs

export interface ProofInput {
  folderId: string | null;
  sectionId?: string | null;
  title: string;
  description?: string;
  photoUrl?: string | null;
  photos?: string[];
  links?: { label: string; url: string }[];
  date: string;
  pinned?: boolean;
  visibility?: Visibility;
  verification?: Verification;
  skills?: string[];
  whatBuilt?: string;
  whatWentWrong?: string;
  whatLearned?: string;
  mediaUrl?: string | null;
  mediaKind?: "video" | "audio" | null;
  beforeAfter?: Proof["beforeAfter"];
  reviewRequested?: boolean;
  endorsements?: Proof["endorsements"];
}

export async function addProof(_userId: string, input: ProofInput): Promise<Proof> {
  const state = load();
  const proof: Proof = {
    id: uid("proof"),
    folderId: input.folderId,
    sectionId: input.sectionId ?? null,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    photoUrl: input.photoUrl ?? null,
    photos: input.photos ?? [],
    links: input.links ?? [],
    date: input.date,
    pinned: input.pinned ?? false,
    visibility: input.visibility ?? "private",
    verification: input.verification ?? { status: "self" },
    createdAt: new Date().toISOString(),
    skills: input.skills ?? [],
    whatBuilt: input.whatBuilt ?? "",
    whatWentWrong: input.whatWentWrong ?? "",
    whatLearned: input.whatLearned ?? "",
    mediaUrl: input.mediaUrl ?? null,
    mediaKind: input.mediaKind ?? null,
    beforeAfter: input.beforeAfter ?? null,
    reviewRequested: input.reviewRequested ?? false,
    endorsements: input.endorsements ?? [],
  };
  state.proofs.push(proof);
  save(state);
  return proof;
}

export async function updateProof(id: string, patch: Partial<Proof>): Promise<void> {
  const state = load();
  const proof = state.proofs.find((p) => p.id === id);
  if (!proof) throw new Error("That proof no longer exists.");
  Object.assign(proof, patch);
  save(state);
}

export async function deleteProof(id: string): Promise<void> {
  const state = load();
  state.proofs = state.proofs.filter((p) => p.id !== id);
  save(state);
}

export async function togglePin(id: string): Promise<void> {
  const state = load();
  const proof = state.proofs.find((p) => p.id === id);
  if (!proof) return;
  proof.pinned = !proof.pinned;
  save(state);
}

/** Demo mode has no bucket: the compressed data URL is the photo. */
export async function uploadPhoto(_userId: string, dataUrl: string): Promise<string> {
  return dataUrl;
}

export async function uploadProfileImage(_userId: string, dataUrl: string): Promise<string> {
  return dataUrl;
}

export async function loadProofById(
  id: string,
  viewerId: string | null,
): Promise<{ proof: Proof; folder: Folder | null; profile: Profile; isOwner: boolean } | null> {
  const state = load();
  const proof = state.proofs.find((p) => p.id === id);
  if (!proof) return null;
  const isOwner = viewerId === state.profile.id;
  if (!isOwner && proof.visibility !== "public") return null;
  return {
    proof,
    folder: state.folders.find((f) => f.id === proof.folderId) ?? null,
    profile: state.profile,
    isOwner,
  };
}

// ---------------------------------------------------------------- follows

export async function isFollowing(viewerId: string | null, username: string): Promise<boolean> {
  if (!viewerId) return false;
  return load().following.includes(username);
}

export async function toggleFollow(viewerId: string, username: string): Promise<boolean> {
  const state = load();
  const has = state.following.includes(username);
  state.following = has
    ? state.following.filter((u) => u !== username)
    : [...state.following, username];
  save(state);
  return !has;
}

// Demo reactions live in this browser only, in the same shape as the real ones.
const REACTIONS_KEY = "archiv-demo-reactions-v1";

function loadReactionCountsSync(proofIds: string[]): Record<string, { likes: number; saves: number }> {
  const out: Record<string, { likes: number; saves: number }> = {};
  for (const row of readReactions()) {
    if (!proofIds.includes(row.proof_id)) continue;
    const entry = out[row.proof_id] ?? { likes: 0, saves: 0 };
    if (row.kind === "like") entry.likes += 1;
    else entry.saves += 1;
    out[row.proof_id] = entry;
  }
  return out;
}

function readReactions(): { proof_id: string; kind: "like" | "save" }[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(REACTIONS_KEY);
    return raw ? (JSON.parse(raw) as { proof_id: string; kind: "like" | "save" }[]) : [];
  } catch {
    return [];
  }
}

export async function loadReactionCounts(proofIds: string[]): Promise<Record<string, { likes: number; saves: number }>> {
  return loadReactionCountsSync(proofIds);
}

export async function getMyReactions(proofId: string): Promise<{ liked: boolean; saved: boolean }> {
  const rows = readReactions().filter((r) => r.proof_id === proofId);
  return {
    liked: rows.some((r) => r.kind === "like"),
    saved: rows.some((r) => r.kind === "save"),
  };
}

export async function setReaction(proofId: string, kind: "like" | "save", on: boolean): Promise<void> {
  const rows = readReactions().filter((r) => !(r.proof_id === proofId && r.kind === kind));
  if (on) rows.push({ proof_id: proofId, kind });
  if (isBrowser()) window.localStorage.setItem(REACTIONS_KEY, JSON.stringify(rows));
}

// ------------------------------------------------------------------ explore

export async function explore(
  query: string,
): Promise<{ people: PublicPerson[]; proofs: ExploreProof[] }> {
  const state = load();
  const q = query.trim().toLowerCase();
  const matches = (text: string) => !q || text.toLowerCase().includes(q);
  const profile = state.profile;

  const visible = state.proofs.filter(
    (p) => p.visibility === "public" && folderIsPublic(state, p.folderId),
  );
  const person: PublicPerson = {
    id: profile.id,
    username: profile.username,
    name: profile.name,
    bio: profile.bio,
    location: profile.location,
    avatarUrl: profile.avatarUrl,
    proofs: visible.length,
    verified: visible.filter((p) => p.verification.status === "verified").length,
  };
  const people = [profile.name, profile.username, profile.bio].some(matches) ? [person] : [];
  const proofs: ExploreProof[] = visible
    .filter((p) => matches(p.title) || matches(p.description))
    .map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      photoUrl: p.photoUrl,
      date: p.date,
      verified: p.verification.status === "verified",
      ownerName: profile.name,
      ownerUsername: profile.username,
    }));

  return { people, proofs };
}

export { DEMO_USER_ID };
