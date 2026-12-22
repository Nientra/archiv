"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

/**
 * Magic-link landing page. Supabase puts the session in the URL; the client
 * picks it up (detectSessionInUrl), then we send the person to their profile.
 */
export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      router.replace("/");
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
