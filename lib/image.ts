// Client-side photo compression. A phone photo is 3–6 MB; the bucket and the
// page both behave far better at ~1600px / ~300 KB. Every failure here is
// reported to the caller, never swallowed: a proof saved without its photo is
// exactly the silent failure this app is supposed to avoid.

const MAX_EDGE = 1600;
const QUALITY = 0.82;

export interface CompressedPhoto {
  blob: Blob;
  /** data URL, used only in demo mode where there is no storage bucket */
  dataUrl: string;
  width: number;
  height: number;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The compressed photo could not be read."));
    reader.readAsDataURL(blob);
  });
}

export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Pick an image file (JPG, PNG or HEIC).");
  }
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser could not prepare the photo.");
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", QUALITY),
  );
  if (!blob) throw new Error("The photo could not be compressed.");
  const dataUrl = await readAsDataUrl(blob);
  return { blob, dataUrl, width, height };
}
