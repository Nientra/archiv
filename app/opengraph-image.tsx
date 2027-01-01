import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Archivv — your learning, archived";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f6f7f9",
          padding: "64px",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          position: "relative",
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: "28px",
              fontWeight: 800,
              boxShadow: "0 10px 24px rgba(37, 99, 235, 0.25)",
            }}
          >
            A
          </div>
          <div style={{ fontSize: "34px", fontWeight: 800, color: "#111827", letterSpacing: "-0.03em" }}>
            Archivv
          </div>
          <div
            style={{
              marginLeft: "auto",
              padding: "10px 20px",
              borderRadius: "999px",
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              color: "#1d4ed8",
              fontSize: "20px",
              fontWeight: 700,
            }}
          >
            archivv.app
          </div>
        </div>

        {/* Center headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "920px" }}>
          <div
            style={{
              fontSize: "76px",
              fontWeight: 800,
              color: "#111827",
              lineHeight: 1.04,
              letterSpacing: "-0.04em",
            }}
          >
            Your learning, archived.
          </div>
          <div style={{ fontSize: "30px", color: "#4b5563", lineHeight: 1.35, fontWeight: 500 }}>
            A folder-first personal portfolio where every proof names its source — verified or honestly self-attested.
          </div>
        </div>

        {/* Bottom pastel pills */}
        <div style={{ display: "flex", gap: "16px" }}>
          <div
            style={{
              padding: "12px 24px",
              borderRadius: "16px",
              background: "#dcfce7",
              color: "#15803d",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            ✓ Verified links
          </div>
          <div
            style={{
              padding: "12px 24px",
              borderRadius: "16px",
              background: "#e0f2fe",
              color: "#0369a1",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            Sections &amp; folders
          </div>
          <div
            style={{
              padding: "12px 24px",
              borderRadius: "16px",
              background: "#fef3c7",
              color: "#b45309",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            Pinned first
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
