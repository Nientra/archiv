"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Bookmark, Check, ChevronDown, Globe, Heart, Loader2, Lock, MessageCircle, MoreHorizontal, Pencil, Pin, Share2, Trash2 } from "lucide-react";
import { TopBar, ThemeToggle } from "@/components/Chrome";
import { VerificationBadge } from "@/components/Badge";
import ShareCardButton from "@/components/ShareCardButton";
import { VerifyProof } from "@/components/VerifyProof";
import { formatDateLabel, hostOf, safeHref } from "@/lib/format";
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

export default function ProofPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const session = useSession();
  const [data, setData] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [likes, setLikes] = useState(0);
  const [saves, setSaves] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  // Verification detail lives behind one collapsed disclosure — the page
  // reads like a social post until the owner asks for it.
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");

  const id = params.id ?? "";
  const photos = data ? (data.proof.photos.length > 0 ? data.proof.photos : data.proof.photoUrl ? [data.proof.photoUrl] : []) : [];

  useEffect(() => {
    if (!session.ready) return;
    let alive = true;
    setLoading(true);
    store
      .loadProof(id, session.userId)
      .then((found) => {
        if (!alive) return;
        setData(found);
        setError(found ? "" : "This proof is private, or it no longer exists.");
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Could not load this proof."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, session.ready, session.userId]);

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
            {error}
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

      <div className="px-4 pt-3">
        {note && (
          <p className="mono mb-2 truncate text-[10px]" style={{ color: "var(--muted-2)" }}>
            {note}
          </p>
        )}

        {/* author row */}
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-bold"
            style={{ background: "var(--peach)", color: "var(--accent-deep)" }}
          >
            {(data.profile.name || "A").trim().charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-semibold leading-tight">{data.profile.name}</span>
            <span className="mono block truncate text-[10px] leading-tight" style={{ color: "var(--muted-2)" }}>
              @{data.profile.username} · {formatDateLabel(proof.date)}
            </span>
          </span>
          {proof.visibility === "private" && (
            <span className="chip ml-auto">
              <Lock size={10} /> Private
            </span>
          )}
        </div>

        {/* the photos, full-bleed on a phone; on a laptop they sit on the left
            and the caption and actions run down the right */}
        <div className="mt-3 overflow-hidden rounded-2xl lg:float-left lg:mb-3 lg:mr-8 lg:w-[54%]">
          {photos.length > 0 ? (
            <>
              <div className="scroll-row" style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory" }}>
                {photos.map((src, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={`${src}-${index}`}
                    src={src}
                    alt={`${proof.title} ${index + 1}`}
                    onScroll={() => setPhotoIndex(index)}
                    className="w-full flex-none object-cover"
                    style={{ maxHeight: 420, scrollSnapAlign: "start" }}
                    loading="lazy"
                  />
                ))}
              </div>
              {photos.length > 1 && (
                <div className="mt-1.5 flex justify-center gap-1">
                  {photos.map((src, index) => (
                    <span
                      key={`dot-${index}`}
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 999,
                        background: index === photoIndex ? "var(--accent)" : "var(--line-2)",
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="art flex items-center justify-center" style={{ height: 170 }}>
              <span className="mono relative z-10 text-[10px] uppercase tracking-[0.18em]" style={{ color: "#b08f74" }}>
                {folder?.name ?? "proof"}
              </span>
            </div>
          )}
        </div>

        {/* actions */}
        <div className="mt-2.5 flex items-center gap-4">
          <button
            type="button"
            aria-label={liked ? "Unlike" : "Like"}
            onClick={() => void react("like")}
            className="flex items-center gap-1.5"
          >
            <Heart size={18} style={{ color: liked ? "#c0392b" : "var(--muted)", fill: liked ? "#c0392b" : "none" }} />
            <span className="mono text-[10px]" style={{ color: "var(--muted-2)" }}>
              {likes > 0 ? likes : ""} {liked ? "liked" : "like"}
            </span>
          </button>
          <span className="flex items-center gap-1.5" style={{ color: "var(--muted)" }}>
            <MessageCircle size={18} />
          </span>
          <button
            type="button"
            aria-label={saved ? "Remove from saved" : "Save"}
            onClick={() => void react("save")}
            className="ml-auto flex items-center gap-1.5"
          >
            <Bookmark size={18} style={{ color: saved ? "var(--accent)" : "var(--muted)", fill: saved ? "var(--accent)" : "none" }} />
            <span className="mono text-[10px]" style={{ color: "var(--muted-2)" }}>
              {saves > 0 ? saves : ""} {saved ? "saved" : "save"}
            </span>
          </button>
        </div>

        {/* caption — the owner can rename a proof in place from the ••• menu;
            a title typed by accident (a certificate number, a pasted ID) should
            not need a delete and re-post to fix. */}
        {editingTitle ? (
          <div className="mt-3">
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const t = titleDraft.trim();
                  if (!t) return;
                  setEditingTitle(false);
                  void act("title", () => store.updateProof(proof.id, { title: t }));
                }
                if (e.key === "Escape") setEditingTitle(false);
              }}
              aria-label="Proof title"
              className="serif w-full rounded-xl border px-3 py-2 text-[20px] font-semibold leading-[1.3]"
              style={{ borderColor: "var(--line-2)", background: "var(--surface)", color: "var(--text)" }}
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="rounded-full px-4 py-1.5 text-[12.5px] font-semibold"
                style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                disabled={busy === "title" || !titleDraft.trim()}
                onClick={() => {
                  const t = titleDraft.trim();
                  if (!t) return;
                  setEditingTitle(false);
                  void act("title", () => store.updateProof(proof.id, { title: t }));
                }}
              >
                {busy === "title" ? "Saving…" : "Save title"}
              </button>
              <button
                type="button"
                className="rounded-full px-4 py-1.5 text-[12.5px] font-semibold"
                style={{ color: "var(--muted)" }}
                onClick={() => setEditingTitle(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <h1 className="serif mt-3 text-[24px] font-semibold leading-[1.22]">{proof.title}</h1>
        )}

        {proof.description && (
          <p className="mt-2 text-[13px] leading-[1.62]" style={{ color: "var(--text-soft)" }}>
            {proof.description}
          </p>
        )}

        <div className="mt-3 flex items-center gap-2">
          {folder && <span className="chip">{folder.name}</span>}
          {proof.pinned && (
            <span className="chip sage">
              <Pin size={10} /> Pinned
            </span>
          )}
        </div>

        {/* ------------------------------------------------ verification: one compact line */}
        <div className="mt-4 flex items-center gap-2">
          <VerificationBadge verification={proof.verification} />
          <span className="text-[11.5px]" style={{ color: verified ? "var(--sage-ink)" : "var(--muted)" }}>
            {verified ? "Fetched from a source — not typed by hand" : "Self-attested — only the owner can attest this"}
          </span>
        </div>

        {/* --------------------------------------- verification detail, collapsed */}
        <section className="mt-3 rounded-2xl border" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
          <button
            type="button"
            onClick={() => setVerifyOpen((v) => !v)}
            aria-expanded={verifyOpen}
            className="flex w-full items-center justify-between px-3.5 py-3 text-left"
          >
            <span className="text-[12px] font-semibold">{isOwner ? "Verify (optional)" : "Verification"}</span>
            <ChevronDown
              size={15}
              style={{ color: "var(--muted)", transform: verifyOpen ? "rotate(180deg)" : undefined }}
            />
          </button>
          {verifyOpen && (
            <div className="space-y-3 border-t px-3.5 py-3" style={{ borderColor: "var(--line)" }}>
              {verified ? (
                <>
                  <div className="mono space-y-1.5 text-[10px]" style={{ color: "#40532f" }}>
                    <div className="flex gap-2">
                      <span className="w-[58px] shrink-0" style={{ color: "#9bb48c" }}>source</span>
                      <span className="break-all">{proof.verification.sourceUrl}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-[58px] shrink-0" style={{ color: "#9bb48c" }}>checked</span>
                      <span>{proof.verification.fact}</span>
                    </div>
                    {proof.verification.checkedAt && (
                      <div className="flex gap-2">
                        <span className="w-[58px] shrink-0" style={{ color: "#9bb48c" }}>fetched</span>
                        <span>{new Date(proof.verification.checkedAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                    )}
                  </div>
                  {safeHref(proof.verification.sourceUrl ?? "") && (
                    <a
                      href={safeHref(proof.verification.sourceUrl ?? "") ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="mono inline-block text-[10px] underline"
                      style={{ color: "var(--sage-ink)" }}
                    >
                      open the source ↗
                    </a>
                  )}
                </>
              ) : (
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                  Nothing here could be fetched, so it is marked as the owner&apos;s own word. A workshop, an event or work
                  done inside a team cannot be checked by an API — this is what that looks like.
                </p>
              )}
              <p className="serif text-[12.5px] italic" style={{ color: "var(--muted)" }}>
                &ldquo;The source is fetched. The words around it are mine.&rdquo;
              </p>
              {isOwner && !verified && (
                <VerifyProof proof={proof} onApplied={() => void act("verify", async () => {})} />
              )}
            </div>
          )}
        </section>

        {proof.links.length > 0 && (
          <div className="mt-4 space-y-2">
            {proof.links.map((link, i) => {
              const href = safeHref(link.url);
              if (!href) return null;
              return (
                <a
                  key={`${link.url}-${i}`}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="card flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-semibold">{link.label || hostOf(href)}</span>
                    <span className="mono block truncate text-[9.5px]" style={{ color: "var(--muted-2)" }}>
                      {hostOf(href)}
                    </span>
                  </span>
                  <span style={{ color: "var(--accent)" }}>↗</span>
                </a>
              );
            })}
          </div>
        )}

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
                <div
                  className="card absolute right-0 top-11 z-50 w-52 overflow-hidden p-1"
                  style={{ boxShadow: "0 12px 28px rgba(60,40,20,0.16)" }}
                >
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                    onClick={() => {
                      setMenuOpen(false);
                      setTitleDraft(proof.title);
                      setEditingTitle(true);
                    }}
                  >
                    <Pencil size={14} />
                    Edit title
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
                    {busy === "pin" ? <Loader2 size={14} className="animate-spin" /> : <Pin size={14} />}
                    {proof.pinned ? "Unpin" : "Pin"}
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
                    {busy === "vis" ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : proof.visibility === "public" ? (
                      <Lock size={14} />
                    ) : (
                      <Globe size={14} />
                    )}
                    {proof.visibility === "public" ? "Make private" : "Make public"}
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-semibold"
                    style={{ color: "#a32d2d" }}
                    disabled={busy === "del"}
                    onClick={async () => {
                      setMenuOpen(false);
                      if (!window.confirm("Delete this proof? This cannot be undone.")) return;
                      await act("del", async () => {
                        await store.deleteProof(proof.id);
                        router.push(`/u/${profile.username}`);
                      });
                    }}
                  >
                    {busy === "del" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    Delete proof
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {!isOwner && (
          <Link href={`/u/${profile.username}`} className="btn mt-4 w-full">
            See {profile.name || `@${profile.username}`}&apos;s profile
          </Link>
        )}

        {error && (
          <p className="mt-3 rounded-xl px-3 py-2 text-[12px]" style={{ background: "#fdecec", color: "#a32d2d" }}>
            {error}
          </p>
        )}

        <p className="mono mt-4 text-center text-[9.5px]" style={{ color: "var(--muted-2)" }}>
          <Check size={9} className="inline" /> archiv.app/p/{proof.id.slice(0, 8)}
        </p>
      </div>
    </>
  );
}
