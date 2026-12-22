"use client";

// The liked/saved toggle state for one proof.
//
// Supabase mode: the state lives in the proof_reactions table, read and
// written through the store, so a like survives a reload and works on any
// device. Demo mode: this browser's localStorage, exactly as before.

import { backendName, getMyReactions, setReaction } from "./store";

export interface MyReactionState {
  liked: boolean;
  saved: boolean;
}

export async function getMyReactionState(proofId: string): Promise<MyReactionState> {
  if (backendName() === "supabase") return getMyReactions(proofId);
  return { liked: isLiked(proofId), saved: isSaved(proofId) };
}

export async function setMyReaction(proofId: string, kind: "like" | "save", on: boolean): Promise<void> {
  if (backendName() === "supabase") {
    await setReaction(proofId, kind, on);
    return;
  }
  setLocal(kind === "like" ? "liked" : "saved", proofId, on);
}

// ---------------------------------------------------------------------------
// Demo-mode local state (localStorage). Kept for demo mode only.
// ---------------------------------------------------------------------------

const KEY = "archiv-reactions-v1";

interface State {
  liked: string[];
  saved: string[];
}

function read(): State {
  if (typeof window === "undefined") return { liked: [], saved: [] };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { liked: [], saved: [] };
    const parsed = JSON.parse(raw) as State;
    return {
      liked: Array.isArray(parsed.liked) ? parsed.liked : [],
      saved: Array.isArray(parsed.saved) ? parsed.saved : [],
    };
  } catch {
    return { liked: [], saved: [] };
  }
}

function write(state: State): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: the control still responds on screen
  }
}

function setLocal(kind: "liked" | "saved", id: string, on: boolean): void {
  const state = read();
  const list = state[kind];
  const next = on ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id);
  write({ ...state, [kind]: next });
}

export function isLiked(id: string): boolean {
  return read().liked.includes(id);
}

export function isSaved(id: string): boolean {
  return read().saved.includes(id);
}

export function toggle(kind: "liked" | "saved", id: string): boolean {
  const next = !read()[kind].includes(id);
  setLocal(kind, id, next);
  return next;
}
