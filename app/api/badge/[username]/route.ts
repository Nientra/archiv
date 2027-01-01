import { fetchProfileCounts, fetchPublicProfile } from "@/lib/og";

export const dynamic = "force-dynamic";

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

/** Embeddable SVG badge for GitHub READMEs and personal sites. */
export async function GET(
  _request: Request,
  { params }: { params: { username: string } },
) {
  const username = decodeURIComponent(params.username ?? "").toLowerCase();
  const profile = await fetchPublicProfile(username);
  const counts = profile ? await fetchProfileCounts(profile.id) : null;

  const label = "archivv";
  const value = counts
    ? `${counts.proofs} proofs · ${counts.verified} verified`
    : `@${username}`;

  const leftW = 62;
  const rightW = Math.max(96, value.length * 7 + 20);
  const totalW = leftW + rightW;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="24" role="img" aria-label="${esc(label)}: ${esc(value)}">
  <rect width="${totalW}" height="24" rx="6" fill="#2d241c"/>
  <rect x="${leftW}" width="${rightW}" height="24" rx="6" fill="#5d9151"/>
  <rect x="${leftW}" width="6" height="24" fill="#5d9151"/>
  <text x="${leftW / 2}" y="16" fill="#f7efe3" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" font-weight="700" text-anchor="middle">${esc(label)}</text>
  <text x="${leftW + rightW / 2}" y="16" fill="#ffffff" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" font-weight="600" text-anchor="middle">${esc(value)}</text>
</svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}
