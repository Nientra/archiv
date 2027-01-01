import { NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";
import { checkRateLimit, clientKey } from "@/lib/server";

// Checks that a certificate link is live: fetches the URL server-side and
// returns its page title (or final URL) as the fact. This is a live-link
// check only — it does NOT confirm the issuer, the holder, or that the
// certificate is real. The UI must say so.
//
// Because the URL comes from a user, the fetch is treated as hostile: the host
// is resolved first and every address it answers with must be public, redirects
// are followed by hand so each hop is checked the same way, and the body is
// capped.

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 200_000;
const TIMEOUT_MS = 8_000;
const MAX_HOPS = 3;

function privateIPv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local, incl. cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true; // multicast and reserved
  return false;
}

function privateIPv6(address: string): boolean {
  const a = address.toLowerCase().split("%")[0];
  if (a === "::" || a === "::1") return true;
  if (a.startsWith("fe8") || a.startsWith("fe9") || a.startsWith("fea") || a.startsWith("feb")) return true; // link-local
  if (a.startsWith("fc") || a.startsWith("fd")) return true; // unique local
  if (a.startsWith("ff")) return true; // multicast
  const mapped = a.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return privateIPv4(mapped[1]);
  return false;
}

function blockedAddress(address: string): boolean {
  if (net.isIPv4(address)) return privateIPv4(address);
  if (net.isIPv6(address)) return privateIPv6(address);
  return true;
}

/** Resolve the host and refuse it if any answer is not a public address. */
async function hostIsPublic(hostname: string): Promise<boolean> {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (net.isIP(host)) return !blockedAddress(host);
  try {
    const answers = await dns.lookup(host, { all: true, verbatim: true });
    if (answers.length === 0) return false;
    return answers.every((entry) => !blockedAddress(entry.address));
  } catch {
    return false;
  }
}

function parseTarget(raw: string): URL | null {
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

/** Follow up to MAX_HOPS redirects, checking every hop before it is fetched. */
async function safeFetch(start: URL, signal: AbortSignal): Promise<Response | null> {
  let target = start;
  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    if (!(await hostIsPublic(target.hostname))) return null;
    const res = await fetch(target.toString(), {
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "archiv-verify" },
      redirect: "manual",
      signal,
      cache: "no-store",
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return res;
      const next = parseTarget(new URL(location, target).toString());
      if (!next) return null;
      target = next;
      continue;
    }
    return res;
  }
  return null;
}

/** Read at most MAX_BYTES of the body. */
async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
      if (total >= MAX_BYTES) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
  }
  return new TextDecoder().decode(Buffer.concat(chunks).subarray(0, MAX_BYTES));
}

export async function POST(request: Request) {
  if (await checkRateLimit(`verify-cert|${clientKey(request)}`)) {
    return NextResponse.json({ error: "Too many verification checks. Try again shortly." }, { status: 429 });
  }
  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a certificate URL." }, { status: 400 });
  }

  const target = parseTarget((body.url ?? "").trim());
  if (!target) {
    return NextResponse.json({ error: "That does not look like an http(s) link." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await safeFetch(target, controller.signal);
    if (!res) {
      return NextResponse.json({ error: "That host cannot be checked." }, { status: 400 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: `That link answered ${res.status}.` }, { status: 502 });
    }

    const contentType = res.headers.get("content-type") ?? "";
    let fact = `Link is live · ${new URL(res.url).host}`;
    if (contentType.includes("html")) {
      const text = await readCapped(res);
      const match = text.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
      if (match) fact = `Link is live · ${match[1].trim()}`;
    }

    return NextResponse.json({ provider: "certificate", label: "Certificate", fact, sourceUrl: res.url });
  } catch {
    return NextResponse.json({ error: "That link could not be reached. Try again." }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
