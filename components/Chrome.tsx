"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpenText, CalendarDays, ChevronLeft, Compass, Layers, LogIn, LogOut, Moon, Plus, Search, Settings, Sun, Trophy, User, Wrench } from "lucide-react";
import { useSession } from "@/lib/useArchiv";
import { signOut } from "@/lib/supabase";
import { initials } from "@/lib/format";

/**
 * The owner's face, cached in this browser so the top bar can show it on every
 * page without loading the whole profile bundle. Signed URLs expire, so a
 * broken image falls back to initials.
 */
const AVATAR_KEY = "archiv-owner-avatar";
const AVATAR_EVENT = "archiv-avatar";

export function rememberOwnerAvatar(
  name: string,
  url: string | null,
  username?: string,
  ownerId?: string,
): void {
  try {
    const prev = window.localStorage.getItem(AVATAR_KEY);
    // The same signed URL means the same photo, so nothing re-renders. A new
    // photo comes back as a new URL and is written straight through.
    if (prev && url) {
      const before = JSON.parse(prev) as { url?: string | null };
      if (before.url === url) return;
    }
    const versioned = url ? `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}` : null;
    window.localStorage.setItem(AVATAR_KEY, JSON.stringify({ name, url: versioned, username, ownerId }));
    window.dispatchEvent(new Event(AVATAR_EVENT));
  } catch {
    /* private mode — the initials fallback still works */
  }
}

/** Signing out drops the cached face and handle, so no reload or fresh tab can
    show the previous owner. */
export function forgetOwnerAvatar(): void {
  try {
    window.localStorage.removeItem(AVATAR_KEY);
    window.dispatchEvent(new Event(AVATAR_EVENT));
  } catch {
    /* private mode — nothing was cached to begin with */
  }
}

type CachedAvatar = { name: string; url: string | null; username?: string; ownerId?: string };

/**
 * The cached face belongs to one account. A second person signing in on the
 * same browser used to inherit it: their top bar wore the previous account's
 * photo and linked to the previous account's profile. The cache now carries
 * the id it was written for and is dropped the moment the session is someone
 * else.
 */
export function useOwnerAvatar(ownerId: string | null): CachedAvatar | null {
  const [avatar, setAvatar] = useState<CachedAvatar | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        const raw = window.localStorage.getItem(AVATAR_KEY);
        if (!raw) {
          setAvatar(null);
          return;
        }
        const parsed = JSON.parse(raw) as CachedAvatar;
        if (!ownerId || parsed.ownerId !== ownerId) {
          window.localStorage.removeItem(AVATAR_KEY);
          setAvatar(null);
          return;
        }
        setAvatar(parsed);
      } catch {
        /* ignore */
      }
    };
    read();
    window.addEventListener(AVATAR_EVENT, read);
    return () => window.removeEventListener(AVATAR_EVENT, read);
  }, [ownerId]);
  return avatar;
}

