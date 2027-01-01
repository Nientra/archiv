import { NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/server";

// Fetches public facts from GitHub so a proof can carry a real source.
// No token, no user data: only public repositories, read-only.

export const dynamic = "force-dynamic";

interface GithubRepo {
  full_name: string;
  html_url: string;
  pushed_at: string;
  stargazers_count: number;
  private: boolean;
}

interface GithubCommit {
  sha: string;
  commit: { author: { date: string }; message: string };
}

function normalise(input: string): string | null {
  const trimmed = input.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/, "");
  const parts = trimmed.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  if (!/^[\w.-]+$/.test(parts[0]) || !/^[\w.-]+$/.test(parts[1])) return null;
  return `${parts[0]}/${parts[1]}`;
}

export async function POST(request: Request) {
  if (await checkRateLimit(`verify-gh|${clientKey(request)}`)) {
    return NextResponse.json({ error: "Too many verification checks. Try again shortly." }, { status: 429 });
  }
  let body: { repo?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a repo." }, { status: 400 });
  }

  const repo = normalise(body.repo ?? "");
  if (!repo) {
    return NextResponse.json({ error: "Use owner/repo, or paste the repository URL." }, { status: 400 });
  }

  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "archiv-verify",
  };

  try {
    const repoRes = await fetch(`https://api.github.com/repos/${repo}`, {
      headers,
      cache: "no-store",
    });

    if (repoRes.status === 404) {
      return NextResponse.json({ error: "That repository is private or does not exist." }, { status: 404 });
    }
    if (!repoRes.ok) {
      return NextResponse.json({ error: `GitHub answered ${repoRes.status}.` }, { status: 502 });
    }

    const data = (await repoRes.json()) as GithubRepo;
    if (data.private) {
      return NextResponse.json({ error: "That repository is private, so a visitor could not check it." }, { status: 400 });
    }

    const commitsRes = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=1`, {
      headers,
      cache: "no-store",
    });
    const commits = commitsRes.ok ? ((await commitsRes.json()) as GithubCommit[]) : [];
    const last = commits[0];

    const fact = last
      ? `public repo · last commit ${last.sha.slice(0, 7)} · ${new Date(last.commit.author.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
      : `public repo · pushed ${new Date(data.pushed_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;

    return NextResponse.json({
      provider: "github",
      label: "GitHub",
      fact,
      sourceUrl: data.html_url,
    });
  } catch {
    return NextResponse.json({ error: "GitHub could not be reached. Try again." }, { status: 502 });
  }
}
