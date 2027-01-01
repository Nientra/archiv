"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, ImageDown, Loader2, Share2, X } from "lucide-react";
import {
  CARD_STYLES,
  DEFAULT_CARD_STYLE,
  cardLabel,
  isCardStyle,
  renderCard,
  slugify,
  type CardStyle,
  type ShareCardProps,
} from "@/components/share-card/render";

export type { ShareCardProps };

// ---------------------------------------------------------------------------
// Share card: renders the chosen style on an offscreen <canvas>, shows it in a
// preview dialog with a style picker, and shares/downloads/copies that same
// image. The pick is remembered per user in localStorage, so it survives a
// reload and the next card opens in the same style.
// ---------------------------------------------------------------------------

const STYLE_PREFIX = "archiv:card-style:";

function styleKey(props: ShareCardProps): string {
  const who =
    props.kind === "profile" || props.kind === "goal"
      ? props.profile.username || props.profile.id
      : props.username || "me";
  return `${STYLE_PREFIX}${who || "me"}`;
}

function readStyle(key: string): CardStyle {
  try {
    const raw = window.localStorage.getItem(key);
    if (isCardStyle(raw)) return raw;
  } catch {
    // private mode: fall through to the default
  }
  return DEFAULT_CARD_STYLE;
}

function writeStyle(key: string, style: CardStyle) {
  try {
    window.localStorage.setItem(key, style);
  } catch {
    // ignore — the card still renders in the chosen style this session
  }
}

interface CardImage {
  url: string;
  blob: Blob;
  filename: string;
}

export default function ShareCardButton(props: ShareCardProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [style, setStyle] = useState<CardStyle>(DEFAULT_CARD_STYLE);
  const [preview, setPreview] = useState<CardImage | null>(null);
  const [thumbs, setThumbs] = useState<Partial<Record<CardStyle, string>>>({});
  const [note, setNote] = useState("");
  const previewRef = useRef<{ url: string } | null>(null);
  const thumbsRef = useRef<Partial<Record<CardStyle, string>>>({});
  const tokenRef = useRef(0);

  function closePreview() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
    previewRef.current = null;
    tokenRef.current += 1;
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

  async function makeCard(next: CardStyle): Promise<CardImage> {
    const canvas = await renderCard(props, next);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("no blob");
    return {
      url: URL.createObjectURL(blob),
      blob,
      filename: `archiv-${props.kind}-${slugify(cardLabel(props))}.png`,
    };
  }

  async function buildThumbs() {
    for (const option of CARD_STYLES) {
      if (thumbsRef.current[option.id]) continue;
      try {
        const canvas = await renderCard(props, option.id, 0.12);
        thumbsRef.current = { ...thumbsRef.current, [option.id]: canvas.toDataURL("image/png") };
        setThumbs(thumbsRef.current);
      } catch {
        // a thumb that fails just leaves its tile blank; the style still works
      }
    }
  }

  async function openPreview(event: React.MouseEvent) {
    event.stopPropagation();
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNote("");
    const key = styleKey(props);
    const chosen = readStyle(key);
    setStyle(chosen);
    try {
      const item = await makeCard(chosen);
      previewRef.current = item;
      setPreview(item);
      void buildThumbs();
    } catch {
      setError("Couldn’t make the card — try again.");
    } finally {
      setBusy(false);
    }
  }

  async function applyStyle(next: CardStyle) {
    if (next === style) return;
    setStyle(next);
    writeStyle(styleKey(props), next);
    setNote("");
    const token = ++tokenRef.current;
    try {
      const item = await makeCard(next);
      if (token !== tokenRef.current) {
        URL.revokeObjectURL(item.url);
        return;
      }
      if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
      previewRef.current = item;
      setPreview(item);
    } catch {
      setNote("That style didn’t render — try another.");
    }
  }

  async function shareFile() {
    if (!preview) return;
    const file = new File([preview.blob], preview.filename, { type: "image/png" });
    if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Archivv", text: cardLabel(props) });
        setNote("Shared");
        return;
      } catch (e) {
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
  const active = CARD_STYLES.find((s) => s.id === style) ?? CARD_STYLES[CARD_STYLES.length - 1];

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
        className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--panel)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] disabled:opacity-60 ${wide ? "w-full justify-center" : ""}`}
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
      {error && <span className="max-w-[260px] text-xs text-red-600">{error}</span>}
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
              <div className="flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview.url}
                  alt="Share card preview"
                  className="rounded-xl"
                  style={{ maxHeight: "46vh", width: "auto", maxWidth: "100%" }}
                />
              </div>

              <div className="mt-3">
                <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Card style">
                  {CARD_STYLES.map((option) => {
                    const selected = option.id === style;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => void applyStyle(option.id)}
                        aria-pressed={selected}
                        className="shrink-0 text-center"
                        style={{ width: 74 }}
                      >
                        <span
                          className="relative block overflow-hidden rounded-lg"
                          style={{
                            aspectRatio: "4 / 5",
                            border: selected ? "2px solid var(--accent)" : "1px solid var(--border)",
                            background: "var(--panel-2, #f6efe4)",
                          }}
                        >
                          {thumbs[option.id] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumbs[option.id]} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center">
                              <Loader2 size={14} className="animate-spin" style={{ color: "var(--muted)" }} />
                            </span>
                          )}
                          {selected && (
                            <span
                              className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full"
                              style={{ background: "var(--accent)", color: "#fff" }}
                            >
                              <Check size={11} />
                            </span>
                          )}
                        </span>
                        <span
                          className="mt-1 block text-[11px] font-semibold"
                          style={{ color: selected ? "var(--text)" : "var(--muted)" }}
                        >
                          {option.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 px-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                  {active.blurb}
                </p>
              </div>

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
