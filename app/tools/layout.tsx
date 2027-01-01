import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Portfolio Tools & Job Matcher",
  description:
    "Match job descriptions against your proofs, import GitHub repositories, export JSON/Markdown/PDF resumes, and embed your Archivv badge.",
  alternates: { canonical: "/tools" },
};

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
