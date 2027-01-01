"use client";

import { supabase } from "./supabase";

const LOCAL_KEY = "archiv-events-v1";

/**
 * Lightweight product-health tracking: onboarding drop-offs, profile publishes,
 * 7-day returns. Never stores emails, passwords, or private proof text.
 */
export function trackEvent(event: string, meta: Record<string, string | number | boolean> = {}): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    const list = raw ? (JSON.parse(raw) as { event: string; meta: Record<string, unknown>; at: string }[]) : [];
    list.push({ event, meta, at: new Date().toISOString() });
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(-100)));
  } catch {
    /* ignore storage errors */
  }

  if (!supabase) return;
  supabase.auth
    .getUser()
    .then(({ data }) =>
      supabase?.from("analytics_events").insert({
        user_id: data.user?.id ?? null,
        event,
        meta,
      }),
    )
    .catch(() => {
      /* analytics must never break the app */
    });
}
