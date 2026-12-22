import type { Metadata } from "next";
import { fetchProof } from "@/lib/og";

// Metadata lives in the layout because the page itself is a client
// component. Falls back to a plain title when the proof cannot be read
// (private proofs have no public metadata by design).
export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const proof = await fetchProof(params.id ?? "");
  if (!proof) {
    return { title: "Proof · Archiv", description: "A proof on Archiv." };
  }
  const author = proof.ownerName || `@${proof.ownerUsername}`;
  const title = `${proof.title} — ${author} · Archiv`;
  const description = proof.description || `A proof by ${author} on Archiv.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function ProofLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
