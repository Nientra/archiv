"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Copy, ImageDown, Loader2, Share2, X } from "lucide-react";
import type { Profile, Proof, SectionCard } from "@/lib/types";
import { formatDateLabel } from "@/lib/format";

// ---------------------------------------------------------------------------
// Share card — renders a designed PNG on an offscreen <canvas> (no libraries
// except `qrcode` for the QR code) and shows it first in a preview modal.
// Warm Goose style: cream background, sunset gradient band, serif display
// title, footer with the profile link and a real QR code to the public profile.
// A verified proof carries a green "✓ Verified" badge and the source it was
// checked against; anything else says "Self-attested" plainly.
// From the preview the owner can Share (Web Share with the file — the phone
// flow), Download, or Copy the image. Nothing is saved without asking.
// Works in demo mode — nothing here needs Supabase.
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

const W = 1080;
const H = 1350;
const MARGIN = 84;
const BAND_H = 240;
const STRIP_H = 196;
const CREAM = "#fdf6ec";
const COCOA = "#2c1a12";
const MUTED = "#8a6a52";
const ACCENT = "#e07a3f";
const SAGE_INK = "#3c6b34";
const SAGE_BG = "#dcead2";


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

/** How much of a background photo survives the paper wash. */
const STRENGTH_ALPHA: Record<string, number> = { faint: 0.86, balanced: 0.7, bold: 0.48 };

/** First line of card copy, below the band and the banner strip. */
const CONTENT_TOP = 508;

/** The profile's banner and background photos, loaded once per card. */
async function cardArt(profile: Profile) {
  const [banner, background] = await Promise.all([
    loadImage(profile.bannerUrl),
    loadImage(profile.backgroundUrl),
  ]);
  return { banner, background, strength: profile.backgroundStrength };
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

/** Draw an image covering a box, cropping the overflow (object-fit: cover). */
function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x - (dw - w) / 2, y - (dh - h) / 2, dw, dh);
}

const SANS = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
const SERIF = `Georgia, "Times New Roman", serif`;

// Profile link printed on the card: the deployed base URL when set,
// otherwise the live deployment.
function profileUrl(username: string): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "https://archiv-drab.vercel.app";
  const host = raw.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `https://${host}/u/${username}`;
}

function profileLink(username: string): string {
  return profileUrl(username).replace(/^https?:\/\//, "");
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "card"
  );
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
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

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function qrImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 300,
      margin: 1,
      color: { dark: COCOA, light: CREAM },
    });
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
}

function drawBase(
  ctx: CanvasRenderingContext2D,
  t: CardTheme,
  art: { banner?: HTMLImageElement | null; background?: HTMLImageElement | null; strength?: string } = {},
) {
  // Paper first, so a background photo never fights the type.
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, W, H);

  // The profile's background photo sits behind everything, washed by the
  // strength the owner picked.
  if (art.background) {
    ctx.save();
    ctx.globalAlpha = 1;
    drawCover(ctx, art.background, 0, 0, W, H);
    ctx.fillStyle = t.paper;
    ctx.globalAlpha = STRENGTH_ALPHA[art.strength ?? "balanced"] ?? 0.7;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else {
    // No photo: a couple of soft theme-tinted washes keep the paper alive.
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

  // Header band in the profile's accent.
  const band = ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, t.accent);
  band.addColorStop(1, t.accentDeep);
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, BAND_H);

  ctx.fillStyle = t.onAccent;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 44px ${SANS}`;
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "7px";
  } catch {
    // letterSpacing unsupported — plain text still renders fine
  }
  ctx.fillText("ARCHIV", W / 2, BAND_H / 2 - 14);
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
  } catch {
    // ignore
  }
  ctx.font = `italic 400 29px ${SERIF}`;
  ctx.globalAlpha = 0.9;
  ctx.fillText("your learning, archived", W / 2, BAND_H / 2 + 32);
  ctx.globalAlpha = 1;

  // The banner photo runs edge to edge as a strip under the band.
  if (art.banner) {
    ctx.save();
    roundRect(ctx, 0, BAND_H, W, STRIP_H, 0);
    ctx.clip();
    drawCover(ctx, art.banner, 0, BAND_H, W, STRIP_H);
    // A hairline of paper under the strip keeps it from melting into the type.
    ctx.restore();
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, BAND_H + STRIP_H);
    ctx.lineTo(W, BAND_H + STRIP_H);
    ctx.stroke();
  }

  // The text block gets its own paper surface. A washed photo behind type is
  // readable on a quiet photo and unreadable on a bright one, so the lower half
  // of the card is solid paper: the band and the banner strip stay as they are.
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, BAND_H + STRIP_H, W, H - (BAND_H + STRIP_H));
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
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
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "5px";
  } catch {
    // ignore
  }
  ctx.fillText(text.toUpperCase(), MARGIN, y);
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
  } catch {
    // ignore
  }
}

function drawTitle(ctx: CanvasRenderingContext2D, t: CardTheme, title: string, y: number): number {
  ctx.fillStyle = t.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 74px ${SERIF}`;
  const maxWidth = W - MARGIN * 2;
  const lines = wrapText(ctx, title, maxWidth).slice(0, 5);
  const lineHeight = 90;
  lines.forEach((line, i) => {
    ctx.fillText(line, MARGIN, y + i * lineHeight);
  });
  return y + (lines.length - 1) * lineHeight;
}

