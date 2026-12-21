"use client";

import { useRef, useState } from "react";
import { Check, ImageDown, Loader2, Share2 } from "lucide-react";
import type { Profile, Proof, SectionCard } from "@/lib/types";
import { formatDateLabel } from "./ProfileHeader";

// ---------------------------------------------------------------------------
// Share card — renders a designed PNG on an offscreen <canvas> (no libraries)
// and triggers a download. Warm Goose style: cream background, sunset
// gradient band, Georgia display title, footer with the profile link.
// Works in demo mode — nothing here needs Supabase.
// ---------------------------------------------------------------------------

export type ShareCardProps =
  | { kind: "proof"; proof: Proof; folderName?: string; username?: string; compact?: boolean }
  | { kind: "skill"; card: SectionCard; username?: string; compact?: boolean }
  | { kind: "goal"; profile: Profile; username?: string; compact?: boolean };

const W = 1080;
const H = 1350;
const MARGIN = 84;
const CREAM = "#fdf6ec";
const COCOA = "#2c1a12";
const MUTED = "#8a6a52";
const ACCENT = "#e07a3f";

const SANS = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
const SERIF = `Georgia, "Times New Roman", serif`;

// Profile link printed on the card: the deployed base URL when set,
// otherwise the archiv.app placeholder (not a live domain yet).
function profileLink(username: string): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "https://archiv.app";
  const host = raw.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `${host}/u/${username}`;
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

function drawBase(ctx: CanvasRenderingContext2D) {
  // Cream background
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, W, H);

  // Soft watercolour blobs
  const blobs: [string, number, number, number][] = [
    ["rgba(249, 196, 158, 0.55)", 900, 560, 260],
    ["rgba(232, 167, 184, 0.40)", 130, 700, 210],
    ["rgba(169, 199, 155, 0.45)", 950, 1020, 230],
    ["rgba(196, 164, 214, 0.35)", 120, 1120, 180],
  ];
  for (const [color, x, y, r] of blobs) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunset band across the top
  const band = ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, "#f6a97a");
  band.addColorStop(0.45, "#ef8f57");
  band.addColorStop(1, "#e07a3f");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, 296);

  // Soft sun in the band
  ctx.fillStyle = "rgba(255, 253, 248, 0.35)";
  ctx.beginPath();
  ctx.arc(896, 118, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 253, 248, 0.55)";
  ctx.beginPath();
  ctx.arc(896, 118, 46, 0, Math.PI * 2);
  ctx.fill();

  // App name on the band
  ctx.fillStyle = "#fffdf8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 46px ${SANS}`;
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "7px";
  } catch {
    // letterSpacing unsupported — plain text still renders fine
  }
  ctx.fillText("ARCHIV", W / 2, 132);
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
  } catch {
    // ignore
  }
  ctx.font = `italic 400 31px ${SERIF}`;
  ctx.fillStyle = "rgba(255, 253, 248, 0.92)";
  ctx.fillText("your learning, archived", W / 2, 200);
}

