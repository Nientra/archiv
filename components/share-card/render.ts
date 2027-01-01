"use client";

import QRCode from "qrcode";
import type { Profile, Proof, SectionCard } from "@/lib/types";
import { formatDateLabel } from "@/lib/format";

// ---------------------------------------------------------------------------
// Share-card renderer. One canvas, five layouts ("styles") of the same card,
// all 1080x1350 so a download, a copy and a Web Share are the same image.
// The style is picked in the dialog; the data and the fallbacks live here so
// every style survives a profile with no banner photo, no proofs and no goal.
// ---------------------------------------------------------------------------

export type ShareCardProps =
  | { kind: "proof"; proof: Proof; folderName?: string; username?: string; compact?: boolean; wide?: boolean }
  | { kind: "skill"; card: SectionCard; username?: string; compact?: boolean; wide?: boolean }
  | { kind: "goal"; profile: Profile; username?: string; compact?: boolean; wide?: boolean }
  | {
      kind: "profile";
      profile: Profile;
      stats: { folders: number; proofs: number; verified: number };
      username?: string;
      compact?: boolean;
      wide?: boolean;
    };

export type CardStyle = "photo" | "grid" | "poster" | "receipt" | "classic";

export const CARD_STYLES: { id: CardStyle; name: string; blurb: string }[] = [
  { id: "photo", name: "Photo", blurb: "Your banner fills the card" },
  { id: "grid", name: "Grid", blurb: "Numbers in tiles" },
  { id: "poster", name: "Poster", blurb: "Bold colour, big name" },
  { id: "receipt", name: "Receipt", blurb: "Paper ticket" },
  { id: "classic", name: "Classic", blurb: "Plain cream card" },
];

export const DEFAULT_CARD_STYLE: CardStyle = "classic";

export function isCardStyle(value: unknown): value is CardStyle {
  return CARD_STYLES.some((s) => s.id === value);
}

export const W = 1080;
export const H = 1350;
const MARGIN = 84;
const BAND_H = 240;
const STRIP_H = 196;
const CREAM = "#fdf6ec";
const COCOA = "#2c1a12";
const SAGE_INK = "#3c6b34";
const SAGE_BG = "#dcead2";
const SANS = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
const SERIF = `Georgia, "Times New Roman", serif`;
const MONO = `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;

export interface CardTheme {
  accent: string;
  accentDeep: string;
  paper: string;
  ink: string;
  muted: string;
  line: string;
  onAccent: string;
  dark: boolean;
}

const CARD_THEMES: Record<string, { light: CardTheme; dark: CardTheme }> = {
  warm: {
    light: { accent: "#e07a3f", accentDeep: "#d96f2a", paper: "#fdf6ec", ink: "#2c1a12", muted: "#8a6a52", line: "#f0ddc4", onAccent: "#fffdf8", dark: false },
    dark: { accent: "#f0975c", accentDeep: "#f6ab77", paper: "#171310", ink: "#f6efe7", muted: "#bda895", line: "#33291f", onAccent: "#1a1108", dark: true },
  },
  slate: {
    light: { accent: "#2f6fed", accentDeep: "#2258c4", paper: "#f5f8fd", ink: "#10192b", muted: "#5b6b85", line: "#dde5f3", onAccent: "#ffffff", dark: false },
    dark: { accent: "#7aa7ff", accentDeep: "#9dbdff", paper: "#0f1420", ink: "#e8eefb", muted: "#9aabc7", line: "#232d40", onAccent: "#08101f", dark: true },
  },
  moss: {
    light: { accent: "#4f7f2e", accentDeep: "#3d6622", paper: "#f8faf2", ink: "#1b2416", muted: "#5d6b4d", line: "#e2ead4", onAccent: "#fdfef8", dark: false },
    dark: { accent: "#9ccb6a", accentDeep: "#b6dc8c", paper: "#12160f", ink: "#eaf2e0", muted: "#a6b894", line: "#28301f", onAccent: "#0d1208", dark: true },
  },
  ink: {
    light: { accent: "#1f1f1f", accentDeep: "#000000", paper: "#faf9f6", ink: "#14130f", muted: "#6a665c", line: "#e4e1d8", onAccent: "#fffdf8", dark: false },
    dark: { accent: "#f0f0f0", accentDeep: "#ffffff", paper: "#141414", ink: "#f5f5f5", muted: "#b0b0b0", line: "#2a2a2a", onAccent: "#131313", dark: true },
  },
};

const DEFAULT_THEME = CARD_THEMES.warm.light;
const STRENGTH_ALPHA: Record<string, number> = { faint: 0.86, balanced: 0.7, bold: 0.48 };
const CONTENT_TOP = 508;

/** Preview aid: ?cardTheme=ink&cardMode=dark renders the card in that theme
    without saving anything to the profile. Inert without the parameter. */
function previewTheme(): CardTheme | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const theme = params.get("cardTheme");
    if (!theme || !CARD_THEMES[theme]) return null;
    const mode = params.get("cardMode") === "dark" ? "dark" : "light";
    return CARD_THEMES[theme][mode];
  } catch {
    return null;
  }
}

/** The card wears the profile's own theme, so a shared image looks like the page it came from. */
export function cardTheme(profile?: Pick<Profile, "theme" | "themeMode"> | null): CardTheme {
  const preview = previewTheme();
  if (preview) return preview;
  if (!profile) return DEFAULT_THEME;
  const pair = CARD_THEMES[profile.theme] ?? CARD_THEMES.warm;
  return profile.themeMode === "dark" ? pair.dark : pair.light;
}

function profileUrl(username: string): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "https://archiv-drab.vercel.app";
  const host = raw.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `https://${host}/u/${username}`;
}