function AvatarLink() {
  const session = useSession();
  const avatar = useOwnerAvatar(session.userId);
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Signed out, the header offers the way in instead of wearing someone's face.
  if (session.ready && !session.userId) {
    return (
      <Link href="/signin" className="topbar-signin" aria-label="Sign in" title="Sign in">
        <LogIn size={14} />
        <span>Sign in</span>
      </Link>
    );
  }

  const profileHref = avatar?.username ? `/u/${avatar.username}` : "/explore";

  async function handleSignOut() {
    setOpen(false);
    try {
      await signOut();
    } catch {
      /* proceed to clear local cache */
    }
    forgetOwnerAvatar();
    window.location.href = "/";
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="topbar-avatar"
        aria-label="Account menu"
        aria-expanded={open}
        title="Account menu"
      >
        {avatar?.url && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar.url} alt="" onError={() => setBroken(true)} />
        ) : (
          <span>{initials(avatar?.name || "You")}</span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="card absolute right-0 top-10 z-50 w-56 overflow-hidden p-1.5 shadow-xl"
            style={{ background: "var(--panel)", borderColor: "var(--line)" }}
          >
            <div className="border-b px-3 py-2" style={{ borderColor: "var(--line)" }}>
              <p className="truncate text-[13px] font-semibold leading-tight">
                {avatar?.name || "Your account"}
              </p>
              {avatar?.username && (
                <p className="mono truncate text-[10px]" style={{ color: "var(--muted)" }}>
                  @{avatar.username}
                </p>
              )}
            </div>

            <div className="py-1">
              <Link
                href={profileHref}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
              >
                <User size={14} style={{ color: "var(--muted)" }} /> View profile
              </Link>
              <Link
                href="/add"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
              >
                <Plus size={14} style={{ color: "var(--muted)" }} /> Add a proof
              </Link>
              <Link
                href="/manage"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
              >
                <Layers size={14} style={{ color: "var(--muted)" }} /> Manage proofs
              </Link>
              <Link
                href="/tools"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
              >
                <Wrench size={14} style={{ color: "var(--muted)" }} /> Tools &amp; Export
              </Link>
              <Link
                href="/challenges"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
              >
                <Trophy size={14} style={{ color: "var(--muted)" }} /> 30-Day Proof Log
              </Link>
              <Link
                href="/days"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
              >
                <CalendarDays size={14} style={{ color: "var(--muted)" }} /> Your numbers
              </Link>
              <Link
                href="/account"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
              >
                <Settings size={14} style={{ color: "var(--muted)" }} /> Account settings
              </Link>
            </div>

            <div className="border-t pt-1" style={{ borderColor: "var(--line)" }}>
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleSignOut()}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-semibold transition hover:bg-[var(--panel-2)]"
                style={{ color: "#e11d48" }}
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function TopBar({
  back,
  title,
  right,
}: {
  back?: string;
  title?: string;
  right?: React.ReactNode;
}) {
  const pathname = usePathname();
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="topbar">
      <div className="flex min-w-0 items-center gap-2">
        {back && (
          <Link
            href={back}
            className="topbar-back"
            aria-label={title ? `Back to ${title}` : "Back"}
            title={title ?? "Back"}
          >
            <ChevronLeft size={17} />
          </Link>
        )}
        <Link href="/" className="brand">
          <span className="mark">
            <BookOpenText size={16} />
          </span>
          <span className="word">Archivv</span>
        </Link>
      </div>

      <nav className="desktop-nav" aria-label="Primary">
        <Link href="/explore" className={`desktop-nav-link ${isOn("/explore") ? "on" : ""}`}>
          Explore
        </Link>
        <Link href="/days" className={`desktop-nav-link ${isOn("/days") ? "on" : ""}`}>
          Days
        </Link>
        <Link href="/tools" className={`desktop-nav-link ${isOn("/tools") ? "on" : ""}`}>
          Tools
        </Link>
        <Link href="/challenges" className={`desktop-nav-link ${isOn("/challenges") ? "on" : ""}`}>
          Challenges
        </Link>
        <Link href="/add" className="desktop-nav-cta">
          <Plus size={14} strokeWidth={2.5} />
          Add proof
        </Link>
      </nav>

      <div className="flex items-center gap-2">
        <Link
          href="/search"
          className="topbar-icon"
          aria-label="Search"
          title="Search"
          style={{ borderColor: "var(--line-2)", color: "var(--muted)", background: "var(--panel)" }}
        >
          <Search size={15} />
        </Link>
        {right ?? <ThemeToggle />}
        <AvatarLink />
      </div>
    </header>
  );
}

/**
 * Bottom bar: Explore, a raised add button, Days. The profile lives on the
 * avatar in the top bar.
 */
export function TabBar() {
  const pathname = usePathname();
  const on = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <nav className="tabbar">
      <Link href="/explore" className={`tab ${on("/explore") ? "on" : ""}`}>
        <Compass size={18} strokeWidth={on("/explore") ? 2.1 : 1.7} />
        Explore
      </Link>
      <Link href="/tools" className={`tab ${on("/tools") ? "on" : ""}`}>
        <Wrench size={18} strokeWidth={on("/tools") ? 2.1 : 1.7} />
        Tools
      </Link>
      <Link href="/add" className="tab-add" aria-label="Add a proof" title="Add a proof">
        <Plus size={26} strokeWidth={2.4} />
      </Link>
      <Link href="/challenges" className={`tab ${on("/challenges") ? "on" : ""}`}>
        <Trophy size={18} strokeWidth={on("/challenges") ? 2.1 : 1.7} />
        Challenges
      </Link>
      <Link href="/days" className={`tab ${on("/days") ? "on" : ""}`}>
        <CalendarDays size={18} strokeWidth={on("/days") ? 2.1 : 1.7} />
        Days
      </Link>
    </nav>
  );
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("archiv-theme", next ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch chrome to light" : "Switch chrome to dark"}
      title="Dark mode changes the app chrome only — profiles stay on paper"
      className="flex h-8 w-8 items-center justify-center rounded-full border"
      style={{ borderColor: "var(--line-2)", color: "var(--muted)", background: "var(--panel)" }}
    >
      {dark ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}
