import { adminClient, checkRateLimit, clientKey, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

const BUCKET = "proof-photos";

/**
 * Permanently deletes the authenticated user's uploaded media and Auth account.
 * All app tables (profiles, folders, sections, section_cards, proofs,
 * proof_reactions, proof_notes) cascade on delete from auth.users.
 */
export async function POST(req: Request) {
  if (await checkRateLimit(`acct-del|${clientKey(req)}`, 5, 600)) {
    return jsonError("Too many attempts. Try again shortly.", 429);
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return jsonError("Sign in required.", 401);

  const body = (await req.json().catch(() => ({}))) as { confirm?: string };
  if (body.confirm !== "DELETE") {
    return jsonError("Type DELETE to confirm permanent account removal.", 400);
  }

  const admin = adminClient();
  if (!admin) return jsonError("Account deletion is not configured on this server.", 503);

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  const userId = userData?.user?.id;
  if (userErr || !userId) return jsonError("Invalid or expired session.", 401);

  // Best-effort cleanup of uploaded files under <userId>/ (and one nested folder level).
  try {
    const { data: entries } = await admin.storage.from(BUCKET).list(userId, { limit: 1000 });
    if (entries && entries.length > 0) {
      const toRemove: string[] = [];
      for (const entry of entries) {
        const path = `${userId}/${entry.name}`;
        if (entry.id === null) {
          const { data: nested } = await admin.storage.from(BUCKET).list(path, { limit: 1000 });
          if (nested) {
            for (const child of nested) {
              if (child.id !== null) toRemove.push(`${path}/${child.name}`);
            }
          }
        } else {
          toRemove.push(path);
        }
      }
      if (toRemove.length > 0) {
        await admin.storage.from(BUCKET).remove(toRemove);
      }
    }
  } catch {
    /* proceed with account deletion even if storage cleanup fails */
  }

  const { error: delErr } = await admin.auth.admin.deleteUser(userId);
  if (delErr) {
    return jsonError(delErr.message || "Could not delete account.", 500);
  }

  return Response.json({ deleted: true });
}
