import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, CalendarDays, Plus } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "Archiv",
  description:
    "Show your skills and your daily learning as permanent, organised proof — folders, pinned best proofs and a day-by-day log.",
};

const themeScript = `(function(){try{var t=localStorage.getItem('archiv-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-soft)]/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl sunset-gradient text-white shadow-warm-sm">
                <BookOpenText size={18} />
              </span>
              <span className="font-display text-lg font-bold leading-none sm:text-xl">
                Archiv
              </span>
            </Link>
            <nav className="flex items-center gap-1 sm:gap-2">
              <Link
                href="/days"
                className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-[var(--muted)] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)] sm:inline-flex"
              >
                <CalendarDays size={16} /> My Days
              </Link>
              <Link
                href="/add"
                className="inline-flex items-center gap-1.5 rounded-full sunset-gradient px-3 py-2 text-sm font-semibold text-white shadow-warm-sm transition hover:opacity-90"
              >
                <Plus size={16} /> <span className="hidden sm:inline">Add Proof</span>
                <span className="sm:hidden">Add</span>
              </Link>
              <ThemeToggle />
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 pb-16">{children}</main>

        <footer className="border-t border-[var(--border)] py-6">
          <p className="text-center text-xs text-[var(--muted)]">
            Archiv — your learning, archived. Built by Subash, Coimbatore.
          </p>
        </footer>
      </body>
    </html>
  );
}
