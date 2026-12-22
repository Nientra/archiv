"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpenText, CalendarDays, ChevronLeft, Moon, Plus, Sun, User, Folder } from "lucide-react";

export function TopBar({
  back,
  title,
  right,
}: {
  back?: string;
  title?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="topbar">
      <div className="flex min-w-0 items-center gap-2">
        {back ? (
          <Link href={back} className="flex items-center gap-1 text-[13px] font-medium" style={{ color: "var(--muted)" }}>
            <ChevronLeft size={16} />
            <span className="truncate">{title ?? "Back"}</span>
          </Link>
        ) : (
          <Link href="/" className="brand">
            <span className="mark">
              <BookOpenText size={16} />
            </span>
            <span className="word">Archiv</span>
          </Link>
        )}
      </div>
      <div className="flex items-center gap-2">{right}</div>
    </header>
  );
}

const TABS = [
  { href: "/", label: "Profile", Icon: User },
  { href: "/skills", label: "Skills", Icon: Folder },
  { href: "/add", label: "Add", Icon: Plus },
  { href: "/days", label: "Days", Icon: CalendarDays },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav className="tabbar">
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} className={`tab ${active ? "on" : ""}`}>
            <Icon size={17} strokeWidth={active ? 2.1 : 1.7} />
            {label}
          </Link>
        );
      })}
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
