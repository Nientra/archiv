"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * A click that starts a navigation has to show something before the next page
 * paints, or the app feels dead. This draws a two-pixel bar along the top the
 * moment an internal link is tapped and clears it when the new route lands.
 */
export default function RouteProgress() {
  const pathname = usePathname();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/") || anchor.target === "_blank") return;
      if (href === window.location.pathname) return;
      setDone(false);
      setRunning(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // A route change ends the bar. It fades rather than snapping off.
  useEffect(() => {
    setRunning(false);
    setDone(true);
    const handle = setTimeout(() => setDone(false), 260);
    return () => clearTimeout(handle);
  }, [pathname]);

  return (
    <div className={`route-bar ${running ? "on" : ""} ${done ? "done" : ""}`} aria-hidden>
      <span />
    </div>
  );
}