export function profileLink(username: string): string {
  return profileUrl(username).replace(/^https?:\/\//, "");
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "card"
  );
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function initialsOf(text: string): string {
  const parts = (text || "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (!parts.length) return "A";
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
  } catch {
    // older canvas: plain tracking
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = (text || "").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x - (dw - w) / 2, y - (dh - h) / 2, dw, dh);
}

async function loadImage(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("image load failed"));
      img.src = url;
    });
    return img;
  } catch {
    return null;
  }
}

const qrCache = new Map<string, Promise<HTMLImageElement | null>>();

function qrImage(url: string, dark = COCOA, light = CREAM): Promise<HTMLImageElement | null> {
  const key = `${url}|${dark}|${light}`;
  const cached = qrCache.get(key);
  if (cached) return cached;
  const job = (async () => {
    try {
      const dataUrl = await QRCode.toDataURL(url, { width: 360, margin: 1, color: { dark, light } });
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("qr load failed"));
        img.src = dataUrl;
      });
      return img;
    } catch {
      return null;
    }
  })();
  qrCache.set(key, job);
  return job;
}

/** Gradient panel + initials, the fallback for every style when there is no photo. */
function drawFallbackPanel(
  ctx: CanvasRenderingContext2D,
  t: CardTheme,
  initials: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 0,
) {
  ctx.save();
  if (radius) {
    roundRect(ctx, x, y, w, h, radius);
    ctx.clip();
  }
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, t.accent);
  grad.addColorStop(1, t.accentDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x + w * 0.82, y + h * 0.24, Math.min(w, h) * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w * 0.16, y + h * 0.86, Math.min(w, h) * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const size = Math.min(h * 0.42, w * 0.26);
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.fillText(initials, x + w / 2, y + h / 2);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The card's data, normalised for every style.
// ---------------------------------------------------------------------------

export interface CardModel {
  kicker: string;
  title: string;
  subtitle?: string;
  meta: string[];
  stats?: { folders: number; proofs: number; verified: number };
  goal?: { title: string; progress: number };
  verification?: { status: string; sourceUrl?: string };
  photo: HTMLImageElement | null;
  banner: HTMLImageElement | null;
  background: HTMLImageElement | null;
  strength?: string;
  username: string;
  initials: string;
  links?: string[];
}

async function cardArt(profile: Profile) {
  const [banner, background] = await Promise.all([loadImage(profile.bannerUrl), loadImage(profile.backgroundUrl)]);
  return { banner, background, strength: profile.backgroundStrength };
}

async function buildModel(props: ShareCardProps): Promise<CardModel> {
  if (props.kind === "profile") {
    const art = await cardArt(props.profile);
    const username = props.username || props.profile.username || "subash";
    return {
      kicker: "Proof profile",
      title: props.profile.name || "Your name",
      subtitle: props.profile.bio ? truncate(props.profile.bio, 150) : undefined,
      meta: [props.profile.location].filter(Boolean),
      stats: props.stats,
      goal: props.profile.goalTitle ? { title: props.profile.goalTitle, progress: clampPct(props.profile.goalProgress) } : undefined,
      photo: null,
      banner: art.banner,
      background: art.background,
      strength: art.strength,
      username,
      initials: initialsOf(props.profile.name),
      links: props.profile.links?.map((l) => l.label || l.url).filter(Boolean).slice(0, 4),
    };
  }
  if (props.kind === "proof") {
    const photo = await loadImage(props.proof.photoUrl ?? props.proof.photos?.[0]);
    const first = props.proof.links[0];
    return {
      kicker: "Daily proof",
      title: props.proof.title || "Untitled proof",
      subtitle: first
        ? `${first.label || "Proof link"} — ${truncate(first.url, 52)}`
        : props.proof.description
          ? truncate(props.proof.description, 140)
          : undefined,
      meta: [props.folderName, formatDateLabel(props.proof.date)].filter(Boolean) as string[],
      verification: props.proof.verification,
      photo,
      banner: null,
      background: null,
      username: props.username || "subash",
      initials: initialsOf(props.proof.title || "proof"),
    };
  }
  if (props.kind === "skill") {
    return {
      kicker: "Skill",
      title: props.card.title || "Untitled",
      subtitle: props.card.description || undefined,
      meta: [props.card.dateLabel, props.card.linkLabel].filter(Boolean) as string[],
      verification: props.card.verification,
      photo: null,
      banner: null,
      background: null,
      username: props.username || "subash",
      initials: initialsOf(props.card.title || "skill"),
    };
  }
  const art = await cardArt(props.profile);
  const title = props.profile.goalTitle || "Your goal";
  return {
    kicker: "Current goal",
    title,
    meta: [],
    goal: { title, progress: clampPct(props.profile.goalProgress) },
    photo: null,
    banner: art.banner,
    background: art.background,
    strength: art.strength,
    username: props.username || props.profile.username || "subash",
    initials: initialsOf(props.profile.name),
    links: props.profile.links?.map((l) => l.label || l.url).filter(Boolean).slice(0, 4),
  };
}

function heroImage(m: CardModel): HTMLImageElement | null {
  return m.banner ?? m.photo ?? null;
}

// ---------------------------------------------------------------------------
// Classic — the cream card Archiv shipped first.
// ---------------------------------------------------------------------------

function drawBase(ctx: CanvasRenderingContext2D, t: CardTheme, m: CardModel) {
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, W, H);

  if (m.background) {
    ctx.save();
    drawCover(ctx, m.background, 0, 0, W, H);
    ctx.fillStyle = t.paper;
    ctx.globalAlpha = STRENGTH_ALPHA[m.strength ?? "balanced"] ?? 0.7;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else {
    const blobs: [number, number, number][] = [
      [900, 620, 260],
      [130, 760, 210],
      [950, 1040, 230],
    ];
    for (const [x, y, r] of blobs) {
      ctx.fillStyle = t.accent;
      ctx.globalAlpha = t.dark ? 0.1 : 0.12;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const band = ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, t.accent);
  band.addColorStop(1, t.accentDeep);
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, BAND_H);

  ctx.fillStyle = t.onAccent;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 44px ${SANS}`;
  setSpacing(ctx, 7);
  ctx.fillText("ARCHIVV", W / 2, BAND_H / 2 - 14);
  setSpacing(ctx, 0);
  ctx.font = `italic 400 29px ${SERIF}`;
  ctx.globalAlpha = 0.9;
  ctx.fillText("your learning, archived", W / 2, BAND_H / 2 + 32);
  ctx.globalAlpha = 1;

  if (m.banner) {
    ctx.save();
    roundRect(ctx, 0, BAND_H, W, STRIP_H, 0);
    ctx.clip();
    drawCover(ctx, m.banner, 0, BAND_H, W, STRIP_H);
    ctx.restore();
  } else {
    drawFallbackPanel(ctx, t, m.initials, 0, BAND_H, W, STRIP_H);
  }
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, BAND_H + STRIP_H);
  ctx.lineTo(W, BAND_H + STRIP_H);
  ctx.stroke();

  ctx.fillStyle = t.paper;
  ctx.fillRect(0, BAND_H + STRIP_H, W, H - (BAND_H + STRIP_H));
  ctx.strokeStyle = t.line;
  ctx.beginPath();
  ctx.moveTo(0, BAND_H + STRIP_H);
  ctx.lineTo(W, BAND_H + STRIP_H);
  ctx.stroke();
}

function drawEyebrow(ctx: CanvasRenderingContext2D, t: CardTheme, text: string, y: number) {
  ctx.fillStyle = t.accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 30px ${SANS}`;
  setSpacing(ctx, 5);
  ctx.fillText(text.toUpperCase(), MARGIN, y);
  setSpacing(ctx, 0);
}

function drawTitle(ctx: CanvasRenderingContext2D, t: CardTheme, title: string, y: number): number {
  ctx.fillStyle = t.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 74px ${SERIF}`;
  const lines = wrapText(ctx, title, W - MARGIN * 2).slice(0, 4);
  lines.forEach((line, i) => ctx.fillText(line, MARGIN, y + i * 90));
  return y + Math.max(0, lines.length - 1) * 90;
}

function drawDetail(ctx: CanvasRenderingContext2D, t: CardTheme, text: string, y: number): number {
  ctx.fillStyle = t.muted;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `400 33px ${SANS}`;
  const lines = wrapText(ctx, text, W - MARGIN * 2).slice(0, 3);
  lines.forEach((line, i) => ctx.fillText(line, MARGIN, y + i * 48));
  return y + Math.max(0, lines.length - 1) * 48;
}

function drawVerification(
  ctx: CanvasRenderingContext2D,
  t: CardTheme,
  verification: { status: string; sourceUrl?: string },
  y: number,
): number {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (verification.status === "verified") {
    const label = "✓ Verified";
    ctx.font = `700 30px ${SANS}`;
    const pillW = ctx.measureText(label).width + 56;
    ctx.fillStyle = SAGE_BG;
    roundRect(ctx, MARGIN, y, pillW, 52, 26);
    ctx.fill();
    ctx.fillStyle = SAGE_INK;
    ctx.fillText(label, MARGIN + 28, y + 35);
    let next = y + 52 + 34;
    if (verification.sourceUrl) {
      next = drawDetail(ctx, t, `Checked against ${truncate(verification.sourceUrl, 46)}`, next + 8) + 6;
    }
    return next;
  }
  const label = "Self-attested";
  ctx.font = `700 30px ${SANS}`;
  const pillW = ctx.measureText(label).width + 56;
  ctx.fillStyle = t.dark ? "rgba(255,255,255,0.12)" : "#f3e7d3";
  roundRect(ctx, MARGIN, y, pillW, 52, 26);
  ctx.fill();
  ctx.fillStyle = t.muted;
  ctx.fillText(label, MARGIN + 28, y + 35);
  return y + 52 + 10;
}

function drawPhotoPanel(
  ctx: CanvasRenderingContext2D,
  t: CardTheme,
  img: HTMLImageElement | null,
  y: number,
  maxBottom: number,
): number {
  const gap = maxBottom - y;
  if (gap < 160) return y;
  const h = Math.min(gap, 320);
  const x = MARGIN;
  const w = W - MARGIN * 2;
  if (img) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 24);
    ctx.clip();
    drawCover(ctx, img, x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 24);
    ctx.stroke();
    return y + h + 28;
  }
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, t.accent);
  grad.addColorStop(1, t.accentDeep);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 24);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = t.accent;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(x + w - 130, y + h / 2, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  return y + h + 28;
}

function drawGoalBar(
  ctx: CanvasRenderingContext2D,
  t: CardTheme,
  progress: number,
  y: number,
  showPercent = true,
): number {
  const barY = y + 40;
  const barW = W - MARGIN * 2;
  const barH = 36;
  ctx.fillStyle = t.dark ? "rgba(255,255,255,0.14)" : "#faecd7";
  roundRect(ctx, MARGIN, barY, barW, barH, barH / 2);
  ctx.fill();
  if (progress > 0) {
    const grad = ctx.createLinearGradient(MARGIN, 0, MARGIN + barW, 0);
    grad.addColorStop(0, t.accent);
    grad.addColorStop(1, t.accentDeep);
    ctx.fillStyle = grad;
    roundRect(ctx, MARGIN, barY, Math.max(barH, (barW * progress) / 100), barH, barH / 2);
    ctx.fill();
  }
  const noteY = showPercent ? barY + barH + 116 : barY + barH + 62;
  if (showPercent) {
    ctx.fillStyle = t.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 40px ${SANS}`;
    ctx.fillText(`${progress}% there`, MARGIN, barY + barH + 62);
  }
  ctx.fillStyle = t.muted;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `400 33px ${SANS}`;
  ctx.fillText("One small proof at a time.", MARGIN, noteY);
  return noteY;
}

