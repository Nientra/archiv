"use client";

import { useCallback, useEffect, useState } from "react";
import { backendName, ensureProfile, loadBundle, loadBundleByUser } from "./store";
import { getSessionInfo, onAuthChange } from "./supabase";
import type { ProfileBundle } from "./types";

export interface Session {
  ready: boolean;
  userId: string | null;
  email: string | null;
  /** True when the account's email is confirmed (always true in demo mode). */
  confirmed: boolean;
  backend: "supabase" | "demo";
}

const DEMO_USER = "demo-user";

export function useSession(): Session {
  const backend = backendName();
  const [session, setSession] = useState<Session>({
    ready: backend === "demo",
    userId: backend === "demo" ? DEMO_USER : null,
    email: null,
    confirmed: backend === "demo",
    backend,
  });

  useEffect(() => {
    if (backend === "demo") return;
    let alive = true;

    async function sync() {
      const info = await getSessionInfo();
      if (!alive) return;
      if (info.userId) {
        try {
          await ensureProfile(info.userId, info.email);
        } catch {
          // profile creation failures surface on the profile page itself
        }
      }
      setSession({
        ready: true,
        userId: info.userId,
        email: info.email,
        confirmed: info.confirmed,
        backend,
      });
    }

    sync();
    const off = onAuthChange(() => {
      sync();
    });
    return () => {
      alive = false;
      off();
    };
  }, [backend]);

  return session;
}

export interface BundleState {
  bundle: ProfileBundle | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}

export function useBundle(username: string | null, viewerId: string | null, enabled = true): BundleState {
  const [bundle, setBundle] = useState<ProfileBundle | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const next = username
        ? await loadBundle(username, viewerId)
        : viewerId
          ? await loadBundleByUser(viewerId)
          : null;
      setBundle(next);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this profile.");
    } finally {
      setLoading(false);
    }
  }, [username, viewerId, enabled]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { bundle, loading, error, refresh };
}
