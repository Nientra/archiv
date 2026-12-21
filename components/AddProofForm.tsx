"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Folder, ImagePlus, Link2, Plus, Save, X } from "lucide-react";
import type { Folder as FolderType, ProofLink } from "@/lib/types";
import { addProof } from "@/lib/store";
import { isSupabaseConfigured, uploadProofPhoto } from "@/lib/supabase";

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function AddProofForm({ folders }: { folders: FolderType[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(todayIso());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [links, setLinks] = useState<ProofLink[]>([{ label: "", url: "" }]);
  const [folderId, setFolderId] = useState<string>(folders[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function onPhotoFile(file: File | undefined) {
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  function setLink(i: number, patch: Partial<ProofLink>) {
    setLinks((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !folderId) {
      setError("Add a title and pick a skill folder.");
      return;
    }
    setError("");
    setSaving(true);
    const cleanLinks = links
      .filter((l) => l.url.trim())
      .map((l) => ({ label: l.label.trim() || l.url.trim(), url: l.url.trim() }));
    // Photo: in Supabase mode upload to the proof-photos bucket and store
    // the public URL; in demo mode (or if the upload fails) keep the
    // local data-URL preview so saving never breaks.
    let photoUrl: string | null = photoDataUrl;
    if (photoFile && isSupabaseConfigured()) {
      try {
        const uploaded = await uploadProofPhoto(photoFile);
        if (uploaded) photoUrl = uploaded;
      } catch {
        // fall back to the data-URL preview
      }
    }
    await addProof({
      folderId,
      title: title.trim(),
      description: description.trim(),
      photoUrl,
      links: cleanLinks,
      date,
      pinned: false,
    });
    router.push(`/folders/${folderId}`);
  }

  return (
    <form onSubmit={handleSubmit} className="card-warm rise-in rounded-3xl p-5 sm:p-7">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Add today&rsquo;s proof</h1>
      <p className="mt-1 text-sm text-[var(--muted)]">A sentence is enough — with a photo and a link, it counts as proof.</p>

      <label className="mt-6 block text-sm font-bold">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays size={15} className="text-[var(--accent)]" /> Date
        </span>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
        />
      </label>

      <div className="mt-5">
        <span className="text-sm font-bold">Photo</span>
        <div
          className="mt-1.5 flex min-h-[150px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--panel-2)]/60 p-4 text-center"
          onClick={() => fileRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter") fileRef.current?.click();
          }}
        >
          {photoDataUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoDataUrl} alt="Proof preview" className="max-h-56 rounded-xl object-cover" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhotoDataUrl(null);
                  setPhotoFile(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--panel)] px-3 py-1.5 text-xs font-semibold"
              >
                <X size={13} /> Remove photo
              </button>
            </>
          ) : (
            <>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-peach-100 text-[var(--accent)] dark:bg-[var(--accent-soft)]">
                <ImagePlus size={22} />
              </span>
              <span className="text-sm font-semibold">Drop a photo or click to browse</span>
              <span className="text-xs text-[var(--muted)]">JPG or PNG — a desk, a notebook, anything that proves today</span>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onPhotoFile(e.target.files?.[0])}
          />
        </div>
      </div>

      <label className="mt-5 block text-sm font-bold">
        What did you learn today?
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Practised Japanese verb conjugations and finally understood te-form…"
          required
          maxLength={120}
          className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
        />
      </label>

      <label className="mt-5 block text-sm font-bold">
        Tell us a little more <span className="font-normal text-[var(--muted)]">(optional)</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What did you do, what clicked, what is next?"
          rows={3}
          maxLength={500}
          className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
        />
      </label>

      <div className="mt-5">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold">
          <Link2 size={15} className="text-[var(--accent)]" /> Proof link
          <span className="font-normal text-[var(--muted)]">— optional: notes, repo, video, article</span>
        </span>
        <div className="mt-1.5 space-y-2">
          {links.map((link, i) => (
            <div key={i} className="flex flex-col gap-2 sm:flex-row">
              <input
                value={link.label}
                onChange={(e) => setLink(i, { label: e.target.value })}
                placeholder="Label (e.g. My notes)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)] sm:w-1/3"
              />
              <input
                value={link.url}
                onChange={(e) => setLink(i, { url: e.target.value })}
                placeholder="https://…"
                inputMode="url"
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              />
              {links.length > 1 && (
                <button type="button" onClick={() => setLinks((prev) => prev.filter((_, idx) => idx !== i))} aria-label="Remove link" className="shrink-0 self-start rounded-xl border border-[var(--border)] px-2 py-2.5 text-[var(--muted)] sm:self-auto">
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setLinks((prev) => [...prev, { label: "", url: "" }])}
          className="mt-2 inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
        >
          <Plus size={13} /> Add another link
        </button>
      </div>

      <div className="mt-5">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold">
          <Folder size={15} className="text-[var(--accent)]" /> Skill folder
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFolderId(f.id)}
              aria-pressed={folderId === f.id}
              className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
                folderId === f.id
                  ? "sunset-gradient border-transparent text-white shadow-warm-sm"
                  : "border-[var(--border)] bg-[var(--panel-2)] text-[var(--text)]"
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full sunset-gradient px-6 py-3.5 text-base font-bold text-white shadow-warm transition hover:opacity-90 disabled:opacity-60"
      >
        <Save size={18} /> {saving ? "Saving…" : "Save today's proof"}
      </button>
      <p className="mt-3 text-center text-xs text-[var(--muted)]">Saved to your log — kept day by day.</p>
    </form>
  );
}
