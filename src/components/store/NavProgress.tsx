"use client";
// A thin bar across the top that starts the instant a link is tapped, so a tap always shows it worked
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function startNav() {
  window.dispatchEvent(new Event("hb:nav"));
}

export function NavProgress() {
  const path = usePathname();
  const sp = useSearchParams();
  const [on, setOn] = useState(false);
  const [w, setW] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const start = () => {
      timers.current.forEach(clearTimeout);
      setOn(true);
      setW(12);
      timers.current = [setTimeout(() => setW(45), 120), setTimeout(() => setW(70), 900), setTimeout(() => setW(88), 2500), setTimeout(() => setOn(false), 15000)];
    };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("tel:") || href.startsWith("mailto:")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin) return;
      if (u.pathname === location.pathname && u.search === location.search) return;
      start();
    };
    document.addEventListener("click", click, true);
    window.addEventListener("hb:nav", start);
    return () => {
      document.removeEventListener("click", click, true);
      window.removeEventListener("hb:nav", start);
    };
  }, []);

  // the new page is showing: finish the bar
  useEffect(() => {
    if (!on) return;
    timers.current.forEach(clearTimeout);
    setW(100);
    const t = setTimeout(() => {
      setOn(false);
      setW(0);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, sp]);

  if (!on) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]" role="progressbar" aria-label="Loading">
      <div className="h-full bg-tomato shadow-[0_0_8px_#EE4224] transition-[width] duration-300 ease-out" style={{ width: `${w}%` }} />
    </div>
  );
}
