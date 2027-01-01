import { ImageResponse } from "next/og";
import { fetchProof } from "@/lib/og";

// Warm branded link preview for a public proof. Falls back to a static
// card when the proof cannot be read (private proofs have no public
// metadata by design).
export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CREAM = "#fdf6ec";
const COCOA = "#2c1a12";
const MUTED = "#8a6a52";
const ACCENT = "#e07a3f";
const SAGE = "#3c6b34";

export default async function OgImage({ params }: { params: { id: string } }) {
  const proof = await fetchProof(params.id ?? "").catch(() => null);

  const title = proof?.title ?? "A proof on Archiv";
  const author = proof ? proof.ownerName || `@${proof.ownerUsername}` : "Archivv";
  const description = proof?.description
    ? proof.description.length > 130
      ? `${proof.description.slice(0, 129)}…`
      : proof.description
    : "Folders of what I am learning, with proofs that name their source.";
  const badge = proof ? (proof.verified ? "✓ Verified" : "Self-attested") : "Archivv";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: CREAM,
          padding: 64,
          fontFamily: "Georgia, 'Times New Roman', serif",
          color: COCOA,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontFamily: "sans-serif",
            fontWeight: 700,
            fontSize: 30,
            letterSpacing: 6,
            color: ACCENT,
          }}
        >
          ARCHIVV
          <span style={{ fontSize: 22, letterSpacing: 0, fontWeight: 400, color: MUTED, fontStyle: "italic", fontFamily: "Georgia, serif" }}>
            your learning, archived
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 48 }}>
          <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.12 }}>{title}</div>
          <div style={{ fontSize: 26, lineHeight: 1.45, color: "#5a4232", marginTop: 20, maxWidth: 980 }}>
            {description}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 24, marginTop: "auto" }}>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              fontFamily: "sans-serif",
              color: proof?.verified ? SAGE : MUTED,
              background: proof?.verified ? "#dcead2" : "#f3e7d3",
              borderRadius: 999,
              padding: "10px 22px",
            }}
          >
            {badge}
          </div>
          <div style={{ fontSize: 26, fontFamily: "sans-serif", color: MUTED }}>{author}</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
