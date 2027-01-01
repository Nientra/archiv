"use client";

// The one data API the UI imports. Picks the live Supabase backend when it is
// configured, and the localStorage demo backend when it is not.

import * as demo from "./demo";
import * as sb from "./supabase";
import type {
  ExploreProof,
  Folder,
  Profile,
  ProfileBundle,
  Proof,
  PublicPerson,
  SearchHit,
  Section,
  SectionCard,
  Verification,
  Visibility,
} from "./types";

export type { ProofInput } from "./demo";
export type Backend = "supabase" | "demo";

export function backendName(): Backend {
  return sb.isSupabaseConfigured() ? "supabase" : "demo";
}

const live = () => sb.isSupabaseConfigured();

// ------------------------------------------------------------------ reads

export async function loadBundle(
  username: string,
  viewerId: string | null,
): Promise<ProfileBundle | null> {
  return live() ? sb.loadBundle(username, viewerId) : demo.loadBundle(username, viewerId);
}

export async function loadBundleByUser(userId: string): Promise<ProfileBundle | null> {
  return live() ? sb.loadBundleByUser(userId) : demo.loadBundleByUser(userId);
}

export async function explore(
  query: string,
  limit?: number,
): Promise<{ people: PublicPerson[]; proofs: ExploreProof[] }> {
  return live() ? sb.explore(query, limit) : demo.explore(query);
}

export async function searchFolders(query: string, viewerId: string | null): Promise<SearchHit[]> {
  return live() ? sb.searchFolders(query, viewerId) : [];
}

export async function searchSections(query: string, viewerId: string | null): Promise<SearchHit[]> {
  return live() ? sb.searchSections(query, viewerId) : [];
}

export async function loadProof(
  id: string,
  viewerId: string | null,
): Promise<{ proof: Proof; folder: Folder | null; profile: Profile; isOwner: boolean } | null> {
  // No session means no "own" bundle to look in. Asking for one with an
  // empty id is a uuid error, which used to surface to a logged-out visitor
  // as a database message instead of the proof (or the public one).
  const bundle = viewerId
    ? live()
      ? await sb.loadBundleByUser(viewerId)
      : await demo.loadBundleByUser(viewerId)
    : null;
  if (bundle) {
    const found = bundle.proofs.find((p) => p.id === id);
    if (found) {
      return {
        proof: found,
        folder: bundle.folders.find((f) => f.id === found.folderId) ?? null,
        profile: bundle.profile,
        isOwner: viewerId === bundle.profile.id,
      };
    }
  }
  if (!live()) return demo.loadProofById(id, viewerId);
  return sb.loadProofById(id, viewerId);
}

// ---------------------------------------------------------------- profile

export async function ensureProfile(userId: string, email: string | null): Promise<void> {
  if (live()) return sb.ensureProfile(userId, email);
  return demo.ensureProfile(userId, email);
}

export async function updateProfile(userId: string, patch: Partial<Profile>): Promise<void> {
  if (live()) return sb.updateProfile(userId, patch);
  await demo.updateProfile(userId, patch);
}

// ---------------------------------------------------------------- folders

export async function addFolder(
  userId: string,
  name: string,
  color?: string,
  sectionId?: string | null,
  parentId?: string | null,
): Promise<Folder> {
  return live()
    ? sb.addFolder(userId, name, color, sectionId, parentId)
    : demo.addFolder(userId, name, color, sectionId, parentId);
}

export async function updateFolder(id: string, patch: Partial<Folder>): Promise<void> {
  return live() ? sb.updateFolder(id, patch) : demo.updateFolder(id, patch);
}

export async function deleteFolder(id: string): Promise<void> {
  return live() ? sb.deleteFolder(id) : demo.deleteFolder(id);
}

// --------------------------------------------------------------- sections

export async function addSection(
  userId: string,
  title: string,
  visibility: Visibility = "private",
): Promise<Section> {
  return live() ? sb.addSection(userId, title, visibility) : demo.addSection(userId, title, visibility);
}

export async function updateSection(id: string, patch: Partial<Section>): Promise<void> {
  return live() ? sb.updateSection(id, patch) : demo.updateSection(id, patch);
}

export async function deleteSection(id: string): Promise<void> {
  return live() ? sb.deleteSection(id) : demo.deleteSection(id);
}

// ------------------------------------------------------------------ cards

export async function addCard(
  sectionId: string,
  input: Omit<SectionCard, "id" | "sectionId" | "order">,
): Promise<SectionCard> {
  return live() ? sb.addCard(sectionId, input) : demo.addCard(sectionId, input);
}

export async function updateCard(id: string, patch: Partial<SectionCard>): Promise<void> {
  return live() ? sb.updateCard(id, patch) : demo.updateCard(id, patch);
}

export async function deleteCard(id: string): Promise<void> {
  return live() ? sb.deleteCard(id) : demo.deleteCard(id);
}

export async function moveCard(id: string, direction: "up" | "down"): Promise<void> {
  return live() ? sb.moveCard(id, direction) : demo.moveCard(id, direction);
}

// ----------------------------------------------------------------- proofs

