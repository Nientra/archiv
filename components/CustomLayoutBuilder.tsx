"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Circle,
  Columns2,
  Eye,
  EyeOff,
  Grid2x2,
  Monitor,
  Move,
  Pin,
  Plus,
  RotateCcw,
  Smartphone,
  Square,
  X,
} from "lucide-react";
import { formatDateLabel, initials, safeHref } from "@/lib/format";
import type { ProfileBundle, Proof } from "@/lib/types";
import { ActivityHeatmap } from "./ActivityHeatmap";

type CustomMode = "blocks" | "free";
type BgPreset = "clean" | "grid" | "dots" | "aurora" | "midnight" | "photo";
type RadiusStyle = "sharp" | "rounded" | "soft" | "pill";
type BlockWidth = "full" | "half";

interface CustomBlock {
  id: string;
  label: string;
  visible: boolean;
  width: BlockWidth;
  x: number;
  y: number;
  w: number;
  h?: number;
  /** Separate coordinates for mobile preview/phones so both devices stay clean. */
  mx?: number;
  my?: number;
  mw?: number;
  mh?: number;
  shape?: RadiusStyle;
}

interface CustomConfig {
  mode: CustomMode;
  bg: BgPreset;
  accent: string;
  radius: RadiusStyle;
  blocks: CustomBlock[];
}

const ACCENTS = [
  { name: "Indigo", value: "#4f46e5" },
  { name: "Teal", value: "#0d9488" },
  { name: "Emerald", value: "#059669" },
  { name: "Rose", value: "#e11d48" },
  { name: "Amber", value: "#d97706" },
  { name: "Slate", value: "#0f172a" },
];

const RADIUS_PX: Record<RadiusStyle, number> = {
  sharp: 6,
  rounded: 18,
  soft: 32,
  pill: 999,
};

const SHAPE_ORDER: RadiusStyle[] = ["sharp", "rounded", "soft", "pill"];

function availableWidgets(bundle: ProfileBundle): CustomBlock[] {
  const base: CustomBlock[] = [
    { id: "avatar", label: "Profile photo", visible: true, width: "half", x: 20, y: 20, w: 200 },
    { id: "name", label: "Display name", visible: true, width: "half", x: 240, y: 20, w: 360 },
    { id: "bio", label: "Bio", visible: true, width: "full", x: 20, y: 180, w: 460 },
    { id: "banner", label: "Banner", visible: true, width: "full", x: 20, y: 20, w: 620 },
    { id: "goal", label: "Current goal", visible: true, width: "half", x: 660, y: 20, w: 300 },
    { id: "stats", label: "Stats & verified", visible: true, width: "half", x: 660, y: 180, w: 300 },
    { id: "links", label: "Links", visible: true, width: "half", x: 20, y: 220, w: 300 },
    { id: "contact", label: "Contact card", visible: true, width: "half", x: 340, y: 220, w: 300 },
    { id: "skills", label: "Skills & folders", visible: true, width: "full", x: 20, y: 360, w: 460 },
    { id: "heatmap", label: "Activity heatmap", visible: true, width: "full", x: 20, y: 500, w: 620 },
    { id: "last30", label: "30-day progress", visible: true, width: "half", x: 660, y: 360, w: 300 },
    { id: "latest", label: "Latest proof spotlight", visible: true, width: "half", x: 20, y: 680, w: 460 },
    { id: "verified", label: "Verified proofs only", visible: true, width: "half", x: 500, y: 680, w: 460 },
    { id: "pinned", label: "Pinned proofs", visible: true, width: "full", x: 20, y: 840, w: 620 },
    { id: "badge", label: "Verified badge widget", visible: true, width: "half", x: 660, y: 500, w: 300 },
    { id: "proofs", label: "All proofs", visible: true, width: "full", x: 20, y: 1000, w: 620 },
  ];

  let nextY = 600;
  for (const s of [...bundle.sections].sort((a, b) => a.order - b.order)) {
    base.push({
      id: `section:${s.id}`,
      label: `Section: ${s.title}`,
      visible: true,
      width: "full",
      x: 20,
      y: nextY,
      w: 460,
    });
    nextY += 180;
  }

  return base;
}

function storageKey(username: string) {
  return `archivv-custom-layout-v2-${username}`;
}

