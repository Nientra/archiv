"use client";

// Likes and saves are kept on this device for now: there is no reactions table
// yet, and a button that pretends to save something it did not is worse than a
// button that honestly remembers locally.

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

export function isLiked(id: string): boolean {
  return read().liked.includes(id);
}

export function isSaved(id: string): boolean {
  return read().saved.includes(id);
}

export function toggle(kind: "liked" | "saved", id: string): boolean {
  const state = read();
  const list = state[kind];
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  write({ ...state, [kind]: next });
  return next.includes(id);
}
