"use client";

import { useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronUp, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Section, SectionCard } from "@/lib/types";
import { addSectionCard, deleteSectionCard, moveSectionCard, updateSectionCard } from "@/lib/store";
import ShareCardButton from "./ShareCardButton";

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]";

export default function SectionBlock({
  section,
  cards,
  readOnly = false,
  onChanged,
}: {
  section: Section;
  cards: SectionCard[];
  readOnly?: boolean;
  onChanged?: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Inline edit state — one card at a time.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editLinkLabel, setEditLinkLabel] = useState("");
  const [editLinkUrl, setEditLinkUrl] = useState("");
  const [editDateLabel, setEditDateLabel] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await addSectionCard({
      sectionId: section.id,
      title: title.trim(),
      description: description.trim(),
      linkLabel: "",
      linkUrl: "",
      dateLabel: "",
    });
    setTitle("");
    setDescription("");
    setAdding(false);
    onChanged?.();
  }

  async function handleDelete(id: string) {
    await deleteSectionCard(id);
    onChanged?.();
  }

  async function handleMove(id: string, direction: "up" | "down") {
    await moveSectionCard(id, direction);
    onChanged?.();
  }

  function startEdit(card: SectionCard) {
    setEditingId(card.id);
    setEditTitle(card.title);
    setEditDescription(card.description);
    setEditLinkLabel(card.linkLabel);
    setEditLinkUrl(card.linkUrl);
    setEditDateLabel(card.dateLabel);
  }

  function cancelEdit() {
    setEditingId(null);
    setSavingEdit(false);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId || !editTitle.trim()) return;
    setSavingEdit(true);
    await updateSectionCard(editingId, {
      title: editTitle.trim(),
      description: editDescription.trim(),
      linkLabel: editLinkLabel.trim(),
      linkUrl: editLinkUrl.trim(),
      dateLabel: editDateLabel.trim(),
    });
    setSavingEdit(false);
    setEditingId(null);
    onChanged?.();
  }

  return (
    <section aria-label={section.title} className="card-warm rounded-3xl p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">{section.title}</h2>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--accent)] transition hover:bg-peach-100 dark:hover:bg-[var(--accent-soft)]"
          >
            {adding ? <X size={15} /> : <Plus size={15} />} Add card
          </button>
        )}
      </div>

      {adding && !readOnly && (
        <form onSubmit={handleAdd} className="mt-4 space-y-2 rounded-2xl bg-[var(--panel-2)] p-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Card title"
            required
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="A line about it (optional)"
            rows={2}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <button type="submit" className="rounded-full sunset-gradient px-4 py-2 text-sm font-semibold text-white">
            Save card
          </button>
        </form>
      )}

      {cards.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">Nothing here yet — add your first card.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {cards.map((card) => (
            <li key={card.id} className="rounded-2xl border border-[var(--border)] bg-[var(--panel-2)]/60 p-4">
              {editingId === card.id ? (
                <form onSubmit={handleSaveEdit} className="space-y-2">
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Card title"
                    required
                    aria-label="Card title"
                    className={inputCls}
                  />
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="A line about it (optional)"
                    rows={2}
                    aria-label="Card description"
                    className={inputCls}
                  />
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      value={editLinkLabel}
                      onChange={(e) => setEditLinkLabel(e.target.value)}
                      placeholder="Link label (e.g. My notes)"
                      aria-label="Link label"
                      className={inputCls}
                    />
                    <input
                      value={editLinkUrl}
                      onChange={(e) => setEditLinkUrl(e.target.value)}
                      placeholder="Link URL — https://…"
                      inputMode="url"
                      aria-label="Link URL"
                      className={inputCls}
                    />
                  </div>
                  <input
                    value={editDateLabel}
                    onChange={(e) => setEditDateLabel(e.target.value)}
                    placeholder="Date label (e.g. Ongoing, Dec 2026)"
                    aria-label="Date label"
                    className={inputCls}
                  />
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="rounded-full sunset-gradient px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {savingEdit ? "Saving…" : "Save changes"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold leading-snug">{card.title}</h3>
                    {card.description && <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{card.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {card.dateLabel && <span className="font-medium text-[var(--muted)]">{card.dateLabel}</span>}
                      {card.linkUrl && (
                        <a
                          href={card.linkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                        >
                          {card.linkLabel || "Open link"} <ArrowUpRight size={13} />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    {!readOnly && (
                      <>
                        <button type="button" onClick={() => startEdit(card)} aria-label={`Edit ${card.title}`} className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--panel)] hover:text-[var(--text)]">
                          <Pencil size={15} />
                        </button>
                        <button type="button" onClick={() => handleMove(card.id, "up")} aria-label={`Move ${card.title} up`} className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--panel)] hover:text-[var(--text)]">
                          <ChevronUp size={16} />
                        </button>
                        <button type="button" onClick={() => handleMove(card.id, "down")} aria-label={`Move ${card.title} down`} className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--panel)] hover:text-[var(--text)]">
                          <ChevronDown size={16} />
                        </button>
                        <button type="button" onClick={() => handleDelete(card.id)} aria-label={`Delete ${card.title}`} className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--panel)] hover:text-red-600">
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                    <ShareCardButton kind="skill" card={card} compact />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
