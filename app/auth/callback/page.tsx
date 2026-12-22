"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

/**
 * Link landing page for both magic links and password-reset links. Supabase puts
 * the session in the URL; the client picks it up (detectSessionInUrl), then we
 * send the person on: to ?next= when a flow asked for one, otherwise the profile.
 */
export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    let done = false;
    const next =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") : null;
    const target = next && next.startsWith("/") ? next : "/";
    const finish = () => {
      if (done) return;
      done = true;
      router.replace(target);
    };

    if (!supabase) {
      finish();
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) finish();
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) finish();
    });

    const timer = setTimeout(finish, 4000);
    return () => {
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24">
      <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
      <p className="text-[12px]" style={{ color: "var(--muted)" }}>
        Signing you in…
      </p>
    </div>
  );
}