function drawDetail(ctx: CanvasRenderingContext2D, t: CardTheme, text: string, y: number): number {
  ctx.fillStyle = t.muted;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `400 33px ${SANS}`;
  const lines = wrapText(ctx, text, W - MARGIN * 2);
  const lineHeight = 48;
  lines.forEach((line, i) => {
    ctx.fillText(line, MARGIN, y + i * lineHeight);
  });
  return y + (lines.length - 1) * lineHeight;
}

/** Green "✓ Verified" pill + source line, or a plain "Self-attested" pill. */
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
    let next = y + 52 + 42;
    if (verification.sourceUrl) {
      ctx.fillStyle = t.muted;
      ctx.font = `400 28px ${SANS}`;
      next = drawDetail(ctx, t, `Checked against ${truncate(verification.sourceUrl, 46)}`, next) + 10;
    }
    return next;
  }
  ctx.font = `700 30px ${SANS}`;
  const label = "Self-attested";
  const pillW = ctx.measureText(label).width + 56;
  ctx.fillStyle = t.dark ? "rgba(255,255,255,0.12)" : "#f3e7d3";
  roundRect(ctx, MARGIN, y, pillW, 52, 26);
  ctx.fill();
  ctx.fillStyle = t.muted;
  ctx.fillText(label, MARGIN + 28, y + 35);
  return y + 52 + 10;
}

/** The middle of the card was empty cream. A proof with a photo gets the
    photo, wide and rounded, filling the gap above the footer; a proof
    without one gets a small sunset panel instead, so neither card is a
    blank sheet. Skips itself when a long title leaves no room. */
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
  // No photo: a soft sunset panel — a peach wash, a sun disc, two clouds.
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
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(x + 170, y + h * 0.38, 120, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 300, y + h * 0.62, 90, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  return y + h + 28;
}

function drawFooter(ctx: CanvasRenderingContext2D, t: CardTheme, username: string, qr: HTMLImageElement | null) {
  const dividerY = H - 215;
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, dividerY);
  ctx.lineTo(W - MARGIN, dividerY);
  ctx.stroke();

  // QR code, bottom right — a real code to the public profile.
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

