"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Plus } from "lucide-react";
import type { Folder, Profile, Proof, Section, SectionCard } from "@/lib/types";
import { getFolders, getProfile, getProofs, getSectionCards, getSections } from "@/lib/store";
import ProfileHeader from "@/components/ProfileHeader";
import GoalCard from "@/components/GoalCard";
import PinnedProofs from "@/components/PinnedProofs";
import FolderRow from "@/components/FolderRow";
import SectionBlock from "@/components/SectionBlock";
import ProofDetailModal from "@/components/ProofDetailModal";
import { formatDateLabel } from "@/components/ProfileHeader";

export default function HomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [cardsBySection, setCardsBySection] = useState<Record<string, SectionCard[]>>({});
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [selected, setSelected] = useState<Proof | null>(null);

  const load = useCallback(async () => {
    const [p, f, s, pr] = await Promise.all([getProfile(), getFolders(), getSections(), getProofs()]);
    setProfile(p);
    setFolders(f);
    setSections(s);
    setProofs(pr);
    const map: Record<string, SectionCard[]> = {};
    for (const section of s) {
      map[section.id] = await getSectionCards(section.id);
    }
    setCardsBySection(map);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile) {
    return <p className="py-16 text-center text-[var(--muted)]">Loading your profile…</p>;
  }

  const pinned = proofs.filter((p) => p.pinned);
  const skillsSection = sections.find((s) => s.title === "Skills");
  const skillsCount = skillsSection ? (cardsBySection[skillsSection.id]?.length ?? 0) : folders.length;

  const proofCounts: Record<string, number> = {};
  const lastProofDate: Record<string, string> = {};
  for (const proof of proofs) {
    proofCounts[proof.folderId] = (proofCounts[proof.folderId] ?? 0) + 1;
    if (!lastProofDate[proof.folderId] || proof.date > lastProofDate[proof.folderId]) {
      lastProofDate[proof.folderId] = proof.date;
    }
  }
  const lastProofLabel: Record<string, string> = {};
  for (const [id, iso] of Object.entries(lastProofDate)) {
    lastProofLabel[id] = formatDateLabel(iso);
  }

  return (
    <div className="space-y-8 pt-5">
      <div className="rise-in">
        <ProfileHeader profile={profile} skillsCount={skillsCount} proofsCount={proofs.length} />
      </div>

      <div className="rise-in rise-in-1 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-stretch">
        <GoalCard profile={profile} />
        <div className="flex flex-col gap-3 sm:justify-center">
          <Link
            href="/add"
            className="inline-flex items-center justify-center gap-2 rounded-full sunset-gradient px-5 py-3 text-sm font-bold text-white shadow-warm"
          >
            <Plus size={17} /> Add today&rsquo;s proof
          </Link>
          <Link
            href="/days"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)] px-5 py-3 text-sm font-bold shadow-sm"
          >
            <CalendarDays size={17} className="text-[var(--accent)]" /> My Days
          </Link>
        </div>
      </div>

      <div className="rise-in rise-in-2">
        <PinnedProofs proofs={pinned} folders={folders} onOpen={setSelected} />
      </div>

      <div className="rise-in rise-in-3">
        <FolderRow folders={folders} proofCounts={proofCounts} lastProofDate={lastProofLabel} />
      </div>

      <div className="space-y-5">
        {sections.map((section) => (
          <div key={section.id} className="rise-in rise-in-4">
            <SectionBlock
              section={section}
              cards={cardsBySection[section.id] ?? []}
              onChanged={load}
            />
          </div>
        ))}
      </div>

      <Link href="/days" className="group flex items-center justify-between rounded-3xl border border-[var(--border)] bg-[var(--panel)] p-5 shadow-sm transition hover:shadow-warm">
        <span>
          <span className="font-display text-xl font-bold">My Days</span>
          <span className="mt-0.5 block text-sm text-[var(--muted)]">Your daily proof, stored one day at a time — open the calendar.</span>
        </span>
        <ArrowRight size={20} className="shrink-0 text-[var(--accent)] transition group-hover:translate-x-1" />
      </Link>

      <ProofDetailModal
        proof={selected}
        folderName={selected ? folders.find((f) => f.id === selected.folderId)?.name : undefined}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
