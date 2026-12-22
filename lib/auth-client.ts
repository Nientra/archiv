"use client";

// Client half of the password flows. Everything that needs the service role key
// happens in /api/auth/*, never here.

import { supabase } from "./supabase";

function client() {
  if (!supabase) throw new Error("Accounts are not set up on this site.");
  return supabase;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error || "That did not work. Try again.");
  return json;
}

export async function passwordSignIn(identifier: string, password: string): Promise<void> {
  const data = await post<{ session: { access_token: string; refresh_token: string } }>(
    "/api/auth/signin",
    { identifier, password },
  );
  const { error } = await client().auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
  if (error) throw new Error("Signed in, but the session did not stick. Try again.");
}

export async function createAccount(email: string, username: string, password: string): Promise<void> {
  await post("/api/auth/signup", { email, username, password });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await post("/api/auth/reset", { email });
}

export async function setNewPassword(password: string): Promise<void> {
  const { error } = await client().auth.updateUser({ password });
  if (error) throw new Error(error.message);
}