function drawStatsRow(
  ctx: CanvasRenderingContext2D,
  t: CardTheme,
  stats: { folders: number; proofs: number; verified: number },
  y: number,
  maxBottom: number,
): number {
  const need = 140;
  if (maxBottom - y < need) return y;
  const cols = [
    { n: stats.folders, label: "FOLDERS" },
    { n: stats.proofs, label: "PROOFS" },
    { n: stats.verified, label: "VERIFIED" },
  ];
  const colW = (W - MARGIN * 2) / 3;
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, y);
  ctx.lineTo(W - MARGIN, y);
  ctx.stroke();
  cols.forEach((c, i) => {
    const cx = MARGIN + colW * i;
    ctx.fillStyle = t.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 64px ${SERIF}`;
    ctx.fillText(String(c.n), cx, y + 78);
    ctx.fillStyle = t.muted;
    ctx.font = `700 26px ${SANS}`;
    setSpacing(ctx, 4);
    ctx.fillText(c.label, cx, y + 124);
    setSpacing(ctx, 0);
    if (i > 0) {
      ctx.strokeStyle = t.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 28, y + 18);
      ctx.lineTo(cx - 28, y + 124);
      ctx.stroke();
    }
  });
  return y + need;
}

function drawFooter(ctx: CanvasRenderingContext2D, t: CardTheme, username: string, qr: HTMLImageElement | null) {
  const dividerY = H - 215;
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, dividerY);
  ctx.lineTo(W - MARGIN, dividerY);
  ctx.stroke();

  if (qr) {
    ctx.drawImage(qr, W - MARGIN - 150, H - 195, 150, 150);
    ctx.fillStyle = t.muted;
    ctx.font = `400 21px ${SANS}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Scan to view", W - MARGIN, H - 22);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = t.ink;
  ctx.font = `700 42px ${SANS}`;
  ctx.fillText(`@${username}`, MARGIN, H - 125);
  ctx.fillStyle = t.muted;
  ctx.font = `400 30px ${SANS}`;
  ctx.fillText(profileLink(username), MARGIN, H - 72);
}

function drawClassic(ctx: CanvasRenderingContext2D, m: CardModel, t: CardTheme, qr: HTMLImageElement | null) {
  drawBase(ctx, t, m);
  drawEyebrow(ctx, t, m.kicker, CONTENT_TOP);
  let y = drawTitle(ctx, t, m.title, CONTENT_TOP + 108) + 56;

  for (const line of m.meta) {
    y = drawDetail(ctx, t, line, y) + 30;
  }
  if (m.subtitle) y = drawDetail(ctx, t, m.subtitle, y) + 40;
  if (m.verification) y = drawVerification(ctx, t, m.verification, y);

  if (m.goal) {
    if (m.goal.title !== m.title) {
      ctx.fillStyle = t.ink;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.font = `700 40px ${SANS}`;
      ctx.fillText(`${truncate(m.goal.title, 26)} — ${m.goal.progress}% there`, MARGIN, y + 8);
      y = drawGoalBar(ctx, t, m.goal.progress, y, false);
    } else {
      y = drawGoalBar(ctx, t, m.goal.progress, y, true);
    }
  }

  if (m.stats) y = drawStatsRow(ctx, t, m.stats, y + 44, H - 215 - 24);
  if (m.photo) drawPhotoPanel(ctx, t, m.photo, y, H - 215 - 24);

  drawFooter(ctx, t, m.username, qr);
}

// ---------------------------------------------------------------------------
// Photo — the banner (or the proof photo) runs full bleed behind the type.
// ---------------------------------------------------------------------------

function drawRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  progress: number,
  track: string,
  fill: string,
  width = 6,
) {
  const r = size / 2 - width;
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.lineWidth = width;
  ctx.strokeStyle = track;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  const sweep = (Math.max(0, Math.min(100, progress)) / 100) * Math.PI * 2;
  if (sweep > 0.001) {
    ctx.strokeStyle = fill;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.max(sweep, 0.02));
    ctx.stroke();
    ctx.lineCap = "butt";
  }
}

