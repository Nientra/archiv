import { NextResponse } from "next/server";

// Checks that a certificate link is live: fetches the URL server-side and
// returns its page title (or final URL) as the fact. This is a live-link
// check only — it does NOT confirm the issuer, the holder, or that the
// certificate is real. The UI must say so.

export const dynamic = "force-dynamic";

function blockedHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h === "[::1]" || h === "::1") return true;
  if (/^127\./.test(h) || h.startsWith("10.") || h.startsWith("192.168.")) return true;
  const m = h.match(/^172\.(\d+)\./);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return true;
  return false;
}

export async function POST(request: Request) {
  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a certificate URL." }, { status: 400 });
  }

  const raw = (body.url ?? "").trim();
  if (!raw) {
    return NextResponse.json({ error: "Send a certificate URL." }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return NextResponse.json({ error: "That does not look like a URL." }, { status: 400 });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json({ error: "Only http(s) links can be checked." }, { status: 400 });
  }
  if (blockedHost(parsed.hostname)) {
    return NextResponse.json({ error: "That host cannot be checked." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(parsed.toString(), {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "archiv-verify",
      },
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ error: `That link answered ${res.status}.` }, { status: 502 });
    }

    const contentType = res.headers.get("content-type") ?? "";
    let fact = `Link is live · ${new URL(res.url).host}`;
    if (contentType.includes("html")) {
      const text = (await res.text()).slice(0, 200_000);
      const match = text.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
      if (match) fact = `Link is live · ${match[1].trim()}`;
    }

    return NextResponse.json({
      provider: "certificate",
      label: "Certificate",
      fact,
      sourceUrl: res.url,
    });
  } catch {
    return NextResponse.json({ error: "That link could not be reached. Try again." }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
