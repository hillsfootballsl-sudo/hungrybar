"use client";
// Shared pieces of the TV menu boards: a fixed 1920×1080 stage scaled to whatever the TV's browser
// reports, still pictures of the food, and small labels.
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ItemArt } from "@/components/ItemArt";
import { pizzaSpec, pizzaStillURL } from "@/components/RealPizza";
import { demoBuild } from "@/components/store/ui";
import { buildImageURL, buildSpec } from "@/lib/buildPaint";
import type { Catalog, CatProduct } from "@/lib/types";

export const W = 1920;
export const H = 1080;

/** Rs amount without the "Rs." (the boards say once that prices are in rupees) */
export const num = (n: number) => Math.round(n).toLocaleString("en-LK");

export function TvStage({ children, label }: { children: React.ReactNode; label: string }) {
  const router = useRouter();
  const [k, setK] = useState(1);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const fit = () => setK(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // new prices and items show up by themselves; a full reload twice a day picks up app updates
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 120_000);
    const r = setTimeout(() => window.location.reload(), 12 * 3600_000);
    return () => {
      clearInterval(t);
      clearTimeout(r);
    };
  }, [router]);

  // keep the TV's browser from dimming or sleeping
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const ask = async () => {
      try {
        if (document.visibilityState === "visible") lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null;
      } catch {
        // not supported or not allowed: the TV's own settings decide
      }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => {});
    };
  }, []);

  // the hint only shows while someone moves a mouse / remote pointer, never on the photos of the board
  useEffect(() => {
    let t = 0;
    const show = () => {
      if (document.fullscreenElement) return;
      setHint(true);
      clearTimeout(t);
      t = window.setTimeout(() => setHint(false), 3000);
    };
    window.addEventListener("pointermove", show);
    return () => {
      window.removeEventListener("pointermove", show);
      clearTimeout(t);
    };
  }, []);

  const full = () => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-black" style={{ cursor: hint ? "pointer" : "none" }} onClick={full} role="presentation">
      <div
        className="absolute left-1/2 top-1/2 overflow-hidden"
        style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${k})` }}
        aria-label={label}
      >
        {children}
      </div>
      {hint && <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-4 py-2 text-sm font-bold text-white">Click or press OK for full screen</p>}
    </div>
  );
}

// ── still pictures, drawn one at a time after the board shows ──
const cache = new Map<string, string>();
const queue: (() => void)[] = [];
let busy = false;
function pump() {
  if (busy) return;
  const job = queue.shift();
  if (!job) return;
  busy = true;
  setTimeout(() => {
    try {
      job();
    } finally {
      busy = false;
      pump();
    }
  }, 10);
}
function useStill(key: string, make: () => string) {
  const [src, setSrc] = useState(() => cache.get(key) ?? "");
  useEffect(() => {
    const hit = cache.get(key);
    if (hit) return setSrc(hit);
    let live = true;
    queue.push(() => {
      const url = cache.get(key) ?? make();
      cache.set(key, url);
      if (live) setSrc(url);
    });
    pump();
    return () => {
      live = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return src;
}

/** The biggest round size: a pizza drawn at its fullest */
export const bigRound = (cat: Catalog) => [...cat.sizes].filter((s) => s.shape !== "RECT").sort((a, b) => b.persons - a.persons)[0];

export function PizzaStill({ cat, product, sizeId, px = 400, className = "" }: { cat: Catalog; product: CatProduct; sizeId?: string | null; px?: number; className?: string }) {
  const size = sizeId ?? (cat.sizes.find((s) => s.id === product.variants[0]?.sizeId)?.shape === "RECT" ? product.variants[0]?.sizeId : bigRound(cat)?.id);
  const src = useStill(`pz:${product.id}:${size}:${px}:${JSON.stringify(product.toppings)}`, () => pizzaStillURL(pizzaSpec(cat, size, cat.crusts[0]?.id, product.toppings), px));
  if (product.image) return <img src={product.image} alt="" className={`rounded-full object-cover ${className}`} />;
  return src ? <img src={src} alt="" className={className} /> : <span className={`block ${className}`} />;
}

export function BuildStill({ cat, product, px = 360, className = "" }: { cat: Catalog; product: CatProduct; px?: number; className?: string }) {
  const src = useStill(`bd:${product.id}:${px}`, () => buildImageURL(buildSpec(cat, product, demoBuild(cat, product)), px));
  return src ? <img src={src} alt="" className={`object-contain ${className}`} /> : <span className={`block ${className}`} />;
}

/** Any menu item: its photo if one was uploaded, else the same drawings the website uses */
export function ItemPic({ cat, product, px = 300, className = "" }: { cat: Catalog; product: CatProduct; px?: number; className?: string }) {
  if (product.image) return <img src={product.image} alt="" className={`object-cover ${className}`} />;
  if (product.kind === "PIZZA") return <PizzaStill cat={cat} product={product} px={px} className={className} />;
  if (product.build) return <BuildStill cat={cat} product={product} px={px} className={className} />;
  return <ItemArt art={product.art} className={className} />;
}

export function VegDot({ veg, size = 30 }: { veg: boolean; size?: number }) {
  const c = veg ? "#3FA34D" : "#E0442E";
  return (
    <span className="inline-grid shrink-0 place-items-center rounded-[6px] border-[3px] bg-white" style={{ width: size, height: size, borderColor: c }} aria-label={veg ? "Vegetarian" : "Non-vegetarian"}>
      {veg ? (
        <span className="rounded-full" style={{ width: size * 0.42, height: size * 0.42, background: c }} />
      ) : (
        <span style={{ width: 0, height: 0, borderLeft: `${size * 0.22}px solid transparent`, borderRight: `${size * 0.22}px solid transparent`, borderBottom: `${size * 0.38}px solid ${c}` }} />
      )}
    </span>
  );
}

const TAG: Record<string, [string, string]> = {
  bestseller: ["Bestseller", "bg-mustard text-char"],
  new: ["New", "bg-basil text-white"],
  spicy: ["Spicy", "bg-tomato text-white"],
  family: ["Family", "bg-mustard text-char"],
  favourite: ["Fan favourite", "bg-mustard text-char"],
  loaded: ["Loaded", "bg-cream text-char"],
  save: ["Best value", "bg-mustard text-char"],
};
export function Tags({ tags, max = 2, size = 22 }: { tags: string[]; max?: number; size?: number }) {
  const list = tags.filter((t) => TAG[t]).slice(0, max);
  if (!list.length) return null;
  return (
    <>
      {list.map((t) => (
        <span key={t} className={`shrink-0 rounded-full font-display uppercase leading-none tracking-wide ${TAG[t][1]}`} style={{ fontSize: size, padding: `${size * 0.3}px ${size * 0.55}px ${size * 0.24}px` }}>
          {TAG[t][0]}
        </span>
      ))}
    </>
  );
}

/** Dark board background in the brand's look: charcoal, food doodles, a warm glow */
export function BoardBack({ glow = "left" }: { glow?: "left" | "right" | "both" }) {
  return (
    <>
      <div className="absolute inset-0 bg-[#1B1B1B]" />
      <div className="doodles-dark absolute inset-0 opacity-50" />
      {(glow === "left" || glow === "both") && <div className="absolute -left-60 -top-60 h-[820px] w-[820px] rounded-full bg-tomato/25 blur-[160px]" />}
      {(glow === "right" || glow === "both") && <div className="absolute -bottom-72 -right-60 h-[820px] w-[820px] rounded-full bg-mustard/15 blur-[160px]" />}
    </>
  );
}

export function BoardHeader({ kicker, title, right }: { kicker: string; title: string; right?: React.ReactNode }) {
  return (
    <header className="relative flex h-[176px] items-end justify-between gap-10 px-14 pb-5">
      <div className="flex min-w-0 items-end gap-6">
        <img src="/brand/logo.png" alt="Hungry Bar" className="h-[118px] w-[118px] shrink-0 rounded-full shadow-[0_10px_40px_rgba(0,0,0,.5)] ring-4 ring-white/10" />
        <div className="min-w-0 pb-1">
          <p className="text-[22px] font-extrabold uppercase tracking-[.28em] text-mustard">{kicker}</p>
          <h1 className="h-display whitespace-nowrap text-[100px] text-cream">{title}</h1>
        </div>
      </div>
      {right}
    </header>
  );
}

export function BoardFooter({ items }: { items: string[] }) {
  return (
    <footer className="absolute inset-x-0 bottom-0 flex h-[90px] items-center justify-center gap-7 bg-tomato px-10 text-white">
      {items.map((t, i) => (
        <span key={t} className="flex items-center gap-7 whitespace-nowrap font-display text-[36px] uppercase leading-none tracking-wide">
          {i > 0 && <span className="text-[30px] text-mustard">✦</span>}
          {t}
        </span>
      ))}
    </footer>
  );
}

export const hostOf = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

/** One line of text that shrinks (down to `min` of its size) until it fits its box, so long names never get cut */
export function Fit({ text, size, min = 0.66, className = "", as: Tag = "p" }: { text: string; size: number; min?: number; className?: string; as?: "p" | "h2" | "h3" | "span" }) {
  const ref = useRef<HTMLElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    let f = size;
    el.style.fontSize = `${f}px`;
    while (el.scrollWidth > el.clientWidth + 1 && f > size * min) {
      f -= 1;
      el.style.fontSize = `${f}px`;
    }
  };
  useLayoutEffect(fit, [text, size, min]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void document.fonts?.ready.then(fit); // Anton arrives after the first paint
  }, [text, size]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Tag ref={ref as never} className={`min-w-0 overflow-hidden text-ellipsis whitespace-nowrap ${className}`} style={{ fontSize: size }}>
      {text}
    </Tag>
  );
}
