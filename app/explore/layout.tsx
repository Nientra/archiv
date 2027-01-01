import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Explore Public Proofs",
  description:
    "Browse public learning proofs on Archivv verified against live GitHub repos, LeetCode stats, and checked links.",
  alternates: { canonical: "/explore" },
  openGraph: {
    title: "Explore Public Proofs · Archivv",
    description: "Discover real learning proofs, not noisy feeds.",
    type: "website",
  },
};

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
