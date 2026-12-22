import { adminClient, clientKey, jsonError, tooManyAttempts } from "@/lib/server";

export const maxDuration = 30;

const USERNAME = /^[a-z0-9_]{3,20}$/;
const MIN_PASSWORD = 8;

/**
 * Create an account with a chosen username and password. Failures are named when
 * the person can act on them (username taken, address already registered, weak
 * password); anything else stays vague.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    username?: string;
    password?: string;
  };
  const email = (body.email ?? "").trim().toLowerCase();
  const username = (body.username ?? "").trim().toLowerCase();
  const password = body.password ?? "";

  if (tooManyAttempts(`signup|${clientKey(req)}`)) {
    return jsonError("Too many attempts. Try again in a few minutes.", 429);
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return jsonError("That email does not look right.", 400);
  if (!USERNAME.test(username)) {
    return jsonError("Usernames are 3 to 20 letters, numbers or underscores.", 400);
  }
  if (password.length < MIN_PASSWORD) {
    return jsonError(`Passwords need at least ${MIN_PASSWORD} characters.`, 400);
  }

  const admin = adminClient();
  if (!admin) return jsonError("Accounts are not set up on this site.", 503);

  const { data: taken } = await admin.from("profiles").select("id").ilike("username", username).maybeSingle();
  if (taken) return jsonError("That username is taken.", 409);

  const started = Date.now();
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: false,
    user_metadata: { username },
  });
  console.log("signup createUser", { ms: Date.now() - started, status: error?.status ?? "ok" });

  if (error || !created?.user) {
    const message = error?.message ?? "Could not create the account.";
    // Say the real reason when it is something the person can act on.
    if (/already|registered|exists/i.test(message)) {
      return jsonError("That email already has an account. Sign in instead, or use the email link.", 409);
    }
    if (/password/i.test(message) && /weak|short|characters|length/i.test(message)) {
      return jsonError("That password is too weak. Use at least 8 characters.", 400);
    }
    console.error("signup createUser failed", message);
    return jsonError("We could not create the account just now. Try again in a moment.", 502);
  }

  // The handle_new_user trigger has already made a profile from the email local
  // part, so rename it to the username this person chose. If the trigger is not
  // there (a fresh database), insert the row instead.
  const displayName = username.charAt(0).toUpperCase() + username.slice(1);
  const { data: renamed, error: renameError } = await admin
    .from("profiles")
    .update({ username, name: displayName })
    .eq("id", created.user.id)
    .select("id");

  if (renameError && /duplicate|unique/i.test(renameError.message)) {
    return jsonError("That username was taken a moment ago. Try another.", 409);
  }
  if (renameError) return jsonError(renameError.message, 500);

  if (!renamed || renamed.length === 0) {
    const { error: insertError } = await admin.from("profiles").insert({
      id: created.user.id,
      username,
      name: displayName,
      bio: "",
      location: "",
      goal_title: "",
      goal_progress: 0,
    });
    if (insertError && !/duplicate|unique/i.test(insertError.message)) {
      return jsonError(insertError.message, 500);
    }
  }

  return Response.json({ ok: true, needsConfirmation: true });
}
