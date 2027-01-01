import { NextResponse } from "next/server";
import { adminClient } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * Scheduled recheck endpoint (for Vercel Cron or GitHub Actions).
 * Protected by CRON_SECRET when set. Downgrades dead Verified links back to
 * Self-attested so a badge never outlives its source.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization") ?? "";
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const admin = adminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service role key is not configured." }, { status: 503 });
  }

  const { data, error } = await admin
    .from("proofs")
    .select("id, verification")
    .eq("verification->>status", "verified")
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let checked = 0;
  let downgraded = 0;

  for (const row of (data ?? []) as { id: string; verification: { sourceUrl?: string } }[]) {
    const url = row.verification?.sourceUrl;
    if (!url || !/^https?:\/\//i.test(url)) continue;
    checked += 1;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "archiv-recheck" },
      });
      clearTimeout(timer);
      if (res.status === 404 || res.status === 410) {
        await admin
          .from("proofs")
          .update({
            verification: {
              status: "self",
              fact: `Source returned ${res.status} on ${new Date().toISOString().slice(0, 10)}`,
              checkedAt: new Date().toISOString(),
            },
          })
          .eq("id", row.id);
        downgraded += 1;
      }
    } catch {
      // Transient network errors do not downgrade a verified proof.
    }
  }

  return NextResponse.json({ ok: true, checked, downgraded });
}
