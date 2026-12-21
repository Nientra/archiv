// ============================================================================
// Archiv — single data API used by the UI
// ============================================================================
// Two backends, one API:
//
//   * Supabase configured (NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY
//     set) -> every function below delegates to lib/supabase.ts.
//   * Not configured -> the seed-backed demo implementation below, persisted
//     to localStorage under 'archiv-demo-v1'.
//
// Function names and signatures are identical in both modes. Types are
// canonical in lib/types.ts.
// ============================================================================

import { seedFolders, seedProfile, seedProofs, seedSectionCards, seedSections } from "./seed";
import type { Folder, Profile, Proof, Section, SectionCard } from "./types";
import * as sb from "./supabase";

const STORAGE_KEY = "archiv-demo-v1";
const FOLLOW_KEY = "archiv-following-v1";

interface DemoState {
  profile: Profile;
  folders: Folder[];
  sections: Section[];
  cards: SectionCard[];
  proofs: Proof[];
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

function seedState(): DemoState {
  return {
    profile: clone(seedProfile),
    folders: clone(seedFolders),
    sections: clone(seedSections),
    cards: clone(seedSectionCards),
    proofs: clone(seedProofs),
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function loadState(): DemoState {
  if (!isBrowser()) return seedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = seedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as DemoState;
    // Guard against an older/partial shape.
    if (!parsed.profile || !Array.isArray(parsed.folders) || !Array.isArray(parsed.proofs)) {
      return seedState();
    }
    return parsed;
  } catch {
    return seedState();
  }
}

function saveState(state: DemoState): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full / unavailable — demo keeps working in memory only.
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Demo mode: true while no Supabase project is configured.
 * Supabase mode delegates to lib/supabase.ts (same function names/signatures).
 */
export function isDemoMode(): boolean {
  return !sb.isSupabaseConfigured();
}

// ---------------------------------------------------------------------------
// Demo implementations (seed + localStorage). Used when Supabase is absent.
// ---------------------------------------------------------------------------

async function demoGetProfile(): Promise<Profile> {
  return clone(loadState().profile);
}

async function demoGetFolders(): Promise<Folder[]> {
  return clone(loadState().folders).sort((a, b) => a.order - b.order);
}

async function demoAddFolder(name: string, color?: string): Promise<Folder> {
  const state = loadState();
  const folder: Folder = {
    id: uid("folder"),
    name: name.trim(),
    color: color ?? "#e07a3f",
    order: state.folders.length ? Math.max(...state.folders.map((f) => f.order)) + 1 : 1,
  };
  state.folders.push(folder);
  saveState(state);
  return clone(folder);
}

async function demoRenameFolder(id: string, name: string): Promise<void> {
  const state = loadState();
  const folder = state.folders.find((f) => f.id === id);
  if (folder) folder.name = name.trim();
  saveState(state);
}

async function demoDeleteFolder(id: string): Promise<void> {
  const state = loadState();
  state.folders = state.folders.filter((f) => f.id !== id);
  // Proofs in a deleted folder are kept, unfiled under the first folder.
  const fallback = state.folders[0];
  if (fallback) {
    state.proofs.forEach((p) => {
      if (p.folderId === id) p.folderId = fallback.id;
    });
  }
  saveState(state);
}

async function demoGetSections(): Promise<Section[]> {
  return clone(loadState().sections).sort((a, b) => a.order - b.order);
}

async function demoGetSectionCards(sectionId: string): Promise<SectionCard[]> {
  return clone(loadState().cards)
    .filter((c) => c.sectionId === sectionId)
    .sort((a, b) => a.order - b.order);
}

async function demoAddSectionCard(card: Omit<SectionCard, "id" | "order">): Promise<SectionCard> {
  const state = loadState();
  const siblings = state.cards.filter((c) => c.sectionId === card.sectionId);
  const created: SectionCard = {
    ...card,
    id: uid("card"),
    order: siblings.length ? Math.max(...siblings.map((c) => c.order)) + 1 : 1,
  };
  state.cards.push(created);
  saveState(state);
  return clone(created);
}

async function demoUpdateSectionCard(id: string, patch: Partial<SectionCard>): Promise<void> {
  const state = loadState();
  const card = state.cards.find((c) => c.id === id);
  if (card) Object.assign(card, patch);
  saveState(state);
}

async function demoDeleteSectionCard(id: string): Promise<void> {
  const state = loadState();
  state.cards = state.cards.filter((c) => c.id !== id);
  saveState(state);
}

async function demoMoveSectionCard(id: string, direction: "up" | "down"): Promise<void> {
  const state = loadState();
  const card = state.cards.find((c) => c.id === id);
  if (!card) return;
  const siblings = state.cards
    .filter((c) => c.sectionId === card.sectionId)
    .sort((a, b) => a.order - b.order);
  const idx = siblings.findIndex((c) => c.id === id);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= siblings.length) return;
  const other = siblings[swapIdx];
  const tmp = card.order;
  card.order = other.order;
  other.order = tmp;
  saveState(state);
}

async function demoGetProofs(folderId?: string): Promise<Proof[]> {
  const proofs = clone(loadState().proofs);
  const filtered = folderId ? proofs.filter((p) => p.folderId === folderId) : proofs;
  return filtered.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

async function demoAddProof(proof: Omit<Proof, "id" | "createdAt">): Promise<Proof> {
  const state = loadState();
  const created: Proof = {
    ...proof,
    id: uid("proof"),
    createdAt: new Date().toISOString(),
  };
  state.proofs.push(created);
  saveState(state);
  return clone(created);
}

async function demoUpdateProof(id: string, patch: Partial<Proof>): Promise<void> {
  const state = loadState();
  const proof = state.proofs.find((p) => p.id === id);
  if (proof) Object.assign(proof, patch);
  saveState(state);
}

async function demoDeleteProof(id: string): Promise<void> {
  const state = loadState();
  state.proofs = state.proofs.filter((p) => p.id !== id);
  saveState(state);
}

async function demoTogglePin(id: string): Promise<void> {
  const state = loadState();
  const proof = state.proofs.find((p) => p.id === id);
  if (proof) proof.pinned = !proof.pinned;
  saveState(state);
}

async function demoGetPostedDays(year: number, month: number): Promise<string[]> {
  // month is 1-based (1 = January)
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const days = new Set<string>();
  loadState().proofs.forEach((p) => {
    if (p.date.startsWith(prefix)) days.add(p.date);
  });
  return [...days].sort();
}

function loadFollowing(): Set<string> {
  if (!isBrowser()) return new Set();
  try {
    const raw = window.localStorage.getItem(FOLLOW_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

async function demoIsFollowing(username: string): Promise<boolean> {
  return loadFollowing().has(username);
}

async function demoToggleFollow(username: string): Promise<boolean> {
  const following = loadFollowing();
  if (following.has(username)) following.delete(username);
  else following.add(username);
  if (isBrowser()) {
    try {
      window.localStorage.setItem(FOLLOW_KEY, JSON.stringify([...following]));
    } catch {
      // ignore
    }
  }
  return following.has(username);
}

// ---------------------------------------------------------------------------
// Public API — delegates to Supabase when configured, demo store otherwise.
// ---------------------------------------------------------------------------

export async function getProfile(): Promise<Profile> {
  if (sb.isSupabaseConfigured()) {
    const profile = await sb.getProfile();
    if (profile) return profile;
    // Configured but the owner profile is missing in the DB — fall back to
    // the demo profile so the UI still renders instead of going blank.
  }
  return demoGetProfile();
}

export async function getFolders(): Promise<Folder[]> {
  if (sb.isSupabaseConfigured()) return sb.getFolders();
  return demoGetFolders();
}

export async function addFolder(name: string, color?: string): Promise<Folder> {
  if (sb.isSupabaseConfigured()) return sb.addFolder(name, color);
  return demoAddFolder(name, color);
}

export async function renameFolder(id: string, name: string): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    await sb.renameFolder(id, name);
    return;
  }
  return demoRenameFolder(id, name);
}

export async function deleteFolder(id: string): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    // Keep the demo behaviour: proofs in a deleted folder move to the
    // first remaining folder instead of being orphaned.
    const folders = await sb.getFolders();
    const proofs = await sb.getProofs(id);
    const fallback = folders.find((f) => f.id !== id);
    await sb.deleteFolder(id);
    if (fallback) {
      await Promise.all(proofs.map((p) => sb.updateProof(p.id, { folderId: fallback.id })));
    }
    return;
  }
  return demoDeleteFolder(id);
}

export async function getSections(): Promise<Section[]> {
  if (sb.isSupabaseConfigured()) return sb.getSections();
  return demoGetSections();
}

export async function getSectionCards(sectionId: string): Promise<SectionCard[]> {
  if (sb.isSupabaseConfigured()) return sb.getSectionCards(sectionId);
  return demoGetSectionCards(sectionId);
}

export async function addSectionCard(card: Omit<SectionCard, "id" | "order">): Promise<SectionCard> {
  if (sb.isSupabaseConfigured()) return sb.addSectionCard(card.sectionId, card);
  return demoAddSectionCard(card);
}

export async function updateSectionCard(id: string, patch: Partial<SectionCard>): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    const narrowed: Partial<Pick<SectionCard, "title" | "description" | "linkLabel" | "linkUrl" | "dateLabel" | "order">> = {};
    if (patch.title !== undefined) narrowed.title = patch.title;
    if (patch.description !== undefined) narrowed.description = patch.description;
    if (patch.linkLabel !== undefined) narrowed.linkLabel = patch.linkLabel;
    if (patch.linkUrl !== undefined) narrowed.linkUrl = patch.linkUrl;
    if (patch.dateLabel !== undefined) narrowed.dateLabel = patch.dateLabel;
    if (patch.order !== undefined) narrowed.order = patch.order;
    await sb.updateSectionCard(id, narrowed);
    return;
  }
  return demoUpdateSectionCard(id, patch);
}

