import { fetchPublicProofDetail } from "@/lib/og";
import { ProofPageClient } from "./ProofPageClient";

export const dynamic = "force-dynamic";

export default async function ProofPage({
  params,
}: {
  params: { id: string };
}) {
  const id = decodeURIComponent(params.id ?? "");
  const initialData = await fetchPublicProofDetail(id);
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

  const proofJsonLd = initialData
    ? {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        name: initialData.proof.title,
        description: initialData.proof.description || undefined,
        dateCreated: initialData.proof.date || undefined,
        url: `${base}/p/${id}`,
        author: {
          "@type": "Person",
          name: initialData.profile.name || initialData.profile.username,
          url: `${base}/u/${initialData.profile.username}`,
        },
        keywords: initialData.proof.skills?.join(", ") || undefined,
      }
    : null;

  return (
    <>
      {proofJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(proofJsonLd) }}
        />
      )}
      <ProofPageClient id={id} initialData={initialData} />
    </>
  );
}
