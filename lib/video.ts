export interface VideoEmbed {
  kind: "youtube" | "loom" | "vimeo";
  label: string;
  embedUrl: string;
}

/**
 * Safely converts a public YouTube, Loom, or Vimeo URL into an embeddable
 * iframe URL (zero storage cost on Supabase free tier). Returns null for any
 * other host.
 */
export function videoEmbedUrl(raw: string | null | undefined): VideoEmbed | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  // YouTube (watch?v=, youtu.be/, shorts/, embed/)
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    if (id && /^[A-Za-z0-9_-]{6,15}$/.test(id)) {
      return { kind: "youtube", label: "YouTube demo", embedUrl: `https://www.youtube.com/embed/${id}` };
    }
  }
  if (host === "youtube.com" || host === "m.youtube.com") {
    const v = url.searchParams.get("v");
    if (v && /^[A-Za-z0-9_-]{6,15}$/.test(v)) {
      return { kind: "youtube", label: "YouTube demo", embedUrl: `https://www.youtube.com/embed/${v}` };
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if ((parts[0] === "shorts" || parts[0] === "embed") && parts[1] && /^[A-Za-z0-9_-]{6,15}$/.test(parts[1])) {
      return { kind: "youtube", label: "YouTube demo", embedUrl: `https://www.youtube.com/embed/${parts[1]}` };
    }
  }

  // Loom (loom.com/share/<id>)
  if (host === "loom.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    if ((parts[0] === "share" || parts[0] === "embed") && parts[1] && /^[A-Za-z0-9]{16,40}$/.test(parts[1])) {
      return { kind: "loom", label: "Loom demo", embedUrl: `https://www.loom.com/embed/${parts[1]}` };
    }
  }

  // Vimeo (vimeo.com/<id>)
  if (host === "vimeo.com") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    if (id && /^\d{5,15}$/.test(id)) {
      return { kind: "vimeo", label: "Vimeo demo", embedUrl: `https://player.vimeo.com/video/${id}` };
    }
  }

  return null;
}
