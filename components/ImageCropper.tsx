"use client";

import { useCallback, useState } from "react";
import { Loader2, X, ZoomIn, ZoomOut } from "lucide-react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";

export type CropKind = "avatar" | "banner" | "background";

/** The frame the photo ends up in, per kind. */
const ASPECTS: Record<CropKind, number> = {
  avatar: 1, // square — it shows as a round avatar
  banner: 3, // wide strip across the top of the profile card
  background: 4 / 5, // portrait — the background is a full-page cover seen mostly on phones
};

/** Output size of the cropped file, in pixels. */
const OUTPUT: Record<CropKind, { width: number; height: number }> = {
  avatar: { width: 512, height: 512 },
  banner: { width: 1200, height: 400 },
  background: { width: 1080, height: 1350 },
};

const LABELS: Record<CropKind, string> = {
  avatar: "Profile photo",
  banner: "Banner",
  background: "Background",
};

const HINTS: Record<CropKind, string> = {
  avatar: "Drag to centre your face — the photo shows as a circle.",
  banner: "Drag to choose the strip — the wide middle of the photo is what shows.",
  background: "Drag to choose what fills the page — the middle of the photo shows most.",
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That file could not be read as an image."));
    img.src = src;
  });
}

async function getCroppedFile(src: string, pixels: Area, kind: CropKind): Promise<File> {
  const img = await loadImage(src);
  const out = OUTPUT[kind];
  const canvas = document.createElement("canvas");
  canvas.width = out.width;
  canvas.height = out.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser could not crop the photo.");
  ctx.drawImage(img, pixels.x, pixels.y, pixels.width, pixels.height, 0, 0, out.width, out.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("The photo could not be cropped.");
  return new File([blob], `archiv-${kind}.jpg`, { type: "image/jpeg" });
}

export function ImageCropper({
  src,
  kind,
  note,
  onCancel,
  onConfirm,
}: {
  src: string;
  kind: CropKind;
  /** Why the crop is being offered, when the upload did not match the frame. */
  note?: string;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [pixels, setPixels] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const onCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    setPixels(areaPixels);
  }, []);

  async function confirm() {
    if (!pixels || busy) return;
    setBusy(true);
    setError("");
    try {
      const file = await getCroppedFile(src, pixels, kind);
      onConfirm(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The photo could not be cropped.");
      setBusy(false);
    }
  }

  return (
    <div
      className="cropper-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Crop your ${LABELS[kind].toLowerCase()}`}
      onKeyDown={(e) => {
        // Stop Escape reaching the Edit Profile sheet underneath — it would
        // close the whole sheet as well as this cropper.
        if (e.key === "Escape") {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div className="cropper-panel">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="serif text-lg font-semibold">Crop your {LABELS[kind].toLowerCase()}</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel cropping"
            className="rounded-full p-1.5"
            style={{ color: "var(--muted)" }}
          >
            <X size={18} />
          </button>
        </div>
        <p className="px-4 pt-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
          {HINTS[kind]}
        </p>
        {note && (
          <p
            className="mx-4 mt-2 rounded-xl px-3 py-2 text-[11.5px] font-medium leading-relaxed"
            style={{ background: "var(--panel-2)", color: "var(--text)" }}
          >
            {note}
          </p>
        )}

        <div className="cropper-area mt-3">
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={ASPECTS[kind]}
            minZoom={1}
            maxZoom={3}
            onCropChange={setCrop}
            onCropComplete={onCropComplete}
            onZoomChange={setZoom}
            showGrid={kind !== "avatar"}
          />
        </div>

        <div className="px-4 pt-3">
          <div className="flex items-center gap-3">
            <ZoomOut size={16} style={{ color: "var(--muted)" }} />
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Zoom"
              className="w-full"
              style={{ accentColor: "var(--accent)" }}
            />
            <ZoomIn size={16} style={{ color: "var(--muted)" }} />
          </div>
          <p className="mt-1 text-center text-[11px]" style={{ color: "var(--muted)" }}>
            Drag the photo to move it · pinch or slide to zoom
          </p>
        </div>

        {error && (
          <p className="mx-4 mt-3 rounded-xl px-3 py-2 text-[12px] font-medium" style={{ background: "#fdecec", color: "#a32d2d" }}>
            {error}
          </p>
        )}

        <div className="flex gap-2 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
          <button type="button" className="btn flex-1" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn fill flex-1" onClick={() => void confirm()} disabled={busy || !pixels}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : null}
            Use this photo
          </button>
        </div>
      </div>
    </div>
  );
}