export async function deleteSectionCard(id: string): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    await sb.deleteSectionCard(id);
    return;
  }
  return demoDeleteSectionCard(id);
}

export async function moveSectionCard(id: string, direction: "up" | "down"): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    // The Supabase layer moves one card to an explicit order; find the card
    // and its neighbour, then swap their orders.
    const sections = await sb.getSections();
    let card: SectionCard | undefined;
    let siblings: SectionCard[] = [];
    for (const section of sections) {
      const cards = await sb.getSectionCards(section.id);
      const found = cards.find((c) => c.id === id);
      if (found) {
        card = found;
        siblings = cards;
        break;
      }
    }
    if (!card) return;
    const sorted = [...siblings].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((c) => c.id === id);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const other = sorted[swapIdx];
    await sb.moveSectionCard(card.id, card.sectionId, other.order);
    await sb.moveSectionCard(other.id, other.sectionId, card.order);
    return;
  }
  return demoMoveSectionCard(id, direction);
}

export async function getProofs(folderId?: string): Promise<Proof[]> {
  if (sb.isSupabaseConfigured()) return sb.getProofs(folderId);
  return demoGetProofs(folderId);
}

export async function addProof(proof: Omit<Proof, "id" | "createdAt">): Promise<Proof> {
  if (sb.isSupabaseConfigured()) return sb.addProof(proof);
  return demoAddProof(proof);
}

