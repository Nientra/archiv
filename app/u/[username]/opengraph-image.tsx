import { ImageResponse } from "next/og";
import { fetchProfileCounts, fetchPublicProfile } from "@/lib/og";

// Warm branded link preview for a public profile. Falls back to a static
// card when the profile cannot be read (no Supabase configured, or the
// profile does not exist).
export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CREAM = "#fdf6ec";
const COCOA = "#2c1a12";
const MUTED = "#8a6a52";
const ACCENT = "#e07a3f";
const SAGE = "#3c6b34";

export default async function OgImage({ params }: { params: { username: string } }) {
  const username = decodeURIComponent(params.username ?? "").toLowerCase();
  const profile = await fetchPublicProfile(username).catch(() => null);
  const counts = profile ? await fetchProfileCounts(profile.id).catch(() => null) : null;

  const name = profile?.name || `@${username}`;
  const bio = profile?.bio
    ? profile.bio.length > 110
      ? `${profile.bio.slice(0, 109)}…`
      : profile.bio
    : "Folders of what I am learning, with proofs that name their source.";
  const stats = counts
    ? `${counts.folders} skills · ${counts.proofs} proofs · ${counts.verified} verified`
    : "Folders, not a feed";
  const goal =
    profile?.goalTitle && profile.goalProgress > 0
      ? `${profile.goalTitle} — ${Math.round(profile.goalProgress)}% there`
      : null;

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

        <div style={{ display: "flex", flexDirection: "column", marginTop: 56 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.05 }}>{name}</div>
          <div style={{ fontSize: 28, color: MUTED, marginTop: 10, fontFamily: "sans-serif" }}>
            {`@${profile?.username ?? username}`}
          </div>
          <div style={{ fontSize: 26, lineHeight: 1.45, color: "#5a4232", marginTop: 22, maxWidth: 980 }}>
            {bio}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: "auto" }}>
          <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "sans-serif" }}>{stats}</div>
          {goal && (
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                fontFamily: "sans-serif",
                color: SAGE,
                background: "#dcead2",
                borderRadius: 999,
                padding: "10px 22px",
              }}
            >
              {goal}
            </div>
          )}
        </div>
      </div>
    ),
    { ...size },
  );
}
