import { adminClient, anonClient, checkRateLimit, clientKey, jsonError } from "@/lib/server";

/**
 * Send a password-reset link to the account's email. The answer is always the
 * same, so it cannot be used to learn which addresses have accounts.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; username?: string };
  const identifier = (body.email ?? body.username ?? "").trim().toLowerCase();
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  const origin = configuredOrigin || new URL(req.url).origin;

  if (await checkRateLimit(`reset|${clientKey(req)}`)) {
    return jsonError("Too many attempts. Try again in a few minutes.", 429);
  }
  if (!identifier) return jsonError("Type your email or username.", 400);

  const anon = anonClient();
  if (!anon) return jsonError("Accounts are not set up on this site.", 503);

  const redirectTo = `${origin}/auth/callback?next=/reset-password`;
  // An email goes straight to Supabase. A username is resolved to the recovery
  // address on the account, so a username account can reset too.
  let email = identifier.includes("@") ? identifier : "";
  if (!email) {
    const admin = adminClient();
    if (admin) {
      const { data: row } = await admin
        .from("profiles")
        .select("id")
        .ilike("username", identifier)
        .maybeSingle();
      const id = (row as { id?: string } | null)?.id;
      if (id) {
        const { data: found } = await admin.auth.admin.getUserById(id);
        const meta = found?.user?.user_metadata as { recovery_email?: string } | undefined;
        const own = found?.user?.email ?? "";
        email = meta?.recovery_email || (own.endsWith("@users.archiv.invalid") ? "" : own);
      }
    }
  }

  // Always the same answer, so this cannot be used to learn which accounts exist.
  if (email) {
    await anon.auth.resetPasswordForEmail(email, { redirectTo });
  }
  return Response.json({ ok: true });
}