export async function updateProof(id: string, patch: Partial<Proof>): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    const input: Partial<sb.ProofInput> = {};
    if (patch.title !== undefined) input.title = patch.title;
    if (patch.description !== undefined) input.description = patch.description;
    if (patch.photoUrl !== undefined) input.photoUrl = patch.photoUrl;
    if (patch.links !== undefined) input.links = patch.links;
    if (patch.date !== undefined) input.date = patch.date;
    if (patch.folderId !== undefined) input.folderId = patch.folderId;
    if (patch.pinned !== undefined) input.pinned = patch.pinned;
    await sb.updateProof(id, input);
    return;
  }
  return demoUpdateProof(id, patch);
}

export async function deleteProof(id: string): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    await sb.deleteProof(id);
    return;
  }
  return demoDeleteProof(id);
}

export async function togglePin(id: string): Promise<void> {
  if (sb.isSupabaseConfigured()) {
    await sb.togglePin(id);
    return;
  }
  return demoTogglePin(id);
}

export async function getPostedDays(year: number, month: number): Promise<string[]> {
  if (sb.isSupabaseConfigured()) {
    const prefix = `${year}-${String(month).padStart(2, "0")}-`;
    const all = await sb.getPostedDays();
    return all.filter((d) => d.startsWith(prefix));
  }
  return demoGetPostedDays(year, month);
}

export async function isFollowing(username: string): Promise<boolean> {
  if (sb.isSupabaseConfigured()) {
    const targetId = await sb.getProfileIdByUsername(username);
    if (targetId) return sb.isFollowing(targetId);
    // Username not in the DB (e.g. the demo 'subash' handle) — fall through
    // to the local follow state so the button still works.
  }
  return demoIsFollowing(username);
}

export async function toggleFollow(username: string): Promise<boolean> {
  if (sb.isSupabaseConfigured()) {
    const targetId = await sb.getProfileIdByUsername(username);
    if (targetId) return sb.toggleFollow(targetId);
    // Username not in the DB — fall through to the local follow state.
  }
  return demoToggleFollow(username);
}
