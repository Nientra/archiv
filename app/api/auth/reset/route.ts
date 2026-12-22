import { anonClient, clientKey, jsonError, tooManyAttempts } from "@/lib/server";

/**
 * Send a password-reset link to the account's email. The answer is always the
 * same, so it cannot be used to learn which addresses have accounts.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string };
  const email = (body.email ?? "").trim().toLowerCase();
  const origin = new URL(req.url).origin;

  if (tooManyAttempts(`reset|${clientKey(req)}`)) {
    return jsonError("Too many attempts. Try again in a few minutes.", 429);
  }
  if (!email.includes("@")) return jsonError("That email does not look right.", 400);

  const anon = anonClient();
  if (!anon) return jsonError("Accounts are not set up on this site.", 503);

  await anon.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  return Response.json({ ok: true });
}
