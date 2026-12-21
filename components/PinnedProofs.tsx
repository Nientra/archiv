"use client";

import { Pin } from "lucide-react";
import type { Folder, Proof } from "@/lib/types";
import ProofCard from "./ProofCard";

export default function PinnedProofs({
  proofs,
  folders,
  onOpen,
}: {
  proofs: Proof[];
  folders: Folder[];
  onOpen?: (proof: Proof) => void;
}) {
  if (proofs.length === 0) return null;
  const folderName = (id: string) => folders.find((f) => f.id === id)?.name ?? "";
  return (
    <section aria-label="Pinned best proofs">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
        <Pin size={20} className="text-[var(--accent)]" /> Pinned — Best Proofs
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {proofs.map((proof, i) => (
          <div key={proof.id} className={`rise-in rise-in-${Math.min(i + 1, 4)}`}>
            <ProofCard proof={proof} folderName={folderName(proof.folderId)} onOpen={onOpen} pinned />
          </div>
        ))}
      </div>
    </section>
  );
}
