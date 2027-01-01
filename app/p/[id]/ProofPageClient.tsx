"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  Flag,
  Globe,
  Heart,
  Loader2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  Share2,
  Trash2,
} from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { VerificationBadge } from "@/components/Badge";
import ShareCardButton from "@/components/ShareCardButton";
import { VerifyProof } from "@/components/VerifyProof";
import { formatDateLabel, hostOf, safeHref } from "@/lib/format";
import { videoEmbedUrl } from "@/lib/video";
import { loadProofLayout, PROOF_LAYOUTS, saveProofLayout, type ProofLayout } from "@/lib/proofLayout";
import * as store from "@/lib/store";
import type { Folder, Profile, Proof } from "@/lib/types";
import { useSession } from "@/lib/useArchiv";
import { getMyReactionState, setMyReaction } from "@/lib/reactions";

interface Loaded {
  proof: Proof;
  folder: Folder | null;
  profile: Profile;
  isOwner: boolean;
}

export function ProofPageClient({
  id,
  initialData,
}: {
  id: string;
  initialData: { proof: Proof; folder: Folder | null; profile: Profile } | null;
}) {
  const router = useRouter();
  const session = useSession();
  const [data, setData] = useState<Loaded | null>(
    initialData ? { ...initialData, isOwner: false } : null,
  );
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [likes, setLikes] = useState(0);
  const [saves, setSaves] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportSent, setReportSent] = useState(false);
  const [noteName, setNoteName] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteSending, setNoteSending] = useState(false);
  const [proofNotes, setProofNotes] = useState<
    { id: string; authorName: string; role: string; note: string; createdAt: string }[]
  >([]);
  const [editOpen, setEditOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editSkills, setEditSkills] = useState("");
  const [editBuilt, setEditBuilt] = useState("");
  const [editWrong, setEditWrong] = useState("");
  const [editLearned, setEditLearned] = useState("");
  const [editDate, setEditDate] = useState("");
  const [layout, setLayout] = useState<ProofLayout>("standard");

  useEffect(() => {
    setLayout(loadProofLayout(id));
  }, [id]);

  const photos = data
    ? data.proof.photos.length > 0
      ? data.proof.photos
      : data.proof.photoUrl
        ? [data.proof.photoUrl]
        : []
    : [];

  useEffect(() => {
    if (!session.ready) return;
    let alive = true;
    if (!initialData) setLoading(true);
    store
      .loadProof(id, session.userId)
      .then((found) => {
        if (!alive) return;
        if (found) {
          setData(found);
          setError("");
        } else if (!initialData) {
          setData(null);
          setError("This proof is private, or it no longer exists.");
        }
      })
      .catch((e) => {
        if (alive && !initialData) {
          setError(e instanceof Error ? e.message : "Could not load this proof.");
        }
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, session.ready, session.userId, initialData]);

  useEffect(() => {
    let alive = true;
    getMyReactionState(id)
      .then((state) => {
        if (!alive) return;
        setLiked(state.liked);
        setSaved(state.saved);
      })
      .catch(() => {});
    store
      .loadReactionCounts([id])
      .then((counts) => {
        if (!alive) return;
        setLikes(counts[id]?.likes ?? 0);
        setSaves(counts[id]?.saves ?? 0);
      })
      .catch(() => {});
    store
      .loadProofNotes(id)
      .then((rows) => {
        if (alive) setProofNotes(rows);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);

  async function react(kind: "like" | "save") {
    const on = kind === "like" ? !liked : !saved;
    if (kind === "like") {
      setLiked(on);
      setLikes((n) => Math.max(0, n + (on ? 1 : -1)));
    } else {
      setSaved(on);
      setSaves((n) => Math.max(0, n + (on ? 1 : -1)));
    }
    try {
      await setMyReaction(id, kind, on);
    } catch (err) {
      if (kind === "like") {
        setLiked(!on);
        setLikes((n) => Math.max(0, n + (on ? -1 : 1)));
      } else {
        setSaved(!on);
        setSaves((n) => Math.max(0, n + (on ? -1 : 1)));
      }
      setError(err instanceof Error ? err.message : "Could not save that.");
    }
  }

  async function act(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError("");
    try {
      await fn();
      const next = await store.loadProof(id, session.userId);
      setData(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work.");
    } finally {
      setBusy("");
    }
  }

  async function share() {
    const url = `${window.location.origin}/p/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setNote("Proof link copied");
    } catch {
      setNote(url);
    }
    setTimeout(() => setNote(""), 3000);
  }

  if (loading) {
    return (
      <>
        <TopBar back="/" right={<ThemeToggle />} />
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin" size={20} style={{ color: "var(--muted)" }} />
        </div>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <TopBar back="/" right={<ThemeToggle />} />
        <div className="mx-4 mt-10 text-center">
          <p className="serif text-2xl font-semibold">Not available</p>
          <p className="mt-2 text-[12.5px]" style={{ color: "var(--muted)" }}>
            {error || "This proof is private, or it no longer exists."}
          </p>
          <Link href="/" className="btn mt-5">
            <ArrowLeft size={14} /> Back to profile
          </Link>
        </div>
      </>
    );
  }

  const { proof, folder, profile, isOwner } = data;
  const verified = proof.verification.status === "verified";
  const videoEmbed =
    videoEmbedUrl(proof.mediaUrl) ??
    proof.links.map((l) => videoEmbedUrl(l.url)).find((v) => v !== null) ??
    null;

  return (
    <>
      <TopBar
        back={`/u/${profile.username}`}
        title={folder?.name ?? "Proof"}
        right={
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <ShareCardButton kind="proof" proof={proof} folderName={folder?.name} username={profile.username} compact />
            <button
              type="button"
              onClick={share}
              aria-label="Share proof"
              className="flex h-8 w-8 items-center justify-center rounded-full border"
              style={{ borderColor: "var(--line-2)", color: "var(--accent)" }}
            >
              <Share2 size={14} />
            </button>
          </div>
        }
      />

      <div className={`mx-auto px-4 pb-24 pt-5 ${layout === "minimal" ? "max-w-[740px]" : "max-w-[1160px]"}`}>
        {note && (
          <p className="mono mb-3 truncate text-[10px]" style={{ color: "var(--muted-2)" }}>
            {note}
          </p>
        )}

        <div
          className={`grid gap-6 ${
            layout === "standard" ? "lg:grid-cols-[1.35fr_0.95fr] lg:items-start" : "grid-cols-1"
          }`}
        >
          {/* LEFT COLUMN: media showcase (sticky on PC) */}
          <div className={`space-y-3 ${layout === "standard" ? "lg:sticky lg:top-20" : ""}`}>
            {/* Author row */}
            <div className="flex items-center gap-2.5">
              {profile.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatarUrl} alt={profile.name} className="h-9 w-9 shrink-0 rounded-full object-cover" />
              ) : (
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
                  style={{ background: "var(--peach)", color: "var(--accent-deep)" }}
                >
                  {(profile.name || "A").trim().charAt(0).toUpperCase()}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-[13.5px] font-semibold leading-tight">{profile.name}</span>
                <span className="mono block truncate text-[10px] leading-tight" style={{ color: "var(--muted-2)" }}>
                  @{profile.username} · {formatDateLabel(proof.date)}
                </span>
              </span>
              {proof.visibility === "private" && (
                <span className="chip ml-auto">
                  <Lock size={10} /> Private
                </span>
              )}
            </div>

            {/* Embedded video demo or photo carousel */}
            <div className="overflow-hidden rounded-3xl border" style={{ borderColor: "var(--line)", background: "var(--panel)" }}>
              {videoEmbed ? (
                <div className="aspect-video w-full">
                  <iframe
                    src={videoEmbed.embedUrl}
                    title={`${proof.title} — ${videoEmbed.label}`}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : photos.length > 0 ? (
                <>
                  <div
                    className="scroll-row"
                    style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory" }}
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      if (el.clientWidth > 0) setPhotoIndex(Math.round(el.scrollLeft / el.clientWidth));
                    }}
                  >
                    {photos.map((src, index) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={`${src}-${index}`}
                        src={src}
                        alt={`${proof.title} ${index + 1}`}
                        className="w-full flex-none object-cover"
                        style={{ maxHeight: 540, scrollSnapAlign: "start" }}
                        loading="lazy"
                      />
                    ))}
                  </div>
                  {photos.length > 1 && (
                    <div className="flex justify-center gap-1.5 py-2.5">
                      {photos.map((_, index) => (
                        <span
                          key={`dot-${index}`}
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 999,
                            background: index === photoIndex ? "var(--accent)" : "var(--line-2)",
                          }}
                        />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div
                  className="flex items-center justify-center"
                  style={{ height: 260, background: "var(--panel-2)" }}
                >
                  <span className="mono text-[10px] uppercase tracking-[0.18em]" style={{ color: "var(--muted)" }}>
                    {folder?.name ?? "proof"}
                  </span>
                </div>
              )}
            </div>

            {/* Actions bar */}
            <div className="flex items-center gap-4 px-1">
              <button type="button" aria-label={liked ? "Unlike" : "Like"} onClick={() => void react("like")} className="flex items-center gap-1.5">
                <Heart size={18} style={{ color: liked ? "#e11d48" : "var(--muted)", fill: liked ? "#e11d48" : "none" }} />
                <span className="mono text-[11px]" style={{ color: "var(--muted-2)" }}>
                  {likes > 0 ? likes : ""} {liked ? "liked" : "like"}
                </span>
              </button>
              <button
                type="button"
                aria-label="Report fake or copied work"
                onClick={() => setReportOpen((v) => !v)}
                className="flex items-center gap-1.5"
                style={{ color: "var(--muted)" }}
                title="Report fake or copied work"
              >
                <Flag size={16} />
              </button>
              <button type="button" aria-label={saved ? "Remove from saved" : "Save"} onClick={() => void react("save")} className="ml-auto flex items-center gap-1.5">
                <Bookmark size={18} style={{ color: saved ? "var(--accent)" : "var(--muted)", fill: saved ? "var(--accent)" : "none" }} />
                <span className="mono text-[11px]" style={{ color: "var(--muted-2)" }}>
                  {saves > 0 ? saves : ""} {saved ? "saved" : "save"}
                </span>
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: details card */}
          <div className="card space-y-4 p-5 lg:p-6">
            <div>
              <h1 className="serif text-[24px] font-bold leading-[1.2] lg:text-[28px]">{proof.title}</h1>
              {proof.description && (
                <p className="mt-2.5 text-[14px] leading-relaxed" style={{ color: "var(--text-soft)" }}>
                  {proof.description}
                </p>
              )}

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                {folder && <span className="chip">{folder.name}</span>}
                {proof.pinned && (
                  <span className="chip sage">
                    <Pin size={10} /> Pinned
                  </span>
                )}
                <VerificationBadge verification={proof.verification} showInfo />
              </div>
            </div>

        {/* Reflection prompts */}
        {(proof.whatBuilt || proof.whatWentWrong || proof.whatLearned) && (
          <section className="card mt-4 space-y-2 p-4 text-[13px]">
            {proof.whatBuilt && (
              <p>
                <strong className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>What I built: </strong>
                {proof.whatBuilt}
              </p>
            )}
            {proof.whatWentWrong && (
              <p>
                <strong className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>What went wrong: </strong>
                {proof.whatWentWrong}
              </p>
            )}
            {proof.whatLearned && (
              <p>
                <strong className="mono text-[10px] uppercase" style={{ color: "var(--muted)" }}>What I learned: </strong>
                {proof.whatLearned}
              </p>
            )}
          </section>
        )}

        {proof.skills && proof.skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {proof.skills.map((skill) => (
              <Link key={skill} href="/skills" className="chip">
                {skill}
              </Link>
            ))}
          </div>
        )}

        {/* Verification details */}
        <section className="mt-4 rounded-2xl border" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
          <button
            type="button"
            onClick={() => setVerifyOpen((v) => !v)}
            aria-expanded={verifyOpen}
            className="flex w-full items-center justify-between px-4 py-3 text-left"
          >
            <span className="text-[12.5px] font-semibold">{isOwner ? "Verification" : "How was this checked?"}</span>
            <ChevronDown size={15} style={{ color: "var(--muted)", transform: verifyOpen ? "rotate(180deg)" : undefined }} />
          </button>
          {verifyOpen && (
            <div className="space-y-3 border-t px-4 py-3" style={{ borderColor: "var(--line)" }}>
              {verified ? (
                <div className="mono space-y-1.5 text-[11px]" style={{ color: "var(--sage-ink)" }}>
                  <p>Source: {proof.verification.sourceUrl}</p>
                  <p>Checked: {proof.verification.fact}</p>
                  {safeHref(proof.verification.sourceUrl ?? "") && (
                    <a
                      href={safeHref(proof.verification.sourceUrl ?? "") ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block underline"
                    >
                      Open source ↗
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-[12px]" style={{ color: "var(--muted)" }}>
                  This proof is self-attested — no external source was fetched yet.
                </p>
              )}
              {isOwner && !verified && <VerifyProof proof={proof} onApplied={() => void act("verify", async () => {})} />}
            </div>
          )}
        </section>

        {/* Links */}
        {proof.links.length > 0 && (
          <div className="mt-4 space-y-2">
            {proof.links.map((link, i) => {
              const href = safeHref(link.url);
              if (!href) return null;
              return (
                <a key={`${link.url}-${i}`} href={href} target="_blank" rel="noreferrer" className="card flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">{link.label || hostOf(href)}</span>
                    <span className="mono block truncate text-[10px]" style={{ color: "var(--muted-2)" }}>
                      {hostOf(href)}
                    </span>
                  </span>
                  <span style={{ color: "var(--accent)" }}>↗</span>
                </a>
              );
            })}
          </div>
        )}

        {/* Peer notes (only when feedback open or notes exist) */}
        {(proof.reviewRequested || proofNotes.length > 0 || (proof.endorsements && proof.endorsements.length > 0)) && (
          <section className="card mt-4 space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--muted)" }}>
                Peer notes (not verification)
              </p>
              {proof.reviewRequested && <span className="chip">Feedback open</span>}
            </div>
            {(proofNotes.length > 0 || (proof.endorsements && proof.endorsements.length > 0)) && (
              <div className="space-y-2">
                {[...(proof.endorsements ?? []), ...proofNotes].map((end) => (
                  <div
                    key={end.id}
                    className="flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-[12.5px]"
                    style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {end.authorName} <span className="font-normal" style={{ color: "var(--muted)" }}>· {end.role || "Reader"}</span>
                      </p>
                      <p className="mt-0.5" style={{ color: "var(--text-soft)" }}>{end.note}</p>
                    </div>
                    {isOwner && proofNotes.some((n) => n.id === end.id) && (
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={async () => {
                          await store.deleteProofNote(proof.id, end.id);
                          setProofNotes((prev) => prev.filter((n) => n.id !== end.id));
                        }}
                        className="shrink-0 p-1"
                        style={{ color: "var(--muted)" }}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {proof.reviewRequested && (
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanNote = noteBody.trim();
                  if (!cleanNote) return;
                  setNoteSending(true);
                  setError("");
                  try {
                    const created = await store.addProofNote(proof.id, {
                      authorName: noteName.trim() || "Anonymous",
                      role: isOwner ? "Author" : "Peer",
                      note: cleanNote,
                    });
                    setProofNotes((prev) => [...prev, created]);
                    setNoteName("");
                    setNoteBody("");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not post note.");
                  } finally {
                    setNoteSending(false);
                  }
                }}
              >
                <input
                  value={noteName}
                  onChange={(e) => setNoteName(e.target.value)}
                  placeholder="Your name (optional)"
                  maxLength={40}
                  className="field sm:w-40"
                />
                <input
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Leave one short line of feedback..."
                  maxLength={280}
                  className="field flex-1"
                />
                <button type="submit" disabled={noteSending || !noteBody.trim()} className="btn small fill">
                  {noteSending ? <Loader2 size={13} className="animate-spin" /> : "Post"}
                </button>
              </form>
            )}
          </section>
        )}

        {/* Report form */}
        {reportOpen && (
          <form
            className="card mt-4 space-y-2 p-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reportReason.trim()) return;
              try {
                await store.submitReport(proof.id, reportReason.trim());
                setReportSent(true);
                setReportReason("");
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not submit report.");
              }
            }}
          >
            <p className="text-[13px] font-semibold">Report copied or fake work</p>
            {reportSent ? (
              <p className="text-[12px]" style={{ color: "var(--sage-ink)" }}>
                Thanks — report recorded for review.
              </p>
            ) : (
              <>
                <input
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Briefly explain why this proof should be reviewed..."
                  className="field"
                />
                <div className="flex gap-2">
                  <button type="submit" className="btn small fill" disabled={!reportReason.trim()}>
                    Submit report
                  </button>
                  <button type="button" className="btn small" onClick={() => setReportOpen(false)}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </form>
        )}

        {/* Owner menu */}
        {isOwner && (
          <div className="relative mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Proof options"
              aria-expanded={menuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full border"
              style={{ borderColor: "var(--line-2)", color: "var(--muted)" }}
            >
              <MoreHorizontal size={16} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="card absolute right-0 top-11 z-50 w-52 overflow-hidden p-1 shadow-lg">
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                    onClick={() => {
                      setMenuOpen(false);
                      setTitleDraft(proof.title);
                      setEditDesc(proof.description);
                      setEditSkills((proof.skills ?? []).join(", "));
                      setEditBuilt(proof.whatBuilt ?? "");
                      setEditWrong(proof.whatWentWrong ?? "");
                      setEditLearned(proof.whatLearned ?? "");
                      setEditDate(proof.date);
                      setEditOpen(true);
                    }}
                  >
                    <Pencil size={14} /> Edit proof
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                    disabled={busy === "pin"}
                    onClick={() => {
                      setMenuOpen(false);
                      void act("pin", () => store.togglePin(proof.id));
                    }}
                  >
                    <Pin size={14} /> {proof.pinned ? "Unpin" : "Pin"}
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                    disabled={busy === "review"}
                    onClick={() => {
                      setMenuOpen(false);
                      void act("review", () => store.updateProof(proof.id, { reviewRequested: !proof.reviewRequested }));
                    }}
                  >
                    <MessageCircle size={14} /> {proof.reviewRequested ? "Close feedback" : "Open for feedback"}
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                    disabled={busy === "vis"}
                    onClick={() => {
                      setMenuOpen(false);
                      void act("vis", () =>
                        store.updateProof(proof.id, { visibility: proof.visibility === "public" ? "private" : "public" }),
                      );
                    }}
                  >
                    {proof.visibility === "public" ? <Lock size={14} /> : <Globe size={14} />}
                    {proof.visibility === "public" ? "Make private" : "Make public"}
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                    style={{ color: "#e11d48" }}
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmDelete(true);
                    }}
                  >
                    <Trash2 size={14} /> Delete proof
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Inline Edit panel */}
        {editOpen && (
          <form
            className="card mt-4 space-y-3 p-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!titleDraft.trim()) return;
              const skills = editSkills
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 8);
              await act("edit", async () => {
                await store.updateProof(proof.id, {
                  title: titleDraft.trim(),
                  description: editDesc.trim(),
                  skills,
                  date: editDate || proof.date,
                  whatBuilt: editBuilt.trim(),
                  whatWentWrong: editWrong.trim(),
                  whatLearned: editLearned.trim(),
                });
                setEditOpen(false);
              });
            }}
          >
            <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--accent)" }}>
              Edit proof
            </p>
            <input value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} placeholder="Title" maxLength={120} className="field font-semibold" required />
            <textarea rows={2} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Summary" maxLength={500} className="field" />
            <div className="grid gap-2 sm:grid-cols-2">
              <input value={editSkills} onChange={(e) => setEditSkills(e.target.value)} placeholder="Skills (comma-separated)" className="field" />
              <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="field" />
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input value={editBuilt} onChange={(e) => setEditBuilt(e.target.value)} placeholder="What I built" className="field" />
              <input value={editWrong} onChange={(e) => setEditWrong(e.target.value)} placeholder="What went wrong" className="field" />
              <input value={editLearned} onChange={(e) => setEditLearned(e.target.value)} placeholder="What I learned" className="field" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-[10px] uppercase tracking-[0.12em]" style={{ color: "var(--muted)" }}>
                Layout
              </span>
              {PROOF_LAYOUTS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLayout(opt.id);
                    saveProofLayout(proof.id, opt.id);
                  }}
                  className="rounded-full border px-3 py-1 text-[11.5px] font-semibold"
                  style={{
                    borderColor: layout === opt.id ? "var(--accent)" : "var(--line)",
                    background: layout === opt.id ? "var(--accent)" : "var(--panel-2)",
                    color: layout === opt.id ? "#fff" : "var(--muted)",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn small" onClick={() => setEditOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn small fill" disabled={busy === "edit" || !titleDraft.trim()}>
                {busy === "edit" ? <Loader2 size={13} className="animate-spin" /> : "Save changes"}
              </button>
            </div>
          </form>
        )}

        {/* Inline delete confirmation */}
        {confirmDelete && (
          <div className="card mt-4 flex flex-wrap items-center justify-between gap-2 p-4" style={{ borderColor: "#fda4af" }}>
            <p className="text-[13px] font-semibold" style={{ color: "#e11d48" }}>
              Delete this proof permanently?
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn small" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn small"
                style={{ background: "#e11d48", color: "#fff", borderColor: "#e11d48" }}
                disabled={busy === "del"}
                onClick={async () => {
                  await act("del", async () => {
                    await store.deleteProof(proof.id);
                    router.push(`/u/${profile.username}`);
                  });
                }}
              >
                {busy === "del" ? "Deleting…" : "Confirm delete"}
              </button>
            </div>
          </div>
        )}

        {!isOwner && (
          <Link href={`/u/${profile.username}`} className="btn mt-5 w-full">
            See {profile.name || `@${profile.username}`}&apos;s profile
          </Link>
        )}

        {error && (
          <p className="mt-3 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
            {error}
          </p>
        )}

        <p className="mono mt-2 text-center text-[10px]" style={{ color: "var(--muted-2)" }}>
          <Check size={10} className="inline" /> archivv/p/{proof.id.slice(0, 8)}
        </p>
          </div>
        </div>
      </div>
    </>
  );
}