function drawPhoto(ctx: CanvasRenderingContext2D, m: CardModel, t: CardTheme, qr: HTMLImageElement | null) {
  const hero = heroImage(m);
  if (hero) {
    drawCover(ctx, hero, 0, 0, W, H);
  } else {
    drawFallbackPanel(ctx, t, m.initials, 0, 0, W, H);
  }
  const scrim = ctx.createLinearGradient(0, 0, 0, H);
  scrim.addColorStop(0, "rgba(10,8,7,0.72)");
  scrim.addColorStop(0.24, "rgba(10,8,7,0.12)");
  scrim.addColorStop(0.46, "rgba(10,8,7,0.3)");
  scrim.addColorStop(0.66, "rgba(10,8,7,0.9)");
  scrim.addColorStop(0.82, "#0c0a09");
  scrim.addColorStop(1, "#0c0a09");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  const padX = 76;
  ctx.fillStyle = t.accent;
  ctx.fillRect(padX, 66, 12, 12);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 22px ${SANS}`;
  setSpacing(ctx, 9);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("ARCHIVV", padX + 26, 73);
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.font = `600 19px ${SANS}`;
  ctx.fillText(m.kicker.toUpperCase(), W - padX, 73);
  setSpacing(ctx, 0);

  ctx.font = `900 128px ${SANS}`;
  const titleLines = wrapText(ctx, m.title.toUpperCase(), W - padX * 2).slice(0, 2);
  const titleH = titleLines.length * 118;
  const subtitleLines = m.subtitle ? wrapText(ctx, m.subtitle, W - padX * 2).slice(0, 2) : [];
  const subtitleH = subtitleLines.length * 42;

  const footerH = 172;
  const goalH = m.goal ? 64 : 0;
  const statsH = m.stats ? 104 : 0;
  const total =
    30 + 20 + titleH + (subtitleLines.length ? 16 + subtitleH : 0) + (statsH ? 30 + statsH : 0) + (goalH ? 26 + goalH : 0) + 34 + footerH;
  let y = H - 70 - total;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(255,255,255,0.74)";
  ctx.font = `700 21px ${SANS}`;
  setSpacing(ctx, 8);
  ctx.fillText(m.kicker.toUpperCase(), padX, y + 24);
  setSpacing(ctx, 0);
  y += 30 + 20;

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 128px ${SANS}`;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, padX, y + 100 + i * 118);
  });
  y += titleH;

  if (subtitleLines.length) {
    y += 16;
    ctx.fillStyle = "rgba(255,255,255,0.76)";
    ctx.font = `400 30px ${SANS}`;
    subtitleLines.forEach((line, i) => ctx.fillText(line, padX, y + 30 + i * 42));
    y += subtitleH;
  }

  if (m.stats) {
    y += 30;
    const cols: [number, string][] = [
      [m.stats.proofs, "PROOFS"],
      [m.stats.folders, "FOLDERS"],
      [m.stats.verified, "VERIFIED"],
    ];
    let cx = padX;
    cols.forEach(([n, label], i) => {
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 70px ${SANS}`;
      ctx.fillText(String(n), cx, y + 62);
      ctx.fillStyle = "rgba(255,255,255,0.56)";
      ctx.font = `600 19px ${SANS}`;
      setSpacing(ctx, 5);
      ctx.fillText(label, cx, y + 96);
      setSpacing(ctx, 0);
      const w = Math.max(ctx.measureText(label).width + 30, 110);
      if (i < cols.length - 1) {
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + w, y + 6);
        ctx.lineTo(cx + w, y + 96);
        ctx.stroke();
      }
      cx += w + 40;
    });
    y += statsH;
  }

  if (m.goal) {
    y += 26;
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y - 6);
    ctx.lineTo(W - padX, y - 6);
    ctx.stroke();
    drawRing(ctx, padX, y + 4, 56, m.goal.progress, "rgba(255,255,255,0.22)", t.accent, 6);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = `600 27px ${SANS}`;
    ctx.textAlign = "left";
    ctx.fillText(truncate(m.goal.title, 28), padX + 76, y + 40);
    ctx.textAlign = "right";
    ctx.fillStyle = t.accent;
    ctx.font = `800 38px ${SANS}`;
    ctx.fillText(`${m.goal.progress}%`, W - padX, y + 42);
    ctx.textAlign = "left";
    y += goalH;
  }

  y += 34;
  if (qr) {
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, W - padX - 172, y, 172, 172, 20);
    ctx.fill();
    ctx.drawImage(qr, W - padX - 160, y + 12, 148, 148);
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 42px ${SANS}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`@${m.username}`, padX, y + 112);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = `500 23px ${SANS}`;
  ctx.fillText(profileLink(m.username), padX, y + 152);
}

// ---------------------------------------------------------------------------
// Grid — cream page, photo card, then the numbers as tiles.
// ---------------------------------------------------------------------------

function drawGrid(ctx: CanvasRenderingContext2D, m: CardModel, t: CardTheme, qr: HTMLImageElement | null) {
  const pad = 64;
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = t.accent;
  ctx.fillRect(pad, 66, 12, 12);
  ctx.fillStyle = t.ink;
  ctx.font = `700 21px ${SANS}`;
  setSpacing(ctx, 9);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("ARCHIVV", pad + 26, 73);
  ctx.textAlign = "right";
  ctx.fillStyle = t.muted;
  ctx.font = `600 19px ${SANS}`;
  ctx.fillText(m.kicker.toUpperCase(), W - pad, 73);
  setSpacing(ctx, 0);

  const heroY = 108;
  const heroH = 440;
  const heroW = W - pad * 2;
  const hero = heroImage(m);
  if (hero) {
    ctx.save();
    roundRect(ctx, pad, heroY, heroW, heroH, 26);
    ctx.clip();
    drawCover(ctx, hero, pad, heroY, heroW, heroH);
    const scrim = ctx.createLinearGradient(0, heroY, 0, heroY + heroH);
    scrim.addColorStop(0, "rgba(16,12,9,0.18)");
    scrim.addColorStop(0.45, "rgba(16,12,9,0.28)");
    scrim.addColorStop(1, "rgba(16,12,9,0.9)");
    ctx.fillStyle = scrim;
    ctx.fillRect(pad, heroY, heroW, heroH);
    ctx.restore();
  } else {
    drawFallbackPanel(ctx, t, m.initials, pad, heroY, heroW, heroH, 26);
    ctx.save();
    roundRect(ctx, pad, heroY, heroW, heroH, 26);
    ctx.clip();
    const scrim = ctx.createLinearGradient(0, heroY, 0, heroY + heroH);
    scrim.addColorStop(0.4, "rgba(16,12,9,0)");
    scrim.addColorStop(1, "rgba(16,12,9,0.55)");
    ctx.fillStyle = scrim;
    ctx.fillRect(pad, heroY, heroW, heroH);
    ctx.restore();
  }

  if (m.meta[0]) {
    ctx.font = `600 17px ${SANS}`;
    const chipW = ctx.measureText(m.meta[0]).width + 36;
    ctx.fillStyle = "rgba(253,246,236,0.94)";
    roundRect(ctx, W - pad - 26 - chipW, heroY + 26, chipW, 44, 22);
    ctx.fill();
    ctx.fillStyle = t.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(m.meta[0], W - pad - 26 - chipW / 2, heroY + 49);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `900 84px ${SANS}`;
  const nameLines = wrapText(ctx, m.title.toUpperCase(), heroW - 80).slice(0, 2);
  const nameY = heroY + heroH - 34 - (nameLines.length - 1) * 86 - (m.subtitle ? 34 : 0);
  ctx.fillStyle = "#ffffff";
  nameLines.forEach((line, i) => ctx.fillText(line, pad + 40, nameY + i * 86));
  if (m.subtitle) {
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = `500 24px ${SANS}`;
    ctx.fillText(truncate(m.subtitle, 62), pad + 40, nameY + 34);
  }

  const tileY = heroY + heroH + 22;
  const gap = 18;
  const tileW = (heroW - gap) / 2;
  const tileH = 236;
  const tiles: { n?: number; label: string; ring?: number; title?: string; pct?: number; status?: string }[] = [];
  if (m.stats) {
    tiles.push({ n: m.stats.proofs, label: "PROOFS" });
    tiles.push({ n: m.stats.folders, label: "FOLDERS" });
    tiles.push({ n: m.stats.verified, label: "VERIFIED" });
  }
  if (m.goal) tiles.push({ label: "GOAL", ring: m.goal.progress, title: m.goal.title, pct: m.goal.progress });
  else if (m.verification) tiles.push({ label: "STATUS", status: m.verification.status === "verified" ? "Verified" : "Self-attested" });
  else tiles.push({ n: 0, label: "PROOFS" });

  tiles.slice(0, 4).forEach((tile, i) => {
    const x = pad + (i % 2) * (tileW + gap);
    const y = tileY + Math.floor(i / 2) * (tileH + gap);
    ctx.fillStyle = t.dark ? "rgba(255,255,255,0.05)" : "#fffdf8";
    roundRect(ctx, x, y, tileW, tileH, 22);
    ctx.fill();
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, tileW, tileH, 22);
    ctx.stroke();

    if (tile.ring !== undefined) {
      drawRing(ctx, x + 24, y + tileH / 2 - 32, 64, tile.ring, t.dark ? "rgba(255,255,255,0.16)" : "#efe2cd", t.accent, 7);
      ctx.fillStyle = t.ink;
      ctx.font = `700 22px ${SANS}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const lines = wrapText(ctx, truncate(tile.title ?? "Goal", 18), tileW - 130).slice(0, 2);
      lines.forEach((line, i) => ctx.fillText(line, x + 104, y + 74 + i * 28));
      ctx.fillStyle = t.muted;
      ctx.font = `600 16px ${SANS}`;
      setSpacing(ctx, 3);
      ctx.fillText("GOAL", x + 104, y + 74 + lines.length * 28 + 10);
      setSpacing(ctx, 0);
      ctx.fillStyle = t.accent;
      ctx.font = `800 44px ${SANS}`;
      ctx.textAlign = "right";
      ctx.fillText(`${tile.pct ?? 0}%`, x + tileW - 24, y + tileH - 28);
    } else if (tile.status) {
      ctx.fillStyle = t.ink;
      ctx.font = `700 30px ${SANS}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(tile.status, x + 26, y + 76);
      ctx.fillStyle = t.muted;
      ctx.font = `600 16px ${SANS}`;
      setSpacing(ctx, 4);
      ctx.fillText(tile.label, x + 26, y + tileH - 26);
      setSpacing(ctx, 0);
    } else {
      ctx.fillStyle = t.ink;
      ctx.font = `800 66px ${SANS}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(String(tile.n ?? 0), x + 26, y + 82);
      ctx.fillStyle = t.muted;
      ctx.font = `600 16px ${SANS}`;
      setSpacing(ctx, 4);
      ctx.fillText(tile.label, x + 26, y + tileH - 26);
      setSpacing(ctx, 0);
    }
  });

  const rowY = tileY + tileH * 2 + gap + 22;
  const extra = m.meta.slice(1);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (extra.length) {
    ctx.fillStyle = t.muted;
    ctx.font = `600 17px ${SANS}`;
    setSpacing(ctx, 4);
    ctx.fillText("ALSO", pad, rowY + 26);
    setSpacing(ctx, 0);
    let cx = pad + 90;
    for (const item of extra.slice(0, 3)) {
      ctx.font = `600 20px ${SANS}`;
      const w = ctx.measureText(item).width + 40;
      ctx.strokeStyle = t.line;
      ctx.lineWidth = 2;
      roundRect(ctx, cx, rowY, w, 48, 24);
      ctx.stroke();
      ctx.fillStyle = t.ink;
      ctx.fillText(item, cx + 20, rowY + 32);
      cx += w + 12;
    }
  }

  const footTop = H - 210;
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footTop);
  ctx.lineTo(W - pad, footTop);
  ctx.stroke();
  ctx.fillStyle = t.ink;
  ctx.font = `800 40px ${SANS}`;
  ctx.fillText(`@${m.username}`, pad, H - 118);
  ctx.fillStyle = t.muted;
  ctx.font = `500 22px ${SANS}`;
  ctx.fillText(profileLink(m.username), pad, H - 74);
  if (qr) {
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, W - pad - 146, footTop + 34, 146, 146, 16);
    ctx.fill();
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 2;
    roundRect(ctx, W - pad - 146, footTop + 34, 146, 146, 16);
    ctx.stroke();
    ctx.drawImage(qr, W - pad - 136, footTop + 44, 126, 126);
  }
}