function drawEyebrow(ctx: CanvasRenderingContext2D, text: string, y: number) {
  ctx.fillStyle = ACCENT;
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

function drawTitle(ctx: CanvasRenderingContext2D, title: string, y: number): number {
  ctx.fillStyle = COCOA;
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

function drawDetail(ctx: CanvasRenderingContext2D, text: string, y: number): number {
  ctx.fillStyle = MUTED;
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

function drawFooter(ctx: CanvasRenderingContext2D, username: string) {
  const y = H - 148;
  ctx.strokeStyle = "#f0ddc4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, y);
  ctx.lineTo(W - MARGIN, y);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COCOA;
  ctx.font = `700 42px ${SANS}`;
  ctx.fillText(`@${username}`, W / 2, y + 62);
  ctx.fillStyle = MUTED;
  ctx.font = `400 32px ${SANS}`;
  ctx.fillText(profileLink(username), W / 2, y + 112);
}

function renderProofCard(props: Extract<ShareCardProps, { kind: "proof" }>): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  drawBase(ctx);
  drawEyebrow(ctx, "Daily proof", 392);
  const titleBottom = drawTitle(ctx, props.proof.title, 500);

  let y = titleBottom + 56;
  const meta = [props.folderName, formatDateLabel(props.proof.date)].filter(Boolean).join("  ·  ");
  if (meta) y = drawDetail(ctx, meta, y) + 56;
  const firstLink = props.proof.links[0];
  if (firstLink) {
    y = drawDetail(ctx, `${firstLink.label || "Proof link"} — ${truncate(firstLink.url, 52)}`, y);
  } else if (props.proof.description) {
    y = drawDetail(ctx, truncate(props.proof.description, 140), y);
  }

  drawFooter(ctx, props.username ?? "subash");
  return canvas;
}

function renderSkillCard(props: Extract<ShareCardProps, { kind: "skill" }>): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  drawBase(ctx);
  drawEyebrow(ctx, "Skill", 392);
  const titleBottom = drawTitle(ctx, props.card.title, 500);

  let y = titleBottom + 56;
  if (props.card.description) y = drawDetail(ctx, props.card.description, y) + 56;
  const meta = [props.card.dateLabel, props.card.linkLabel].filter(Boolean).join("  ·  ");
  if (meta) y = drawDetail(ctx, meta, y);

  drawFooter(ctx, props.username ?? "subash");
  return canvas;
}

function renderGoalCard(props: Extract<ShareCardProps, { kind: "goal" }>): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  drawBase(ctx);
  drawEyebrow(ctx, "Current goal", 392);
  const titleBottom = drawTitle(ctx, props.profile.goalTitle, 500);

  const progress = Math.max(0, Math.min(100, props.profile.goalProgress));
  const barY = titleBottom + 84;
  const barW = W - MARGIN * 2;
  const barH = 36;

  // Track
  ctx.fillStyle = "#faecd7";
  roundRect(ctx, MARGIN, barY, barW, barH, barH / 2);
  ctx.fill();
  // Fill
  if (progress > 0) {
    const grad = ctx.createLinearGradient(MARGIN, 0, MARGIN + barW, 0);
    grad.addColorStop(0, "#f6a97a");
    grad.addColorStop(1, "#e07a3f");
    ctx.fillStyle = grad;
    roundRect(ctx, MARGIN, barY, Math.max(barH, (barW * progress) / 100), barH, barH / 2);
    ctx.fill();
  }

  ctx.fillStyle = COCOA;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 40px ${SANS}`;
  ctx.fillText(`${progress}% there`, MARGIN, barY + barH + 62);
  ctx.fillStyle = MUTED;
  ctx.font = `400 33px ${SANS}`;
  ctx.fillText("One small proof at a time.", MARGIN, barY + barH + 116);

  drawFooter(ctx, props.username ?? "subash");
  return canvas;
}

function renderCard(props: ShareCardProps): HTMLCanvasElement {
  if (props.kind === "proof") return renderProofCard(props);
  if (props.kind === "skill") return renderSkillCard(props);
  return renderGoalCard(props);
}

function cardLabel(props: ShareCardProps): string {
  if (props.kind === "proof") return props.proof.title;
  if (props.kind === "skill") return props.card.title;
  return props.profile.goalTitle;
}

export default function ShareCardButton(props: ShareCardProps) {
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleClick() {
    if (status === "busy") return;
    setStatus("busy");
    try {
      const canvas = renderCard(props);
      canvas.toBlob((blob) => {
        if (!blob) {
          setStatus("error");
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `archiv-${props.kind}-${slugify(cardLabel(props))}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setStatus("done");
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setStatus("idle"), 4000);
      }, "image/png");
    } catch {
      setStatus("error");
    }
  }

  const compact = "compact" in props && props.compact;

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={status === "busy"}
        aria-label="Download share card (PNG)"
        title="Download share card (PNG)"
        className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--panel)] hover:text-[var(--text)] disabled:opacity-60"
      >
        {status === "busy" ? <Loader2 size={15} className="animate-spin" /> : status === "done" ? <Check size={15} className="text-sage-500" /> : <Share2 size={15} />}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={status === "busy"}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] disabled:opacity-60"
      >
        {status === "busy" ? (
          <>
            <Loader2 size={15} className="animate-spin" /> Making card…
          </>
        ) : status === "done" ? (
          <>
            <Check size={15} className="text-sage-500" /> Card saved
          </>
        ) : (
          <>
            <ImageDown size={15} /> Share card
          </>
        )}
      </button>
      {status === "error" && (
        <span className="max-w-[260px] text-xs text-red-600">Couldn&rsquo;t make the card — try again.</span>
      )}
      {status === "done" && (
        <span className="max-w-[260px] text-xs text-[var(--muted)]">PNG downloaded — share it anywhere.</span>
      )}
    </span>
  );
}
