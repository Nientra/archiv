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
const CREAM = "#fdf6ec";
const COCOA = "#2c1a12";
const MUTED = "#8a6a52";
const ACCENT = "#e07a3f";
const SAGE_INK = "#3c6b34";
const SAGE_BG = "#dcead2";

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

/** Green "✓ Verified" pill + source line, or a plain "Self-attested" pill. */
function drawVerification(
  ctx: CanvasRenderingContext2D,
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
      ctx.fillStyle = MUTED;
      ctx.font = `400 28px ${SANS}`;
      next = drawDetail(ctx, `Checked against ${truncate(verification.sourceUrl, 46)}`, next) + 10;
    }
    return next;
  }
  ctx.font = `700 30px ${SANS}`;
  const label = "Self-attested";
  const pillW = ctx.measureText(label).width + 56;
  ctx.fillStyle = "#f3e7d3";
  roundRect(ctx, MARGIN, y, pillW, 52, 26);
  ctx.fill();
  ctx.fillStyle = MUTED;
  ctx.fillText(label, MARGIN + 28, y + 35);
  return y + 52 + 10;
}

function drawFooter(ctx: CanvasRenderingContext2D, username: string, qr: HTMLImageElement | null) {
  const dividerY = H - 215;
  ctx.strokeStyle = "#f0ddc4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, dividerY);
  ctx.lineTo(W - MARGIN, dividerY);
  ctx.stroke();

  // QR code, bottom right — a real code to the public profile.
  if (qr) {
    ctx.drawImage(qr, W - MARGIN - 150, H - 195, 150, 150);
    ctx.fillStyle = MUTED;
    ctx.font = `400 21px ${SANS}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Scan to view", W - MARGIN, H - 22);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COCOA;
  ctx.font = `700 42px ${SANS}`;
  ctx.fillText(`@${username}`, MARGIN, H - 125);
  ctx.fillStyle = MUTED;
  ctx.font = `400 30px ${SANS}`;
  ctx.fillText(profileLink(username), MARGIN, H - 72);
}

async function renderProofCard(props: Extract<ShareCardProps, { kind: "proof" }>): Promise<HTMLCanvasElement> {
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
    y = drawDetail(ctx, `${firstLink.label || "Proof link"} — ${truncate(firstLink.url, 52)}`, y) + 40;
  } else if (props.proof.description) {
    y = drawDetail(ctx, truncate(props.proof.description, 140), y) + 40;
  }
  y = drawVerification(ctx, props.proof.verification, y);

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, props.username ?? "subash", qr);
  return canvas;
}

async function renderSkillCard(props: Extract<ShareCardProps, { kind: "skill" }>): Promise<HTMLCanvasElement> {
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
  if (meta) y = drawDetail(ctx, meta, y) + 40;
  y = drawVerification(ctx, props.card.verification, y);

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, props.username ?? "subash", qr);
  return canvas;
}

function drawGoalBar(ctx: CanvasRenderingContext2D, progress: number, y: number): number {
  const barY = y + 40;
  const barW = W - MARGIN * 2;
  const barH = 36;

  ctx.fillStyle = "#faecd7";
  roundRect(ctx, MARGIN, barY, barW, barH, barH / 2);
  ctx.fill();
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
  return barY + barH + 116;
}

async function renderGoalCard(props: Extract<ShareCardProps, { kind: "goal" }>): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  drawBase(ctx);
  drawEyebrow(ctx, "Current goal", 392);
  const titleBottom = drawTitle(ctx, props.profile.goalTitle, 500);
  const progress = Math.max(0, Math.min(100, props.profile.goalProgress));
  drawGoalBar(ctx, progress, titleBottom + 44);

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, props.username ?? "subash", qr);
  return canvas;
}

async function renderProfileCard(props: Extract<ShareCardProps, { kind: "profile" }>): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  drawBase(ctx);
  drawEyebrow(ctx, "Proof profile", 392);
  const titleBottom = drawTitle(ctx, props.profile.name || "Subash", 500);

  let y = titleBottom + 56;
  const { folders, proofs, verified } = props.stats;
  y = drawDetail(ctx, `${folders} skills · ${proofs} proofs · ${verified} verified`, y) + 56;
  if (props.profile.bio) y = drawDetail(ctx, truncate(props.profile.bio, 160), y) + 56;
  if (props.profile.goalTitle) {
    const progress = Math.max(0, Math.min(100, props.profile.goalProgress));
    ctx.fillStyle = COCOA;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 40px ${SANS}`;
    ctx.fillText(`${props.profile.goalTitle} — ${progress}% there`, MARGIN, y);
    y = drawGoalBar(ctx, progress, y + 8);
  }

  const qr = await qrImage(profileUrl(props.username ?? "subash"));
  drawFooter(ctx, props.username ?? "subash", qr);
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
        className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] disabled:opacity-60 ${wide ? "w-full justify-center" : ""}`}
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
