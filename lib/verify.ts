"use client";

// Client helpers for the two sources that can actually be fetched without a
// user token. The fetching happens server-side in app/api/verify/* so no
// third-party call is made from the visitor's browser.

export interface FetchedFact {
  provider: "github" | "leetcode" | "certificate";
  label: string;
  fact: string;
  sourceUrl: string;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === "string" ? data.error : "Could not fetch that source.");
  }
  return data as T;
}

export function verifyGithub(repo: string): Promise<FetchedFact> {
  return post<FetchedFact>("/api/verify/github", { repo });
}

export function verifyLeetcode(username: string): Promise<FetchedFact> {
  return post<FetchedFact>("/api/verify/leetcode", { username });
}
