import { NextResponse } from "next/server";
import { clientKey, tooManyAttempts } from "@/lib/server";

export const dynamic = "force-dynamic";

interface RawRepo {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  pushed_at: string;
  fork: boolean;
  topics?: string[];
}

export async function POST(request: Request) {
  if (tooManyAttempts(`gh-repos|${clientKey(request)}`)) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  let body: { username?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a GitHub username." }, { status: 400 });
  }

  const username = (body.username ?? "")
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\/.*$/, "");

  if (!/^[A-Za-z0-9-]{1,39}$/.test(username)) {
    return NextResponse.json({ error: "Enter a valid GitHub username." }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=20`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "archiv-import",
        },
        cache: "no-store",
      },
    );

    if (res.status === 404) {
      return NextResponse.json({ error: "GitHub user not found." }, { status: 404 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: `GitHub answered ${res.status}.` }, { status: 502 });
    }

    const repos = (await res.json()) as RawRepo[];
    const cleaned = repos
      .filter((r) => !r.fork)
      .slice(0, 15)
      .map((r) => ({
        name: r.name,
        fullName: r.full_name,
        url: r.html_url,
        description: r.description ?? "",
        language: r.language ?? "",
        stars: r.stargazers_count ?? 0,
        pushedAt: r.pushed_at,
        topics: Array.isArray(r.topics) ? r.topics.slice(0, 5) : [],
      }));

    return NextResponse.json({ username, repos: cleaned });
  } catch {
    return NextResponse.json({ error: "Could not reach GitHub right now." }, { status: 502 });
  }
}
