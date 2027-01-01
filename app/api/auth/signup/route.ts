import { adminClient, checkRateLimit, clientKey, jsonError } from "@/lib/server";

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
  const requested = (body.username ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  // Two ways in: an email, or a username with a recovery email collected later
  // during onboarding. A username-only account still needs an address for
  // Supabase auth, so it gets an internal one that is never used to send.
  const byUsername = Boolean(requested) && !email;

  if (await checkRateLimit(`signup|${clientKey(req)}`)) {
    return jsonError("Too many attempts. Try again in a few minutes.", 429);
  }
  if (!byUsername && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return jsonError("That email does not look right.", 400);
  }
  // The username is optional now: sign-up is email and password, and the
  // handle is picked on the onboarding screen. Without one we start from the
  // email's local part and let the person change it a moment later.
  if (requested && !USERNAME.test(requested)) {
    return jsonError("Usernames are 3 to 20 letters, numbers or underscores.", 400);
  }
  if (byUsername && !USERNAME.test(requested)) {
    return jsonError("Usernames are 3 to 20 letters, numbers or underscores.", 400);
  }
  if (password.length < MIN_PASSWORD) {
    return jsonError(`Passwords need at least ${MIN_PASSWORD} characters.`, 400);
  }

  const admin = adminClient();
  if (!admin) return jsonError("Accounts are not set up on this site.", 503);

  if (requested) {
    const { data: taken } = await admin.from("profiles").select("id").ilike("username", requested).maybeSingle();
    if (taken) return jsonError("That username is taken.", 409);
  }

  const started = Date.now();
  const authEmail = byUsername ? `${requested}@users.archiv.invalid` : email;
  const requireConfirm = process.env.REQUIRE_EMAIL_CONFIRM === "true";
  const { data: created, error } = await admin.auth.admin.createUser({
    email: authEmail,
    password,
    // Username-only accounts have no real email to verify; email accounts
    // respect REQUIRE_EMAIL_CONFIRM=true when enabled in production.
    email_confirm: byUsername || !requireConfirm,
    // needs_onboarding keeps a half-finished sign-up honest: whoever drops out
    // before picking a handle is sent back into onboarding next time.
    user_metadata: {
      ...(requested ? { username: requested } : {}),
      username_chosen: Boolean(requested),
      needs_onboarding: true,
      // A username sign-up has no real address on file yet: onboarding asks
      // for one so a password reset has somewhere to go.
      needs_recovery_email: byUsername,
      ...(byUsername ? { account_mode: "username" } : { recovery_email: email }),
    },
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
  const username = requested || (await freeHandle(admin, email || "member@users.archiv.invalid"));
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

  return Response.json({ ok: true, username, mode: byUsername ? "username" : "email" });
}

/** A handle from the email's local part that no one has taken yet. */
async function freeHandle(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  email: string,
): Promise<string> {
  const base =
    email
      .split("@")[0]
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "")
      .slice(0, 16) || "member";
  const stem = base.length >= 3 ? base : `${base}_archiv`.slice(0, 20);
  for (let i = 0; i < 25; i += 1) {
    const candidate = i === 0 ? stem : `${stem}${i}`.slice(0, 20);
    const { data } = await admin.from("profiles").select("id").ilike("username", candidate).maybeSingle();
    if (!data) return candidate;
  }
  return `${stem.slice(0, 12)}${Date.now().toString().slice(-6)}`.slice(0, 20);
}
