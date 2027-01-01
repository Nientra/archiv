import { NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/server";

// Fetches a public LeetCode profile's solved count. Public data only.
// LeetCode has no stable public REST API, so this uses the same GraphQL
// endpoint their own profile pages use; a failure is reported, never faked.

export const dynamic = "force-dynamic";

const QUERY = `
  query userStats($username: String!) {
    matchedUser(username: $username) {
      username
      submitStatsGlobal {
        acSubmissionNum { difficulty count }
      }
    }
  }
`;

interface LeetResponse {
  data?: {
    matchedUser?: {
      username: string;
      submitStatsGlobal?: { acSubmissionNum?: { difficulty: string; count: number }[] };
    } | null;
  };
}

export async function POST(request: Request) {
  if (await checkRateLimit(`verify-lc|${clientKey(request)}`)) {
    return NextResponse.json({ error: "Too many verification checks. Try again shortly." }, { status: 429 });
  }
  let body: { username?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a username." }, { status: 400 });
  }

  const username = (body.username ?? "").trim();
  if (!/^[A-Za-z0-9_-]{2,32}$/.test(username)) {
    return NextResponse.json({ error: "That does not look like a LeetCode username." }, { status: 400 });
  }

  try {
    const res = await fetch("https://leetcode.com/graphql/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: `https://leetcode.com/${username}/`,
        "User-Agent": "archiv-verify",
      },
      body: JSON.stringify({ query: QUERY, variables: { username } }),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ error: `LeetCode answered ${res.status}.` }, { status: 502 });
    }

    const json = (await res.json()) as LeetResponse;
    const user = json.data?.matchedUser;
    if (!user) {
      return NextResponse.json({ error: "No LeetCode user with that name." }, { status: 404 });
    }

    const stats = user.submitStatsGlobal?.acSubmissionNum ?? [];
    const total = stats.find((s) => s.difficulty === "All")?.count ?? 0;
    const medium = stats.find((s) => s.difficulty === "Medium")?.count ?? 0;
    const hard = stats.find((s) => s.difficulty === "Hard")?.count ?? 0;

    if (!total) {
      return NextResponse.json({ error: "That profile has no accepted submissions to show." }, { status: 404 });
    }

    return NextResponse.json({
      provider: "leetcode",
      label: "LeetCode",
      fact: `${total} solved · ${medium} medium · ${hard} hard`,
      sourceUrl: `https://leetcode.com/${user.username}/`,
    });
  } catch {
    return NextResponse.json({ error: "LeetCode could not be reached. Try again." }, { status: 502 });
  }
}