// ---------------------------------------------------------------------------
// Poster — accent gradient, banner in a diagonal band, oversized name.
// ---------------------------------------------------------------------------

function drawPoster(ctx: CanvasRenderingContext2D, m: CardModel, t: CardTheme, qr: HTMLImageElement | null) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, t.accent);
  bg.addColorStop(0.55, t.accentDeep);
  bg.addColorStop(1, "#1b0f0a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const hero = heroImage(m);
  const bandH = 640;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, bandH * 0.76);
  ctx.lineTo(0, bandH);
  ctx.closePath();
  ctx.clip();
  if (hero) {
    drawCover(ctx, hero, 0, 0, W, bandH);
    ctx.fillStyle = "rgba(120,40,20,0.34)";
    ctx.fillRect(0, 0, W, bandH);
  } else {
    drawFallbackPanel(ctx, t, m.initials, 0, 0, W, bandH);
  }
  const fade = ctx.createLinearGradient(0, 0, 0, bandH);
  fade.addColorStop(0, "rgba(0,0,0,0.28)");
  fade.addColorStop(0.5, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(30,10,5,0.72)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, bandH);
  ctx.restore();

  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = `700 20px ${SANS}`;
  setSpacing(ctx, 10);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("ARCHIVV", W - 70, 54);

  ctx.save();
  ctx.translate(44, 980);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText(m.kicker.toUpperCase(), 0, 0);
  ctx.restore();
  setSpacing(ctx, 0);

  const left = 110;
  const right = 70;
  let y = 512;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = `700 19px ${SANS}`;
  setSpacing(ctx, 8);
  ctx.fillText(m.kicker.toUpperCase(), left, y);
  setSpacing(ctx, 0);

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 150px ${SANS}`;
  const titleLines = wrapText(ctx, m.title.toUpperCase(), W - left - right).slice(0, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, left, y + 148 + i * 132));
  y += 148 + (titleLines.length - 1) * 132;

  if (m.subtitle) {
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = `500 25px ${SANS}`;
    const subLines = wrapText(ctx, truncate(m.subtitle, 90), W - left - right).slice(0, 2);
    subLines.forEach((line, i) => ctx.fillText(line, left, y + 52 + i * 34));
    y += subLines.length * 34 + 26;
  } else {
    y += 26;
  }

  ctx.strokeStyle = "rgba(255,255,255,0.32)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, y + 18);
  ctx.lineTo(W - right, y + 18);
  ctx.stroke();
  y += 56;

  if (m.stats) {
    const cols: [number, string][] = [
      [m.stats.proofs, "PROOFS"],
      [m.stats.folders, "FOLDERS"],
      [m.stats.verified, "VERIFIED"],
    ];
    let cx = left;
    for (const [n, label] of cols) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 74px ${SANS}`;
      ctx.fillText(String(n), cx, y + 64);
      ctx.fillStyle = "rgba(255,255,255,0.66)";
      ctx.font = `600 16px ${SANS}`;
      setSpacing(ctx, 4);
      ctx.fillText(label, cx, y + 96);
      setSpacing(ctx, 0);
      cx += Math.max(ctx.measureText(label).width + 40, 140);
    }
    y += 140;
  }

  if (m.goal) {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = `600 19px ${SANS}`;
    setSpacing(ctx, 3);
    ctx.textAlign = "left";
    ctx.fillText(truncate(m.goal.title.toUpperCase(), 34), left, y + 18);
    ctx.textAlign = "right";
    ctx.fillText(`${m.goal.progress}%`, W - right, y + 18);
    setSpacing(ctx, 0);
    const trackY = y + 42;
    const trackW = W - left - right;
    ctx.fillStyle = "rgba(255,255,255,0.26)";
    roundRect(ctx, left, trackY, trackW, 6, 3);
    ctx.fill();
    const filled = Math.max(trackW * (m.goal.progress / 100), 10);
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, left, trackY, filled, 6, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.24)";
    ctx.beginPath();
    ctx.arc(left + filled, trackY + 3, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(left + filled, trackY + 3, 10, 0, Math.PI * 2);
    ctx.fill();
    y += 70;
  }

  if (m.verification) {
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = `700 18px ${SANS}`;
    setSpacing(ctx, 4);
    ctx.fillText(m.verification.status === "verified" ? "✓ VERIFIED" : "SELF-ATTESTED", left, y + 20);
    setSpacing(ctx, 0);
  }

  if (qr) {
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, W - right - 158, H - 218, 158, 158, 14);
    ctx.fill();
    ctx.drawImage(qr, W - right - 147, H - 207, 136, 136);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 40px ${SANS}`;
  ctx.fillText(`@${m.username}`, left, H - 112);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = `500 21px ${SANS}`;
  ctx.fillText(profileLink(m.username), left, H - 66);
}

// ---------------------------------------------------------------------------
// Receipt — paper ticket: mono type, dotted leaders, perforated edge.
// ---------------------------------------------------------------------------

function dottedLeader(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string) {
  ctx.fillStyle = color;
  for (let x = x1; x < x2; x += 14) {
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawReceipt(ctx: CanvasRenderingContext2D, m: CardModel, t: CardTheme, qr: HTMLImageElement | null) {
  const paper = t.dark ? "#100d0b" : "#efe4d2";
  const sheet = t.dark ? "#1c1712" : "#fffdf8";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  const x = 62;
  const w = W - x * 2;
  const top = 58;
  const bottom = H - 58;
  const h = bottom - top;
  ctx.fillStyle = sheet;
  roundRect(ctx, x, top, w, h, 10);
  ctx.fill();

  ctx.fillStyle = paper;
  for (let px = x + 26; px < x + w - 12; px += 34) {
    ctx.beginPath();
    ctx.arc(px, bottom, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const padX = x + 52;
  const innerW = w - 104;
  const rightX = x + w - 52;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = t.ink;
  ctx.font = `700 26px ${MONO}`;
  setSpacing(ctx, 2);
  ctx.fillText("ARCHIVV", padX, top + 76);
  ctx.textAlign = "right";
  ctx.fillStyle = t.muted;
  ctx.font = `500 20px ${MONO}`;
  ctx.fillText(m.kicker.toUpperCase(), rightX, top + 76);
  setSpacing(ctx, 0);

  let y = top + 108;
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
  for (let dx = padX; dx < rightX; dx += 18) {
    ctx.beginPath();
    ctx.moveTo(dx, y);
    ctx.lineTo(dx + 10, y);
    ctx.stroke();
  }
  y += 52;

  ctx.textAlign = "left";
  ctx.fillStyle = t.ink;
  ctx.font = `700 44px ${MONO}`;
  const titleLines = wrapText(ctx, m.title, innerW).slice(0, 3);
  titleLines.forEach((line, i) => ctx.fillText(line, padX, y + 34 + i * 56));
  y += titleLines.length * 56 + 16;

  if (m.meta.length) {
    ctx.fillStyle = t.muted;
    ctx.font = `400 22px ${MONO}`;
    for (const line of m.meta) {
      ctx.fillText(truncate(line, 52), padX, y + 18);
      y += 32;
    }
    y += 8;
  }

  if (m.subtitle) {
    ctx.fillStyle = t.ink;
    ctx.font = `400 23px ${MONO}`;
    const subLines = wrapText(ctx, m.subtitle, innerW).slice(0, 3);
    subLines.forEach((line, i) => ctx.fillText(line, padX, y + 22 + i * 32));
    y += subLines.length * 32 + 10;
  }

  y += 18;
  ctx.strokeStyle = t.line;
  for (let dx = padX; dx < rightX; dx += 18) {
    ctx.beginPath();
    ctx.moveTo(dx, y);
    ctx.lineTo(dx + 10, y);
    ctx.stroke();
  }
  y += 44;

  const row = (label: string, value: string) => {
    ctx.textAlign = "left";
    ctx.fillStyle = t.muted;
    ctx.font = `500 22px ${MONO}`;
    ctx.fillText(label, padX, y);
    const labelW = ctx.measureText(label).width;
    ctx.textAlign = "right";
    ctx.fillStyle = t.ink;
    ctx.font = `700 24px ${MONO}`;
    ctx.fillText(value, rightX, y);
    const valueW = ctx.measureText(value).width;
    dottedLeader(ctx, padX + labelW + 16, rightX - valueW - 16, y - 7, t.line);
    y += 40;
  };

  if (m.stats) {
    row("PROOFS", String(m.stats.proofs));
    row("FOLDERS", String(m.stats.folders));
    row("VERIFIED", String(m.stats.verified));
  }
  if (m.goal) row("GOAL", `${m.goal.progress}%`);
  if (m.verification) row("STATUS", m.verification.status === "verified" ? "VERIFIED" : "SELF-ATTESTED");

  y += 16;
  if (m.goal) {
    ctx.textAlign = "left";
    ctx.fillStyle = t.muted;
    ctx.font = `400 20px ${MONO}`;
    ctx.fillText(truncate(`GOAL: ${m.goal.title}`.toUpperCase(), 44), padX, y + 12);
    y += 40;
  }
  if (m.links?.length) {
    ctx.textAlign = "left";
    ctx.fillStyle = t.muted;
    ctx.font = `400 20px ${MONO}`;
    ctx.fillText(truncate(`LINKS: ${m.links.join(" · ").toUpperCase()}`, 44), padX, y + 12);
    y += 40;
  }

  // The stub is pinned to the bottom of the sheet so a short card still
  // reads as one receipt instead of a half-empty page.
  const stubTop = bottom - 320;
  ctx.strokeStyle = t.line;
  for (let dx = padX; dx < rightX; dx += 18) {
    ctx.beginPath();
    ctx.moveTo(dx, stubTop);
    ctx.lineTo(dx + 10, stubTop);
    ctx.stroke();
  }
  let sy = stubTop + 28;
  if (qr) {
    const size = 176;
    const qx = x + w / 2 - size / 2;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, qx, sy, size, size, 8);
    ctx.fill();
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 2;
    roundRect(ctx, qx, sy, size, size, 8);
    ctx.stroke();
    ctx.drawImage(qr, qx + 11, sy + 11, size - 22, size - 22);
    sy += size + 30;
  }
  ctx.textAlign = "center";
  ctx.fillStyle = t.muted;
  ctx.font = `500 20px ${MONO}`;
  setSpacing(ctx, 3);
  ctx.fillText("SCAN TO VIEW", x + w / 2, sy);
  setSpacing(ctx, 0);
  sy += 42;

  ctx.fillStyle = t.ink;
  ctx.font = `700 30px ${MONO}`;
  ctx.fillText(`@${m.username}`, x + w / 2, sy);
  ctx.fillStyle = t.muted;
  ctx.font = `400 19px ${MONO}`;
  ctx.fillText(profileLink(m.username), x + w / 2, sy + 30);

}

// ---------------------------------------------------------------------------

export function cardLabel(props: ShareCardProps): string {
  if (props.kind === "proof") return props.proof.title;
  if (props.kind === "skill") return props.card.title;
  if (props.kind === "goal") return props.profile.goalTitle;
  return props.profile.name || "profile";
}

export async function renderCard(
  props: ShareCardProps,
  style: CardStyle = DEFAULT_CARD_STYLE,
  scale = 1,
): Promise<HTMLCanvasElement> {
  const model = await buildModel(props);
  const theme =
    props.kind === "profile" || props.kind === "goal" ? cardTheme(props.profile) : DEFAULT_THEME;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  if (scale !== 1) ctx.scale(scale, scale);

  const url = profileUrl(model.username);
  const qr =
    style === "classic" ? await qrImage(url, COCOA, CREAM) : await qrImage(url, "#241c14", "#ffffff");

  if (style === "photo") drawPhoto(ctx, model, theme, qr);
  else if (style === "grid") drawGrid(ctx, model, theme, qr);
  else if (style === "poster") drawPoster(ctx, model, theme, qr);
  else if (style === "receipt") drawReceipt(ctx, model, theme, qr);
  else drawClassic(ctx, model, theme, qr);

  return canvas;
}
