"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Share2, UserPlus } from "lucide-react";
import type { Folder, Profile, Proof, Section, SectionCard } from "@/lib/types";
import { getFolders, getProfile, getProofs, getSectionCards, getSections, isFollowing, toggleFollow } from "@/lib/store";
import ProfileHeader from "@/components/ProfileHeader";
import GoalCard from "@/components/GoalCard";
import PinnedProofs from "@/components/PinnedProofs";
import FolderRow from "@/components/FolderRow";
import SectionBlock from "@/components/SectionBlock";
import ProofDetailModal from "@/components/ProofDetailModal";
import VisitorBanner from "@/components/VisitorBanner";
import { formatDateLabel } from "@/components/ProfileHeader";

/**
 * Visitor view — read-only. For now any username renders the seeded
 * Subash profile; a later pass wires real multi-user profiles.
 */
export default function VisitorPage() {
  const params = useParams<{ username: string }>();
  const username = params.username;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [cardsBySection, setCardsBySection] = useState<Record<string, SectionCard[]>>({});
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [following, setFollowing] = useState(false);
  const [shareNote, setShareNote] = useState("");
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
    setFollowing(await isFollowing(username));
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile) {
    return <p className="py-16 text-center text-[var(--muted)]">Loading profile…</p>;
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

  async function handleFollow() {
    setFollowing(await toggleFollow(username));
  }

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      await navigator.clipboard.writeText(url);
      setShareNote("Profile link copied — share it anywhere.");
    } catch {
      setShareNote(`Share this profile: ${url}`);
    }
  }

  return (
    <div className="space-y-8 pt-5">
      <VisitorBanner name={profile.name} />

      <div className="rise-in">
        <ProfileHeader profile={profile} skillsCount={skillsCount} proofsCount={proofs.length} />
      </div>

      <div className="rise-in rise-in-1 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleFollow}
          aria-pressed={following}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold shadow-warm-sm ${
            following ? "border border-[var(--border)] bg-[var(--panel)] text-[var(--text)]" : "sunset-gradient text-white"
          }`}
        >
          {following ? <Check size={17} /> : <UserPlus size={17} />}
          {following ? "Following" : "Follow"}
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)] px-5 py-3 text-sm font-bold shadow-sm"
        >
          <Share2 size={17} className="text-[var(--accent)]" /> Share profile
        </button>
        {shareNote && <span className="text-sm text-[var(--muted)]">{shareNote}</span>}
      </div>

      <div className="rise-in rise-in-2">
        <GoalCard profile={profile} />
      </div>

      <div className="rise-in rise-in-3">
        <PinnedProofs proofs={pinned} folders={folders} onOpen={setSelected} />
      </div>

      <div className="rise-in rise-in-4">
        <FolderRow folders={folders} proofCounts={proofCounts} lastProofDate={lastProofLabel} />
      </div>

      <div className="space-y-5">
        {sections.map((section) => (
          <SectionBlock key={section.id} section={section} cards={cardsBySection[section.id] ?? []} readOnly />
        ))}
      </div>

      <ProofDetailModal
        proof={selected}
        folderName={selected ? folders.find((f) => f.id === selected.folderId)?.name : undefined}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