function loadConfig(bundle: ProfileBundle): CustomConfig {
  // Starts completely empty — users add widgets like an iOS/Android home screen.
  const fallback: CustomConfig = {
    mode: "blocks",
    bg: "dots",
    accent: "#4f46e5",
    radius: "rounded",
    blocks: [],
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(bundle.profile.username));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CustomConfig>;
    const catalog = new Map(availableWidgets(bundle).map((w) => [w.id, w]));
    const kept: CustomBlock[] = [];
    for (const sb of parsed.blocks ?? []) {
      const def = catalog.get(sb.id);
      if (def) kept.push({ ...def, ...sb, label: def.label, visible: true });
    }
    return {
      mode: parsed.mode === "free" ? "free" : "blocks",
      bg: (parsed.bg as BgPreset) || "dots",
      accent: parsed.accent || "#4f46e5",
      radius: parsed.radius === "sharp" || parsed.radius === "soft" ? parsed.radius : "rounded",
      blocks: kept,
    };
  } catch {
    return fallback;
  }
}

export function CustomLayoutBuilder({
  bundle,
  isOwner,
}: {
  bundle: ProfileBundle;
  isOwner: boolean;
}) {
  const [config, setConfig] = useState<CustomConfig>(() => loadConfig(bundle));
  const [preview, setPreview] = useState<"desktop" | "mobile">("desktop");
  const [visitorView, setVisitorView] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savedPing, setSavedPing] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [resizingId, setResizingId] = useState<string | null>(null);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const resizeStart = useRef<{ x: number; y: number; w: number; h: number }>({ x: 0, y: 0, w: 300, h: 160 });
  const canvasRef = useRef<HTMLDivElement>(null);

  function cycleShape(id: string) {
    saveNow({
      ...config,
      blocks: config.blocks.map((b) => {
        if (b.id !== id) return b;
        const cur = b.shape ?? config.radius;
        const next = SHAPE_ORDER[(SHAPE_ORDER.indexOf(cur) + 1) % SHAPE_ORDER.length];
        return { ...b, shape: next };
      }),
    });
  }

  function startDrag(e: React.PointerEvent, block: CustomBlock) {
    if (!showEditor || config.mode !== "free") return;
    const isMob = preview === "mobile";
    const bx = isMob ? (block.mx ?? 12) : block.x;
    const by = isMob ? (block.my ?? Math.min(block.y, 600)) : block.y;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOffset.current = {
      dx: e.clientX - rect.left - bx,
      dy: e.clientY - rect.top - by,
    };
    setDraggingId(block.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onDragMove(e: React.PointerEvent, blockId: string) {
    if (draggingId !== blockId || !canvasRef.current) return;
    const isMob = preview === "mobile";
    const rect = canvasRef.current.getBoundingClientRect();
    const rawX = e.clientX - rect.left - dragOffset.current.dx;
    const rawY = e.clientY - rect.top - dragOffset.current.dy;
    const snappedX = Math.max(0, Math.min(rect.width - (isMob ? 120 : 180), Math.round(rawX / 16) * 16));
    const snappedY = Math.max(0, Math.round(rawY / 16) * 16);
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? isMob
            ? { ...b, mx: snappedX, my: snappedY }
            : { ...b, x: snappedX, y: snappedY }
          : b,
      ),
    }));
  }

  function endDrag() {
    if (!draggingId) return;
    setDraggingId(null);
    saveNow(config);
  }

  function startResize(e: React.PointerEvent, block: CustomBlock) {
    e.stopPropagation();
    const isMob = preview === "mobile";
    const cardEl = e.currentTarget.parentElement as HTMLElement;
    resizeStart.current = {
      x: e.clientX,
      y: e.clientY,
      w: (isMob ? block.mw : block.w) || cardEl.offsetWidth || (isMob ? 320 : 300),
      h: (isMob ? block.mh : block.h) || cardEl.offsetHeight || 160,
    };
    setResizingId(block.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onResizeMove(e: React.PointerEvent, blockId: string) {
    if (resizingId !== blockId) return;
    const isMob = preview === "mobile";
    const dx = e.clientX - resizeStart.current.x;
    const dy = e.clientY - resizeStart.current.y;
    const maxW = isMob ? 360 : 1060;
    const newW = Math.max(120, Math.min(maxW, Math.round((resizeStart.current.w + dx) / 16) * 16));
    const newH = Math.max(72, Math.min(900, Math.round((resizeStart.current.h + dy) / 16) * 16));
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? isMob
            ? { ...b, mw: newW, mh: newH }
            : { ...b, w: newW, h: newH }
          : b,
      ),
    }));
  }

  function endResize() {
    if (!resizingId) return;
    setResizingId(null);
    saveNow(config);
  }

  const catalog = useMemo(() => availableWidgets(bundle), [bundle]);
  const addedIds = useMemo(() => new Set(config.blocks.map((b) => b.id)), [config.blocks]);
  const unaddedWidgets = useMemo(
    () => catalog.filter((w) => !addedIds.has(w.id)),
    [catalog, addedIds],
  );

  function addWidget(widget: CustomBlock) {
    const offset = config.blocks.length * 40;
    const next: CustomBlock = {
      ...widget,
      visible: true,
      x: 20 + (offset % 160),
      y: 20 + offset,
    };
    saveNow({ ...config, blocks: [...config.blocks, next] });
  }

  function removeWidget(id: string) {
    saveNow({
      ...config,
      blocks: config.blocks.filter((b) => b.id !== id),
    });
  }

  function saveNow(next: CustomConfig) {
    setConfig(next);
    try {
      window.localStorage.setItem(storageKey(bundle.profile.username), JSON.stringify(next));
      setSavedPing(true);
      setTimeout(() => setSavedPing(false), 1600);
    } catch {
      /* ignore */
    }
  }

  function moveBlock(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= config.blocks.length) return;
    const copy = [...config.blocks];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    saveNow({ ...config, blocks: copy });
  }

  function toggleVisible(id: string) {
    saveNow({
      ...config,
      blocks: config.blocks.map((b) => (b.id === id ? { ...b, visible: !b.visible } : b)),
    });
  }

  function toggleWidth(id: string) {
    saveNow({
      ...config,
      blocks: config.blocks.map((b) =>
        b.id === id ? { ...b, width: b.width === "full" ? "half" : "full" } : b,
      ),
    });
  }

  const isDark = config.bg === "midnight";
  const radius = RADIUS_PX[config.radius];
  const cardBg = isDark ? "#111827" : "#ffffff";
  const cardBorder = isDark ? "#1e293b" : "#e2e8f0";
  const textMain = isDark ? "#f8fafc" : "#0f172a";
  const textMuted = isDark ? "#94a3b8" : "#64748b";

  const canvasBgStyle = useMemo<React.CSSProperties>(() => {
    if (config.bg === "midnight") return { background: "#070b14", color: textMain };
    if (config.bg === "grid") {
      return {
        background:
          "linear-gradient(rgba(15,23,42,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.06) 1px, transparent 1px), #f8fafc",
        backgroundSize: "24px 24px",
        color: textMain,
      };
    }
    if (config.bg === "dots") {
      return {
        background: "radial-gradient(rgba(15,23,42,0.14) 1px, transparent 1px), #f7f8fc",
        backgroundSize: "18px 18px",
        color: textMain,
      };
    }
    if (config.bg === "aurora") {
      return {
        background:
          "radial-gradient(600px 300px at 88% 8%, rgba(99,102,241,0.22), transparent 65%), radial-gradient(500px 280px at 10% 90%, rgba(16,185,129,0.18), transparent 65%), #f8fafc",
        color: textMain,
      };
    }
    if (config.bg === "photo" && bundle.profile.backgroundUrl) {
      return {
        backgroundImage: `linear-gradient(rgba(15,23,42,0.28), rgba(15,23,42,0.38)), url(${bundle.profile.backgroundUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        color: textMain,
      };
    }
    return { background: "#f8fafc", color: textMain };
  }, [config.bg, bundle.profile.backgroundUrl, textMain]);

  const showEditor = isOwner && !visitorView;
  const visibleBlocks = config.blocks.filter((b) => b.visible);
  const pinnedProofs = bundle.proofs.filter((p) => p.pinned);
  const verifiedCount = bundle.proofs.filter((p) => p.verification.status === "verified").length;

  const renderProofMini = (p: Proof) => (
    <Link
      key={p.id}
      href={`/p/${p.id}`}
      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12.5px] transition hover:opacity-85"
      style={{
        borderColor: cardBorder,
        background: isDark ? "#0f172a" : "#f8fafc",
        color: textMain,
      }}
    >
      <div className="flex min-w-0 items-center gap-2">
        {p.verification.status === "verified" ? (
          <CheckCircle2 size={13} className="shrink-0" style={{ color: "#10b981" }} />
        ) : (
          <Circle size={11} className="shrink-0" style={{ color: textMuted }} />
        )}
        <span className="truncate font-semibold">{p.title}</span>
      </div>
      <span className="mono shrink-0 text-[10px]" style={{ color: textMuted }}>
        {formatDateLabel(p.date)}
      </span>
    </Link>
  );

  function renderBlockBody(block: CustomBlock) {
    if (block.id === "avatar") {
      return (
        <div className="flex items-center justify-center py-2">
          {bundle.profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={bundle.profile.avatarUrl} alt={bundle.profile.name} className="h-24 w-24 rounded-full object-cover shadow-md" />
          ) : (
            <span
              className="flex h-24 w-24 items-center justify-center rounded-full text-[30px] font-bold text-white shadow-md"
              style={{ background: config.accent }}
            >
              {initials(bundle.profile.name || bundle.profile.username)}
            </span>
          )}
        </div>
      );
    }

    if (block.id === "name") {
      return (
        <div>
          <h2 className="text-[28px] font-extrabold leading-tight tracking-tight" style={{ color: textMain }}>
            {bundle.profile.name || bundle.profile.username}
          </h2>
          <p className="mono mt-1 text-[12px]" style={{ color: config.accent }}>
            @{bundle.profile.username}
            {bundle.profile.location ? ` · ${bundle.profile.location}` : ""}
          </p>
        </div>
      );
    }

    if (block.id === "bio") {
      return (
        <p className="text-[14px] leading-relaxed" style={{ color: bundle.profile.bio ? textMain : textMuted }}>
          {bundle.profile.bio || "Add a bio in your profile to display it here."}
        </p>
      );
    }

    if (block.id === "banner") {
      return bundle.profile.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={bundle.profile.bannerUrl}
          alt="Banner"
          className="aspect-[3/1] w-full rounded-xl object-cover"
        />
      ) : (
        <div
          className="flex aspect-[3/1] w-full items-center justify-center rounded-xl text-[12px] font-semibold"
          style={{
            background: `linear-gradient(120deg, ${config.accent}22, ${config.accent}0a)`,
            color: textMuted,
          }}
        >
          No banner uploaded yet
        </div>
      );
    }

    if (block.id === "goal") {
      const pct = Math.max(0, Math.min(100, Math.round(bundle.profile.goalProgress || 0)));
      return (
        <div className="space-y-2.5">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: config.accent }}>
            Current goal
          </p>
          <p className="text-[15px] font-bold" style={{ color: textMain }}>
            {bundle.profile.goalTitle || "No goal set yet"}
          </p>
          <div className="h-2 overflow-hidden rounded-full" style={{ background: cardBorder }}>
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: config.accent }} />
          </div>
          <p className="mono text-[10.5px]" style={{ color: textMuted }}>
            {pct}% complete
          </p>
        </div>
      );
    }

    if (block.id === "contact") {
      const first = (bundle.profile.links ?? []).find((l) => safeHref(l.url));
      const href = first ? safeHref(first.url) : null;
      return (
        <div className="space-y-2.5">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: textMuted }}>
            Get in touch
          </p>
          <p className="text-[13px]" style={{ color: textMain }}>
            Want to collaborate or chat about my work?
          </p>
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold text-white"
              style={{ background: config.accent }}
            >
              Contact via {first?.label} <ArrowUpRight size={13} />
            </a>
          ) : (
            <p className="text-[12px]" style={{ color: textMuted }}>
              Add a link (LinkedIn, X, email) in your profile to enable this button.
            </p>
          )}
        </div>
      );
    }

    if (block.id === "skills") {
      return (
        <div className="space-y-2">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: textMuted }}>
            Skills &amp; folders
          </p>
          {bundle.folders.length === 0 ? (
            <p className="text-[12.5px]" style={{ color: textMuted }}>No folders yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {bundle.folders.map((f) => (
                <Link
                  key={f.id}
                  href={`/folders/${f.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold transition hover:opacity-80"
                  style={{ borderColor: cardBorder, color: textMain }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: f.color }} />
                  {f.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (block.id === "last30") {
      const dates = new Set(bundle.proofs.map((p) => p.date));
      const today = new Date();
      let count = 0;
      for (let i = 0; i < 30; i += 1) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        if (dates.has(key)) count += 1;
      }
      const pct = Math.round((count / 30) * 100);
      return (
        <div className="space-y-2">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: textMuted }}>
            Last 30 days
          </p>
          <p className="text-[24px] font-bold leading-none" style={{ color: textMain }}>
            {count} <span className="text-[13px] font-medium" style={{ color: textMuted }}>/ 30 days</span>
          </p>
          <div className="h-2 overflow-hidden rounded-full" style={{ background: cardBorder }}>
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "#10b981" }} />
          </div>
          <Link href="/challenges" className="mono inline-flex items-center gap-1 text-[10.5px]" style={{ color: config.accent }}>
            Open 30-day log <ArrowUpRight size={11} />
          </Link>
        </div>
      );
    }

    if (block.id === "latest") {
      const latest = [...bundle.proofs].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      if (!latest) {
        return <p className="text-[12.5px]" style={{ color: textMuted }}>No proofs yet.</p>;
      }
      return (
        <Link href={`/p/${latest.id}`} className="block space-y-2">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: config.accent }}>
            Latest proof
          </p>
          {latest.photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={latest.photoUrl} alt={latest.title} className="max-h-36 w-full rounded-xl object-cover" />
          )}
          <p className="text-[16px] font-bold leading-snug" style={{ color: textMain }}>
            {latest.title}
          </p>
          {latest.description && (
            <p className="line-clamp-2 text-[12.5px]" style={{ color: textMuted }}>
              {latest.description}
            </p>
          )}
        </Link>
      );
    }

    if (block.id === "verified") {
      const vList = bundle.proofs.filter((p) => p.verification.status === "verified");
      return (
        <div className="space-y-2">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "#10b981" }}>
            Verified only ({vList.length})
          </p>
          {vList.length === 0 ? (
            <p className="text-[12.5px]" style={{ color: textMuted }}>
              Verify a GitHub repo, LeetCode profile, or live certificate to showcase it here.
            </p>
          ) : (
            vList.slice(0, 5).map(renderProofMini)
          )}
        </div>
      );
    }

    if (block.id === "badge") {
      return (
        <div className="space-y-2">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: textMuted }}>
            Live verified badge
          </p>
          <div className="inline-flex overflow-hidden rounded-lg text-[11px] font-semibold">
            <span className="bg-slate-900 px-2.5 py-1.5 font-mono text-white">archivv</span>
            <span className="bg-emerald-600 px-3 py-1.5 text-white">
              {bundle.proofs.length} proofs · {verifiedCount} verified
            </span>
          </div>
          <p className="mono text-[10px]" style={{ color: textMuted }}>
            /api/badge/{bundle.profile.username}
          </p>
        </div>
      );
    }

    if (block.id === "stats") {
      return (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[22px] font-bold" style={{ color: textMain }}>{bundle.proofs.length}</p>
            <p className="mono text-[9.5px] uppercase" style={{ color: textMuted }}>Proofs</p>
          </div>
          <div>
            <p className="text-[22px] font-bold" style={{ color: "#10b981" }}>{verifiedCount}</p>
            <p className="mono text-[9.5px] uppercase" style={{ color: textMuted }}>Verified</p>
          </div>
          <div>
            <p className="text-[22px] font-bold" style={{ color: textMain }}>{bundle.folders.length}</p>
            <p className="mono text-[9.5px] uppercase" style={{ color: textMuted }}>Folders</p>
          </div>
        </div>
      );
    }

    if (block.id === "links") {
      const links = bundle.profile.links ?? [];
      if (links.length === 0) {
        return <p className="text-[12.5px]" style={{ color: textMuted }}>No links added yet.</p>;
      }
      return (
        <div className="flex flex-wrap gap-2">
          {links.map((l) => {
            const href = safeHref(l.url);
            if (!href) return null;
            return (
              <a
                key={l.id}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold text-white"
                style={{ background: config.accent }}
              >
                {l.label} <ArrowUpRight size={12} />
              </a>
            );
          })}
        </div>
      );
    }

    if (block.id === "heatmap") {
      return <ActivityHeatmap proofs={bundle.proofs} weeklyGoal={bundle.profile.weeklyGoal ?? 3} />;
    }

    if (block.id === "pinned") {
      return (
        <div className="space-y-2">
          <p className="mono inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em]" style={{ color: config.accent }}>
            <Pin size={10} /> Pinned
          </p>
          {pinnedProofs.length === 0 ? (
            <p className="text-[12.5px]" style={{ color: textMuted }}>Pin your best proofs to show them here.</p>
          ) : (
            pinnedProofs.map(renderProofMini)
          )}
        </div>
      );
    }

    if (block.id.startsWith("section:")) {
      const sid = block.id.slice("section:".length);
      const sec = bundle.sections.find((s) => s.id === sid);
      const secFolders = bundle.folders.filter((f) => f.sectionId === sid);
      const secProofs = bundle.proofs.filter(
        (p) => p.sectionId === sid || (p.folderId && secFolders.some((f) => f.id === p.folderId)),
      );
      return (
        <div className="space-y-2">
          <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: textMuted }}>
            {sec?.title ?? "Section"}
          </p>
          {secFolders.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {secFolders.map((f) => (
                <Link
                  key={f.id}
                  href={`/folders/${f.id}`}
                  className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ borderColor: cardBorder, color: textMain }}
                >
                  {f.name}
                </Link>
              ))}
            </div>
          )}
          {secProofs.length === 0 ? (
            <p className="text-[12px]" style={{ color: textMuted }}>No proofs in this section yet.</p>
          ) : (
            secProofs.slice(0, 6).map(renderProofMini)
          )}
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <p className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: textMuted }}>
          All proofs
        </p>
        {bundle.proofs.length === 0 ? (
          <p className="text-[12px]" style={{ color: textMuted }}>No proofs yet.</p>
        ) : (
          bundle.proofs.slice(0, 6).map(renderProofMini)
        )}
      </div>
    );
  }

  const freeCanvasHeight = Math.max(
    preview === "mobile" ? 680 : 780,
    ...visibleBlocks.map((b, i) =>
      preview === "mobile"
        ? (b.my ?? 16 + i * 150) + (b.mh ?? 180) + 40
        : b.y + (b.h ?? 220) + 40,
    ),
  );

  return (
    <div className="mx-auto max-w-[1140px] space-y-4 px-4 pb-24">
      {/* Editor Toolbar (Owner only) */}
      {isOwner && (
        <div className="card space-y-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Mode toggle: Blocks vs Free Canvas */}
            <div className="inline-flex rounded-full border p-0.5" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
              <button
                type="button"
                onClick={() => saveNow({ ...config, mode: "blocks" })}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold"
                style={{
                  background: config.mode === "blocks" ? "var(--panel)" : "transparent",
                  color: config.mode === "blocks" ? "var(--text)" : "var(--muted)",
                }}
              >
                <Grid2x2 size={12} /> Blocks
              </button>
              <button
                type="button"
                onClick={() => saveNow({ ...config, mode: "free" })}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold"
                style={{
                  background: config.mode === "free" ? "var(--panel)" : "transparent",
                  color: config.mode === "free" ? "var(--text)" : "var(--muted)",
                }}
              >
                <Move size={12} /> Free canvas
              </button>
            </div>

            {/* Dual Device Preview + Visitor Toggle */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-full border p-0.5" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
                <button
                  type="button"
                  onClick={() => setPreview("desktop")}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    background: preview === "desktop" ? "var(--panel)" : "transparent",
                    color: preview === "desktop" ? "var(--text)" : "var(--muted)",
                  }}
                >
                  <Monitor size={12} /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreview("mobile")}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    background: preview === "mobile" ? "var(--panel)" : "transparent",
                    color: preview === "mobile" ? "var(--text)" : "var(--muted)",
                  }}
                >
                  <Smartphone size={12} /> Mobile
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-white"
                style={{ background: config.accent }}
              >
                <Plus size={13} /> Add widget
              </button>

              <button
                type="button"
                onClick={() => setVisitorView((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold"
                style={{
                  borderColor: visitorView ? "var(--accent)" : "var(--line)",
                  background: visitorView ? "var(--peach)" : "var(--panel)",
                  color: visitorView ? "var(--accent-deep)" : "var(--text-soft)",
                }}
              >
                <Eye size={12} /> {visitorView ? "Exit preview" : "Visitor view"}
              </button>

              <button
                type="button"
                onClick={() =>
                  saveNow({
                    mode: config.mode,
                    bg: "dots",
                    accent: "#4f46e5",
                    radius: "rounded",
                    blocks: [],
                  })
                }
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold"
                style={{ borderColor: "var(--line)", color: "var(--muted)" }}
                title="Clear canvas"
              >
                <RotateCcw size={12} />
              </button>

              {savedPing && (
                <span className="mono inline-flex items-center gap-1 text-[10.5px]" style={{ color: "var(--sage-ink)" }}>
                  <Check size={11} /> Saved
                </span>
              )}
            </div>
          </div>

          {/* Widget picker drawer (like adding widgets to a phone home screen) */}
          {!visitorView && pickerOpen && (
            <div className="space-y-2 border-t pt-2.5" style={{ borderColor: "var(--line)" }}>
              <div className="flex items-center justify-between">
                <span className="mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--muted)" }}>
                  Tap a widget to add it to your canvas
                </span>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  aria-label="Close widget picker"
                  style={{ color: "var(--muted)" }}
                >
                  <X size={14} />
                </button>
              </div>
              {unaddedWidgets.length === 0 ? (
                <p className="text-[12px]" style={{ color: "var(--muted)" }}>
                  All available widgets are already on your canvas.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {unaddedWidgets.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => addWidget(w)}
                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition hover:-translate-y-0.5"
                      style={{
                        borderColor: "var(--line-2)",
                        background: "var(--panel-2)",
                        color: "var(--text)",
                      }}
                    >
                      <Plus size={12} style={{ color: config.accent }} />
                      {w.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!visitorView && (
            <div className="flex flex-wrap items-center gap-3 border-t pt-2.5 text-[11.5px]" style={{ borderColor: "var(--line)" }}>
              {/* Background picker */}
              <div className="flex flex-wrap items-center gap-1">
                <span className="mono mr-1 text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>BG</span>
                {(["clean", "dots", "grid", "aurora", "midnight", "photo"] as BgPreset[]).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => saveNow({ ...config, bg })}
                    className="rounded-full border px-2.5 py-0.5 font-semibold capitalize"
                    style={{
                      borderColor: config.bg === bg ? "var(--accent)" : "var(--line)",
                      background: config.bg === bg ? "var(--peach)" : "transparent",
                      color: config.bg === bg ? "var(--accent-deep)" : "var(--muted)",
                    }}
                  >
                    {bg}
                  </button>
                ))}
              </div>

              {/* Accent dots */}
              <div className="flex items-center gap-1.5">
                <span className="mono text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>Color</span>
                {ACCENTS.map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    onClick={() => saveNow({ ...config, accent: a.value })}
                    title={a.name}
                    aria-label={a.name}
                    className="h-5 w-5 rounded-full border-2"
                    style={{
                      background: a.value,
                      borderColor: config.accent === a.value ? "var(--text)" : "transparent",
                    }}
                  />
                ))}
              </div>

              {/* Corners */}
              <div className="flex items-center gap-1">
                <span className="mono mr-1 text-[9.5px] uppercase" style={{ color: "var(--muted)" }}>Shape</span>
                {(["sharp", "rounded", "soft", "pill"] as RadiusStyle[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => saveNow({ ...config, radius: r })}
                    className="rounded-full border px-2 py-0.5 font-semibold capitalize"
                    style={{
                      borderColor: config.radius === r ? "var(--accent)" : "var(--line)",
                      color: config.radius === r ? "var(--accent-deep)" : "var(--muted)",
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Preview Canvas Frame (Desktop full width or centered Mobile 390px phone frame!) */}
      <div
        className={`mx-auto transition-all duration-200 ${
          preview === "mobile"
            ? "max-w-[406px] rounded-[40px] border-[8px] border-slate-900 shadow-2xl"
            : "w-full rounded-[28px] border shadow-lg"
        }`}
        style={{
          ...canvasBgStyle,
          borderColor: preview === "mobile" ? "#0f172a" : cardBorder,
          overflow: "hidden",
        }}
      >
        {/* Empty state when canvas has zero widgets */}
        {config.blocks.length === 0 ? (
          <div className="flex min-h-[380px] flex-col items-center justify-center p-8 text-center">
            <div
              className="max-w-[360px] rounded-3xl border p-7"
              style={{
                borderColor: cardBorder,
                background: cardBg,
                boxShadow: "0 12px 32px -18px rgba(0,0,0,0.22)",
              }}
            >
              <span
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white"
                style={{ background: config.accent }}
              >
                <Plus size={22} />
              </span>
              <h3 className="mt-4 text-[19px] font-bold" style={{ color: textMain }}>
                Your canvas is empty
              </h3>
              <p className="mt-1.5 text-[13px]" style={{ color: textMuted }}>
                {showEditor
                  ? "Add only the widgets you want — just like customizing a phone home screen."
                  : "This portfolio hasn’t added any widgets yet."}
              </p>
              {showEditor && (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white"
                  style={{ background: config.accent }}
                >
                  <Plus size={15} /> Add your first widget
                </button>
              )}
            </div>
          </div>
        ) : config.mode === "free" ? (
          <div
            ref={canvasRef}
            className="relative w-full p-4"
            style={{ minHeight: freeCanvasHeight }}
          >
            {showEditor && (
              <p className="mono absolute right-3 top-2.5 z-10 rounded-full bg-black/60 px-2.5 py-1 text-[9.5px] text-white backdrop-blur">
                {preview === "mobile"
                  ? "Mobile canvas · drag & resize independently"
                  : "Desktop canvas · drag & resize freely"}
              </p>
            )}
            {visibleBlocks.map((block, idx) => {
              const isMob = preview === "mobile";
              const blockRadius = RADIUS_PX[block.shape ?? config.radius];
              const left = isMob ? (block.mx ?? 16) : block.x;
              const top = isMob ? (block.my ?? 48 + idx * 144) : block.y;
              const width = isMob ? Math.min(block.mw ?? 352, 360) : Math.min(block.w, 1060);
              const height = isMob ? block.mh : block.h;
              return (
              <div
                key={block.id}
                onPointerDown={(e) => startDrag(e, block)}
                onPointerMove={(e) => onDragMove(e, block.id)}
                onPointerUp={endDrag}
                style={{
                  position: "absolute",
                  left,
                  top,
                  width,
                  minHeight: height,
                  touchAction: showEditor ? "none" : "auto",
                  borderRadius: blockRadius === 999 ? 48 : blockRadius,
                  background: cardBg,
                  border: `1px solid ${draggingId === block.id || resizingId === block.id ? config.accent : cardBorder}`,
                  boxShadow: draggingId === block.id ? "0 18px 40px -12px rgba(0,0,0,0.28)" : "0 4px 16px -8px rgba(0,0,0,0.12)",
                  cursor: showEditor ? (draggingId === block.id ? "grabbing" : "grab") : "default",
                  zIndex: draggingId === block.id || resizingId === block.id ? 20 : 1,
                }}
                className="relative overflow-hidden p-4"
              >
                {showEditor && (
                  <div className="mb-2 flex items-center justify-between gap-2 border-b pb-1.5" style={{ borderColor: cardBorder }}>
                    <span className="mono inline-flex items-center gap-1 truncate text-[9.5px] uppercase" style={{ color: textMuted }}>
                      <Move size={10} /> {block.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => cycleShape(block.id)}
                        title={`Shape: ${block.shape ?? config.radius} (click to change)`}
                        className="rounded px-1.5 py-0.5 font-mono text-[9px] uppercase hover:bg-slate-500/10"
                        style={{ color: config.accent }}
                      >
                        {block.shape ?? config.radius}
                      </button>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => removeWidget(block.id)}
                        aria-label="Remove widget"
                        title="Remove widget"
                        style={{ color: "#e11d48" }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                )}
                {renderBlockBody(block)}
                {/* Bottom-right drag-to-resize handle */}
                {showEditor && (
                  <div
                    role="presentation"
                    title="Drag to resize"
                    onPointerDown={(e) => startResize(e, block)}
                    onPointerMove={(e) => onResizeMove(e, block.id)}
                    onPointerUp={endResize}
                    className="absolute bottom-1 right-1 flex h-7 w-7 cursor-nwse-resize items-center justify-center rounded-full"
                    style={{ background: "rgba(99,102,241,0.16)", color: config.accent, touchAction: "none" }}
                  >
                    <span className="block h-2.5 w-2.5 border-b-2 border-r-2" style={{ borderColor: config.accent }} />
                  </div>
                )}
              </div>
              );
            })}
          </div>
        ) : (
          /* Blocks Mode (and automatic clean mobile stack!) */
          <div className={`grid gap-4 p-4 sm:p-6 ${preview === "mobile" ? "grid-cols-1" : "md:grid-cols-2"}`}>
            {(showEditor ? config.blocks : visibleBlocks).map((block, idx) => {
              const blockRadius = RADIUS_PX[block.shape ?? config.radius];
              return (
              <div
                key={block.id}
                className={`p-4 transition ${
                  preview !== "mobile" && block.width === "full" ? "md:col-span-2" : ""
                } ${!block.visible ? "opacity-45" : ""}`}
                style={{
                  borderRadius: blockRadius === 999 ? 48 : blockRadius,
                  minHeight: block.h,
                  background: cardBg,
                  border: `1px solid ${cardBorder}`,
                  boxShadow: "0 4px 16px -10px rgba(0,0,0,0.12)",
                }}
              >
                {showEditor && (
                  <div className="mb-2.5 flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: cardBorder }}>
                    <span className="mono truncate text-[9.5px] uppercase tracking-[0.12em]" style={{ color: textMuted }}>
                      {block.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => cycleShape(block.id)}
                        title={`Shape: ${block.shape ?? config.radius} (click to change)`}
                        className="rounded px-1.5 py-0.5 font-mono text-[9px] uppercase hover:bg-slate-500/10"
                        style={{ color: config.accent }}
                      >
                        {block.shape ?? config.radius}
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="rounded p-1 hover:bg-slate-500/10 disabled:opacity-30"
                        style={{ color: textMuted }}
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, 1)}
                        disabled={idx === config.blocks.length - 1}
                        aria-label="Move down"
                        className="rounded p-1 hover:bg-slate-500/10 disabled:opacity-30"
                        style={{ color: textMuted }}
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWidth(block.id)}
                        title={block.width === "full" ? "Switch to Half width" : "Switch to Full width"}
                        className="rounded px-1.5 py-0.5 font-mono text-[9px] uppercase hover:bg-slate-500/10"
                        style={{ color: textMuted }}
                      >
                        {block.width === "full" ? "Full" : "Half"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeWidget(block.id)}
                        title="Remove widget"
                        aria-label="Remove widget"
                        className="rounded p-1 hover:bg-rose-500/10"
                        style={{ color: "#e11d48" }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                )}
                {renderBlockBody(block)}
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
