import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client. This module is imported only from route handlers, so the
 * key never reaches the browser bundle. It is used for server-only operations:
 * resolving usernames, account creation/deletion, and durable rate limiting.
 */
export function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Anon client used server-side to exchange a password for a session. */
export function anonClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

// ------------------------------------------------------------- rate limiting

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

/**
 * Fast in-memory fallback limiter used when Supabase service-role credentials
 * or the 007_rate_limits migration are not yet available.
 */
export function tooManyAttempts(key: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  return bucket.count > MAX_ATTEMPTS;
}

/**
 * Durable cross-instance rate limiter backed by Supabase RPC `check_rate_limit`
 * (migration 007_rate_limits.sql). Gracefully falls back to in-memory limiting
 * if the RPC or service-role key is not configured yet.
 */
export async function checkRateLimit(
  key: string,
  max = MAX_ATTEMPTS,
  windowSeconds = Math.floor(WINDOW_MS / 1000),
): Promise<boolean> {
  const admin = adminClient();
  if (admin) {
    try {
      const { data, error } = await admin.rpc("check_rate_limit", {
        p_key: key,
        p_max: max,
        p_window_seconds: windowSeconds,
      });
      if (!error && typeof data === "boolean") return data;
    } catch {
      /* fall through to in-memory fallback */
    }
  }
  return tooManyAttempts(key);
}

export function clientKey(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return ip;
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}
