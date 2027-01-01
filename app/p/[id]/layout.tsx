import type { Metadata } from "next";
import { fetchProof } from "@/lib/og";

// Metadata lives in the layout because the page itself is a client
// component. Falls back to a plain title when the proof cannot be read
// (private proofs have no public metadata by design).
export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const proof = await fetchProof(params.id ?? "");
  if (!proof) {
    return {
      title: { absolute: "Proof" },
      description: "Private or unavailable proof.",
      robots: { index: false, follow: false },
    };
  }
  const author = proof.ownerName || `@${proof.ownerUsername}`;
  // Absolute title keeps proofs ranking for the project/author rather than the brand name.
  const titleText = `${proof.title} — ${author}`;
  const description = proof.description || `Project and learning proof by ${author}.`;
  return {
    title: { absolute: titleText },
    description,
    alternates: { canonical: `/p/${encodeURIComponent(params.id ?? "")}` },
    openGraph: { title: titleText, description, type: "article" },
    twitter: { card: "summary_large_image", title: titleText, description },
  };
}

export default function ProofLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
