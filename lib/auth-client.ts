"use client";

// Client half of the password flows. Everything that needs the service role key
// happens in /api/auth/*, never here.

import { supabase } from "./supabase";

function client() {
  if (!supabase) throw new Error("Accounts are not set up on this site.");
  return supabase;
}

const TIMEOUT_MS = 15000;

async function post<T>(path: string, body: unknown, timeoutMessage: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) throw new Error(timeoutMessage);
    throw new Error("Could not reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
  const raw = await res.text().catch(() => "");
  let json = {} as T & { error?: string };
  try {
    json = raw ? (JSON.parse(raw) as T & { error?: string }) : json;
  } catch {
    json = {} as T & { error?: string };
  }
  if (!res.ok) {
    throw new Error(json.error || `The server answered ${res.status}. Try again in a moment.`);
  }
  return json;
}

export async function passwordSignIn(identifier: string, password: string): Promise<void> {
  const data = await post<{ session: { access_token: string; refresh_token: string } }>(
    "/api/auth/signin",
    { identifier, password },
    "Signing in took too long. Try again.",
  );
  const { error } = await client().auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
  if (error) throw new Error("Signed in, but the session did not stick. Try again.");
}

export async function createAccount(email: string, username: string, password: string): Promise<void> {
  await post(
    "/api/auth/signup",
    { email, username, password },
    "The server took too long. If your address is right, check its inbox for a confirmation link, then sign in.",
  );
}

export async function requestPasswordReset(email: string): Promise<void> {
  await post("/api/auth/reset", { email }, "Sending the reset link took too long. Try again.");
}

export async function setNewPassword(password: string): Promise<void> {
  const { error } = await client().auth.updateUser({ password });
  if (error) throw new Error(error.message);
}
