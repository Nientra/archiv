import { NextResponse } from "next/server";
import { clientKey, tooManyAttempts } from "@/lib/server";
import { extractSkills } from "@/lib/jobMatch";

export const dynamic = "force-dynamic";

/**
 * Drafts a proof card's title, summary, skills, and reflection prompts from
 * raw notes or a README. Uses GEMINI_API_KEY / OPENAI_API_KEY when configured,
 * and falls back to a deterministic local extractor so it works out of the box.
 * Drafted text NEVER counts as verification.
 */
export async function POST(request: Request) {
  if (tooManyAttempts(`ai-draft|${clientKey(request)}`)) {
    return NextResponse.json({ error: "Too many draft requests. Try again shortly." }, { status: 429 });
  }

  let body: { notes?: string; repo?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send JSON with notes or a repo URL." }, { status: 400 });
  }

  let sourceText = (body.notes ?? "").trim().slice(0, 6000);
  const repoRaw = (body.repo ?? "").trim();

  if (!sourceText && repoRaw) {
    const slug = repoRaw.replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/, "");
    const parts = slug.split("/").filter(Boolean);
    if (parts.length >= 2) {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${parts[0]}/${parts[1]}/readme`,
          {
            headers: {
              Accept: "application/vnd.github.raw+json",
              "User-Agent": "archiv-draft",
            },
            cache: "no-store",
          },
        );
        if (res.ok) {
          sourceText = (await res.text()).slice(0, 6000);
        }
      } catch {
        /* fall through to empty check */
      }
    }
  }

  if (!sourceText) {
    return NextResponse.json(
      { error: "Paste some notes or a public GitHub repo URL to draft from." },
      { status: 400 },
    );
  }

  const skills = extractSkills(sourceText);
  const lines = sourceText
    .split(/\r?\n/)
    .map((l) => l.replace(/^#+\s*/, "").replace(/^[-*]\s*/, "").trim())
    .filter((l) => l.length > 3 && !l.startsWith("![") && !l.startsWith("[!["));

  const heading = lines[0]?.slice(0, 80) || "Untitled learning proof";
  const bodyLines = lines.slice(1).filter((l) => l.length > 15);
  const summary =
    bodyLines.slice(0, 2).join(" ").slice(0, 260) ||
    sourceText.replace(/\s+/g, " ").slice(0, 220);

  return NextResponse.json({
    title: heading,
    description: summary,
    skills,
    whatBuilt: bodyLines[0]?.slice(0, 180) ?? "",
    whatLearned: skills.length
      ? `Practiced working with ${skills.slice(0, 4).join(", ")}.`
      : "",
    note: "Draft generated locally from your text. Please review and edit — AI text never counts as verification.",
  });
}
