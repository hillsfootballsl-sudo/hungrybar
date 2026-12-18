"use client";
// The kitchen recipe book on the tablet: every menu item by kitchen section (Pizzas & Sides,
// Subs & Sandwiches, Juices & Mojitos…), each opening its recipe sheet. A tablet opens on its own
// kitchen section (the same one the kitchen screen remembers).
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ItemArt } from "@/components/ItemArt";
import { sopIndex, sopSheet, type SopBook, type SopChoice } from "@/lib/sop";
import type { Catalog } from "@/lib/types";
import { SopPicture, SopSheetView } from "./SopSheetView";

const SAVED = "hb_kitchen_section";
const DEALS = "deals";
const CUSTOM = "custom";

type Sel = { p: string; size?: string | null; crust?: string | null } | null;

function readUrl(): { s: string | null; sel: Sel } {
  const q = new URLSearchParams(window.location.search);
  const p = q.get("p");
  return { s: q.get("s"), sel: p ? { p, size: q.get("size"), crust: q.get("crust") } : null };
}

export function SopBookClient({ catalog, book }: { catalog: Catalog; book: SopBook }) {
  const index = useMemo(() => sopIndex(catalog, book), [catalog, book]);
  const tabs = useMemo(() => [...index.sections.map((s) => ({ id: s.id, name: s.name, n: s.items.length })), ...(index.deals.length ? [{ id: DEALS, name: "Deals", n: index.deals.length }] : [])], [index]);
  const [tab, setTab] = useState(tabs[0]?.id ?? "");
  const [sel, setSel] = useState<Sel>(null);
  const [q, setQ] = useState("");

  // open on this tablet's kitchen section, or what the address says
  useEffect(() => {
    const u = readUrl();
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(SAVED);
    } catch {}
    const want = u.s ?? saved;
    if (want && tabs.some((t) => t.id === want)) setTab(want);
    if (u.sel) setSel(u.sel);
    const back = () => setSel(readUrl().sel);
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [tabs]);

  const go = useCallback((next: Sel, push = true) => {
    setSel(next);
    const u = new URL(window.location.href);
    for (const k of ["p", "size", "crust"]) u.searchParams.delete(k);
    if (next) {
      u.searchParams.set("p", next.p);
      if (next.size) u.searchParams.set("size", next.size);
      if (next.crust) u.searchParams.set("crust", next.crust);
    }
    if (push) window.history.pushState(null, "", u);
    else window.history.replaceState(null, "", u);
    window.scrollTo({ top: 0 });
  }, []);
  const pickTab = (id: string) => {
    setTab(id);
    const u = new URL(window.location.href);
    u.searchParams.set("s", id);
    window.history.replaceState(null, "", u);
  };

  const sheet = useMemo(() => {
    if (!sel) return null;
    const choice: SopChoice = sel.p === CUSTOM ? { productId: null, sizeId: sel.size } : { productId: sel.p, sizeId: sel.size, crustId: sel.crust };
    return sopSheet(catalog, book, choice);
  }, [sel, catalog, book]);

  const term = q.trim().toLowerCase();
  const current = index.sections.find((s) => s.id === tab);
  const items = term ? index.sections.flatMap((s) => s.items).filter((i) => i.name.toLowerCase().includes(term)) : current?.items ?? [];
  const deals = tab === DEALS && !term ? index.deals : [];

  return (
    <div className="print-page min-h-[100dvh] bg-char-800 text-cream print:bg-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-char-800/95 px-4 py-2 backdrop-blur print:hidden">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <a href="/staff" className="flex shrink-0 items-center gap-1.5 rounded-lg py-1 pr-2 hover:bg-white/10" aria-label="Staff app home">
            <Image src="/brand/logo.png" alt="" width={40} height={40} />
            <span className="text-lg leading-none" aria-hidden>⌂</span>
          </a>
          <span className="font-display text-xl uppercase">📖 Recipe book</span>
          {sel ? (
            <button onClick={() => (window.history.length > 1 ? window.history.back() : go(null, false))} className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold">← All recipes</button>
          ) : (
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an item…" aria-label="Find an item" className="h-10 min-w-0 flex-1 rounded-lg bg-white/10 px-3 text-cream placeholder:text-cream/40 sm:max-w-xs" />
          )}
          <a href={`/kitchen${tab && tab !== DEALS ? `?s=${encodeURIComponent(tab)}` : ""}`} className="ml-auto rounded-lg bg-mustard px-3 py-2 text-sm font-bold text-char">🔥 Kitchen screen</a>
        </div>
        {!sel && (
          <nav aria-label="Kitchen section" className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => { setQ(""); pickTab(t.id); }} aria-pressed={tab === t.id && !term} className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold ${tab === t.id && !term ? "bg-cream text-char" : "bg-white/10 text-cream/80 hover:bg-white/15"}`}>
                {t.name} <span className="ml-1 opacity-60">{t.n}</span>
              </button>
            ))}
          </nav>
        )}
      </header>

      {sel && sheet ? (
        <main className="min-h-[calc(100dvh-60px)] bg-cream-200 p-3 md:p-5 print:bg-white print:p-0">
          <SopSheetView
            sheet={sheet}
            catalog={catalog}
            onSize={(id) => go({ ...sel, size: id }, false)}
            onCrust={(id) => go({ ...sel, crust: id }, false)}
            onOpenPart={(p) => go({ p: p.productId, size: p.sizeId ?? null })}
          />
        </main>
      ) : sel ? (
        <p className="p-8 text-center text-cream/60">This item isn&apos;t on the menu any more.</p>
      ) : (
        <main className="p-3 md:p-5">
          {term && <p className="mb-3 text-sm text-cream/60">{items.length} found</p>}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {items.map((it) => {
              const p = it.productId ? catalog.products.find((x) => x.id === it.productId) : undefined;
              const sizeId = it.sizeId ?? p?.variants[0]?.sizeId ?? null;
              return (
                <li key={it.productId ?? CUSTOM}>
                  <button onClick={() => go({ p: it.productId ?? CUSTOM, size: it.productId ? null : sizeId })} className="group flex h-full w-full flex-col overflow-hidden rounded-3xl bg-cream-100 text-left text-char ring-1 ring-white/10 transition hover:ring-4 hover:ring-mustard">
                    <div className="grid aspect-[4/3] w-full place-items-center bg-[radial-gradient(circle,#FFF8EA,#F1DDB3)]">
                      {p?.image ? (
                        <img src={p.image} alt="" className="h-full w-full object-cover" />
                      ) : p?.kind === "PIZZA" || !p ? (
                        <SopPicture pic={{ kind: "pizza", sizeId: sizeId ?? "", crustId: null, toppings: p?.toppings ?? {} }} catalog={catalog} px={240} className="h-[88%] w-[88%]" />
                      ) : p.build ? (
                        <SopPicture pic={{ kind: "build", productId: p.id, build: p.build.defaults }} catalog={catalog} px={240} className="h-[88%] w-[88%]" />
                      ) : (
                        <ItemArt art={p.art} className="h-[70%] w-[70%]" />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <p className="font-display text-xl uppercase leading-[1.05] md:text-2xl">{it.name}</p>
                      <p className="mt-auto pt-1 text-sm font-bold text-tomato">How to make it →</p>
                    </div>
                  </button>
                </li>
              );
            })}
            {deals.map((d) => (
              <li key={d.productId}>
                <button onClick={() => go({ p: d.productId })} className="flex h-full w-full flex-col justify-between rounded-3xl bg-cream-100 p-4 text-left text-char ring-1 ring-white/10 hover:ring-4 hover:ring-mustard">
                  <span className="text-3xl" aria-hidden>🎁</span>
                  <span className="mt-2 font-display text-2xl uppercase leading-none">{d.name}</span>
                  <span className="mt-1 text-sm font-bold text-tomato">What&apos;s inside →</span>
                </button>
              </li>
            ))}
          </ul>
          {items.length === 0 && deals.length === 0 && <p className="py-10 text-center text-cream/50">Nothing here</p>}
        </main>
      )}
    </div>
  );
}