async function renderProofCard(props: Extract<ShareCardProps, { kind: "proof" }>): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const t = DEFAULT_THEME;
  drawBase(ctx, t);
  drawEyebrow(ctx, t, "Daily proof", CONTENT_TOP);
  const titleBottom = drawTitle(ctx, t, props.proof.title, CONTENT_TOP + 108);

  let y = titleBottom + 56;
  const meta = [props.folderName, formatDateLabel(props.proof.date)].filter(Boolean).join("  ·  ");
  if (meta) y = drawDetail(ctx, t, meta, y) + 56;
  const firstLink = props.proof.links[0];
  if (firstLink) {
    y = drawDetail(ctx, t, `${firstLink.label || "Proof link"} — ${truncate(firstLink.url, 52)}`, y) + 40;
  } else if (props.proof.description) {
    y = drawDetail(ctx, t, truncate(props.proof.description, 140), y) + 40;
  }
  y = drawVerification(ctx, t, props.proof.verification, y);
  const photo = await loadImage(props.proof.photoUrl ?? props.proof.photos?.[0]);
  drawPhotoPanel(ctx, t, photo, y, H - 215 - 24);

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, t, props.username ?? "subash", qr);
  return canvas;
}

async function renderSkillCard(props: Extract<ShareCardProps, { kind: "skill" }>): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const t = DEFAULT_THEME;
  drawBase(ctx, t);
  drawEyebrow(ctx, t, "Skill", CONTENT_TOP);
  const titleBottom = drawTitle(ctx, t, props.card.title, CONTENT_TOP + 108);

  let y = titleBottom + 56;
  if (props.card.description) y = drawDetail(ctx, t, props.card.description, y) + 56;
  const meta = [props.card.dateLabel, props.card.linkLabel].filter(Boolean).join("  ·  ");
  if (meta) y = drawDetail(ctx, t, meta, y) + 40;
  y = drawVerification(ctx, t, props.card.verification, y);

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, t, props.username ?? "subash", qr);
  return canvas;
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

/** Three stat columns (folders · proofs · verified) fill the middle of the
    profile card — the numbers were passed in but never drawn. Skips itself
    when a long bio or goal leaves no room above the footer. */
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
    try {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "4px";
    } catch {
      // ignore
    }
    ctx.fillText(c.label, cx, y + 124);
    try {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
    } catch {
      // ignore
    }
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

async function renderGoalCard(props: Extract<ShareCardProps, { kind: "goal" }>): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const t = cardTheme(props.profile);
  const art = await cardArt(props.profile);
  drawBase(ctx, t, art);
  drawEyebrow(ctx, t, "Current goal", CONTENT_TOP);
  const titleBottom = drawTitle(ctx, t, props.profile.goalTitle, CONTENT_TOP + 108);
  const progress = Math.max(0, Math.min(100, props.profile.goalProgress));
  drawGoalBar(ctx, t, progress, titleBottom + 44);

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, t, props.username ?? "subash", qr);
  return canvas;
}

