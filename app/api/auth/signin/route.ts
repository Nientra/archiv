import { adminClient, anonClient, checkRateLimit, clientKey, jsonError } from "@/lib/server";

/**
 * Password sign-in. The field takes either an email address or a username.
 * A username is resolved to its account here, on the server, with the service
 * role key, and the resolved address is never returned to the browser.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { identifier?: string; password?: string };
  const identifier = (body.identifier ?? "").trim();
  const password = body.password ?? "";

  const wrong = () => jsonError("Wrong username or password.", 401);

  if (!identifier || !password) return wrong();
  if (await checkRateLimit(`${clientKey(req)}|${identifier.toLowerCase()}`)) {
    return jsonError("Too many attempts. Try again in a few minutes.", 429);
  }

  const admin = adminClient();
  const anon = anonClient();
  if (!admin || !anon) return jsonError("Password sign-in is not set up on this site.", 503);

  let email: string | null = null;

  if (identifier.includes("@")) {
    email = identifier.toLowerCase();
  } else {
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", identifier)
      .maybeSingle();
    if (!profile) return wrong();
    const { data: user, error } = await admin.auth.admin.getUserById((profile as { id: string }).id);
    if (error || !user?.user?.email) return wrong();
    email = user.user.email;
  }

  const { data, error } = await anon.auth.signInWithPassword({ email, password });
  if (error || !data.session) return wrong();

  return Response.json({
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    },
  });
}
