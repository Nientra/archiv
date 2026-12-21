"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Folder } from "@/lib/types";
import { getFolders } from "@/lib/store";
import AddProofForm from "@/components/AddProofForm";

export default function AddPage() {
  const [folders, setFolders] = useState<Folder[]>([]);

  useEffect(() => {
    getFolders().then(setFolders);
  }, []);

  return (
    <div className="space-y-4 pt-5">
      <AddProofForm folders={folders} />
      <Link href="/days" className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline">
        View My days <ArrowRight size={15} />
      </Link>
    </div>
  );
}