async function renderProfileCard(props: Extract<ShareCardProps, { kind: "profile" }>): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const t = cardTheme(props.profile);
  const art = await cardArt(props.profile);
  drawBase(ctx, t, art);
  drawEyebrow(ctx, t, "Proof profile", CONTENT_TOP);
  const titleBottom = drawTitle(ctx, t, props.profile.name || "Subash", CONTENT_TOP + 108);

  let y = titleBottom + 56;
  if (props.profile.bio) y = drawDetail(ctx, t, truncate(props.profile.bio, 160), y) + 56;
  if (props.profile.goalTitle) {
    const progress = Math.max(0, Math.min(100, props.profile.goalProgress));
    ctx.fillStyle = t.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 40px ${SANS}`;
    ctx.fillText(`${props.profile.goalTitle} — ${progress}% there`, MARGIN, y);
    y = drawGoalBar(ctx, t, progress, y + 8, false);
  }
  drawStatsRow(ctx, t, props.stats, y + 44, H - 215 - 24);

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, t, props.username ?? "subash", qr);
  return canvas;
}

async function renderCard(props: ShareCardProps): Promise<HTMLCanvasElement> {
  if (props.kind === "proof") return renderProofCard(props);
  if (props.kind === "skill") return renderSkillCard(props);
  if (props.kind === "goal") return renderGoalCard(props);
  return renderProfileCard(props);
}

function cardLabel(props: ShareCardProps): string {
  if (props.kind === "proof") return props.proof.title;
  if (props.kind === "skill") return props.card.title;
  if (props.kind === "goal") return props.profile.goalTitle;
  return props.profile.name || "profile";
}

export default function ShareCardButton(props: ShareCardProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ url: string; blob: Blob; filename: string } | null>(null);
  const [note, setNote] = useState("");
  const previewRef = useRef<{ url: string } | null>(null);

  function closePreview() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
    previewRef.current = null;
    setPreview(null);
    setNote("");
  }

  // Esc closes the preview; lock body scroll while it is open.
  useEffect(() => {
    if (!preview) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closePreview();
    }
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview]);

  async function openPreview(event: React.MouseEvent) {
    event.stopPropagation();
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      const canvas = await renderCard(props);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("no blob");
      const url = URL.createObjectURL(blob);
      const item = { url, blob, filename: `archiv-${props.kind}-${slugify(cardLabel(props))}.png` };
      previewRef.current = item;
      setPreview(item);
    } catch {
      setError("Couldn’t make the card — try again.");
    } finally {
      setBusy(false);
    }
  }

  async function shareFile() {
    if (!preview) return;
    const file = new File([preview.blob], preview.filename, { type: "image/png" });
    if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Archiv", text: cardLabel(props) });
        setNote("Shared");
        return;
      } catch (e) {
        // Dismissing the share sheet is not an error — stay on the preview.
        if ((e as Error)?.name === "AbortError") return;
        setNote("Sharing didn’t work here — use Download.");
        return;
      }
    }
    setNote("Sharing isn’t supported in this browser — use Download.");
  }

  function downloadFile() {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview.url;
    a.download = preview.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setNote("PNG downloaded — share it anywhere.");
  }

  async function copyImage() {
    if (!preview) return;
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        setNote("Copy not supported in this browser — use Download.");
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": preview.blob })]);
      setNote("Image copied");
    } catch {
      setNote("Copy not supported in this browser — use Download.");
    }
  }

  const compact = "compact" in props && props.compact;
  const wide = "wide" in props && props.wide;

  const button = compact ? (
    <button
      type="button"
      onClick={(e) => void openPreview(e)}
      disabled={busy}
      aria-label="Preview share card (PNG)"
      title="Preview share card (PNG)"
      className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--panel)] hover:text-[var(--text)] disabled:opacity-60"
    >
      {busy ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />}
    </button>
  ) : (
    <span className={`inline-flex flex-col items-start gap-1 ${wide ? "w-full" : ""}`}>
      <button
        type="button"
        onClick={(e) => void openPreview(e)}
        disabled={busy}
        className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--text)] disabled:opacity-60 ${wide ? "w-full justify-center" : ""}`}
      >
        {busy ? (
          <>
            <Loader2 size={15} className="animate-spin" /> Making card…
          </>
        ) : (
          <>
            <ImageDown size={15} /> Share card
          </>
        )}
      </button>
      {error && (
        <span className="max-w-[260px] text-xs text-red-600">{error}</span>
      )}
    </span>
  );

  return (
    <>
      {button}
      {preview &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Share card preview"
            onClick={closePreview}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 100,
              background: "rgba(30, 18, 10, 0.72)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: 480,
                maxHeight: "92vh",
                overflowY: "auto",
                background: "var(--panel)",
                borderRadius: 20,
                padding: 12,
                boxShadow: "0 18px 50px rgba(0, 0, 0, 0.35)",
              }}
            >
              <div className="flex items-center justify-between px-1 pb-2">
                <span className="text-[13px] font-semibold">Share card</span>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close preview"
                  className="rounded-full p-1.5"
                  style={{ color: "var(--muted)" }}
                >
                  <X size={18} />
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.url} alt="Share card preview" className="w-full rounded-xl" />
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button type="button" className="btn fill" onClick={() => void shareFile()}>
                  <Share2 size={14} /> Share…
                </button>
                <button type="button" className="btn" onClick={downloadFile}>
                  <ImageDown size={14} /> Download
                </button>
                <button type="button" className="btn" onClick={() => void copyImage()}>
                  <Copy size={14} /> Copy image
                </button>
              </div>
              {note && (
                <p className="mt-2 text-center text-[11px]" style={{ color: "var(--muted)" }}>
                  {note}
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