export interface NewProof {
  folderId: string | null;
  sectionId?: string | null;
  photos?: string[];
  title: string;
  description: string;
  photoUrl: string | null;
  links: { label: string; url: string }[];
  date: string;
  pinned: boolean;
  visibility: Visibility;
  verification: Verification;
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

export async function addProof(userId: string, input: NewProof): Promise<Proof> {
  return live() ? sb.addProof(userId, input) : demo.addProof(userId, input);
}

export async function updateProof(id: string, patch: Partial<Proof>): Promise<void> {
  return live() ? sb.updateProof(id, patch) : demo.updateProof(id, patch);
}

export async function deleteProof(id: string): Promise<void> {
  return live() ? sb.deleteProof(id) : demo.deleteProof(id);
}

export async function togglePin(id: string): Promise<void> {
  return live() ? sb.togglePin(id) : demo.togglePin(id);
}

export async function uploadPhoto(
  userId: string,
  photo: { blob: Blob; dataUrl: string },
): Promise<string> {
  return live() ? sb.uploadPhoto(userId, photo.blob) : demo.uploadPhoto(userId, photo.dataUrl);
}

export async function uploadProfileImage(
  userId: string,
  image: { blob: Blob; dataUrl: string },
  kind: "avatar" | "banner" | "background",
): Promise<string> {
  return live() ? sb.uploadProfileImage(userId, image.blob, kind) : demo.uploadProfileImage(userId, image.dataUrl);
}

export async function loadReactionCounts(
  proofIds: string[],
): Promise<Record<string, { likes: number; saves: number }>> {
  return live() ? sb.loadReactionCounts(proofIds) : demo.loadReactionCounts(proofIds);
}

export async function setReaction(
  proofId: string,
  kind: "like" | "save",
  on: boolean,
): Promise<void> {
  return live() ? sb.setReaction(proofId, kind, on) : demo.setReaction(proofId, kind, on);
}

export async function getMyReactions(proofId: string): Promise<{ liked: boolean; saved: boolean }> {
  return live() ? sb.getMyReactions(proofId) : demo.getMyReactions(proofId);
}

// ---------------------------------------------------------------- follows

export async function isFollowing(viewerId: string | null, username: string): Promise<boolean> {
  return live() ? sb.isFollowing(viewerId, username) : demo.isFollowing(viewerId, username);
}

export async function toggleFollow(viewerId: string, username: string): Promise<boolean> {
  return live() ? sb.toggleFollow(viewerId, username) : demo.toggleFollow(viewerId, username);
}

// --------------------------------------------------------- safety & feedback

export async function submitReport(proofId: string, reason: string): Promise<void> {
  if (live()) return sb.submitReport(proofId, reason);
  if (typeof window !== "undefined") {
    const list = JSON.parse(window.localStorage.getItem("archiv-reports") || "[]") as unknown[];
    list.push({ proofId, reason, at: new Date().toISOString() });
    window.localStorage.setItem("archiv-reports", JSON.stringify(list));
  }
}

export async function submitFeedback(message: string, page: string): Promise<void> {
  if (live()) return sb.submitFeedback(message, page);
  if (typeof window !== "undefined") {
    const list = JSON.parse(window.localStorage.getItem("archiv-feedback") || "[]") as unknown[];
    list.push({ message, page, at: new Date().toISOString() });
    window.localStorage.setItem("archiv-feedback", JSON.stringify(list));
  }
}

export async function loadProofNotes(
  proofId: string,
): Promise<{ id: string; authorName: string; role: string; note: string; createdAt: string }[]> {
  if (live()) return sb.loadProofNotes(proofId);
  if (typeof window === "undefined") return [];
  try {
    const all = JSON.parse(window.localStorage.getItem("archiv-proof-notes-v1") || "{}") as Record<
      string,
      { id: string; authorName: string; role: string; note: string; createdAt: string }[]
    >;
    return all[proofId] ?? [];
  } catch {
    return [];
  }
}

export async function addProofNote(
  proofId: string,
  input: { authorName: string; role: string; note: string },
): Promise<{ id: string; authorName: string; role: string; note: string; createdAt: string }> {
  if (live()) return sb.addProofNote(proofId, input);
  const entry = {
    id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    authorName: input.authorName.trim().slice(0, 40) || "Anonymous",
    role: input.role.trim().slice(0, 24) || "Peer",
    note: input.note.trim().slice(0, 280),
    createdAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    const all = JSON.parse(window.localStorage.getItem("archiv-proof-notes-v1") || "{}") as Record<
      string,
      typeof entry[]
    >;
    all[proofId] = [...(all[proofId] ?? []), entry];
    window.localStorage.setItem("archiv-proof-notes-v1", JSON.stringify(all));
  }
  return entry;
}

export async function deleteProofNote(proofId: string, noteId: string): Promise<void> {
  if (live()) return sb.deleteProofNote(noteId);
  if (typeof window !== "undefined") {
    const all = JSON.parse(window.localStorage.getItem("archiv-proof-notes-v1") || "{}") as Record<
      string,
      { id: string }[]
    >;
    all[proofId] = (all[proofId] ?? []).filter((n) => n.id !== noteId);
    window.localStorage.setItem("archiv-proof-notes-v1", JSON.stringify(all));
  }
}
