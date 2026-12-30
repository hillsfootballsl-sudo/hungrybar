"use client";
// Live builder for fresh juice, mini subs and sandwiches: the same reel-style screen as the pizza
// builder. Prices, stock and kitchen steps all come from lib/build.ts, so what the customer sees
// here is exactly what the till charges and what the kitchen is told to make.
import { useEffect, useMemo, useRef, useState } from "react";
import { RealBuild } from "@/components/RealBuild";
import { ADD_WORD, BUILDER_NAME, builderAllergens, builderVeg, cleanBuild, describeBuild, glassShare, groupsOf, optionsOf, sameBuild, starterBuild, tapOption, type BuildGroup } from "@/lib/build";
import { lineNutrition } from "@/lib/nutrition";
import { money, priceLine } from "@/lib/pricing";
import type { CartLine, CatBuildOption, CatProduct } from "@/lib/types";
import { Tile, buzz } from "./CustomiseModal";
import { MacroLine, NutritionFacts } from "./Nutrition";
import { useStore } from "./StoreProvider";
import { Icon, VegMark } from "./ui";

export function BuildModal() {
  const s = useStore();
  const st = s.build;
  const cat = s.catalog;
  const editing = st?.editKey ? s.lines.find((l) => l.key === st.editKey) : undefined;
  const src = editing ?? st?.line;
  const product = cat.products.find((p) => p.id === (src?.productId ?? st?.productId) && p.build) ?? null;
  const type = product?.build?.type;
  const opts = useMemo(() => (type ? optionsOf(cat, type) : []), [cat, type]);
  const groups = useMemo(() => (type ? groupsOf(type).filter((g) => opts.some((o) => o.group === g.key)) : []), [type, opts]);
  type Tab = string; // a group key, or "finish"
  const tabs: Tab[] = useMemo(() => [...groups.map((g) => g.key), "finish"], [groups]);

  const [build, setBuild] = useState<Record<string, number>>({});
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [tab, setTab] = useState<Tab>("");
  const [focus, setFocus] = useState<string | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [view, setView] = useState<"photo" | "live">("live");
  /** build-your-own juice opens with a fruit in the glass; the first fruit you tap takes its place */
  const [starter, setStarter] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!st || !product) return;
    setBuild(src?.build ?? starterBuild(cat, product));
    setStarter(!src?.build && !!product.build!.own);
    setVariantId(src?.variantId ?? product.variants[0]?.id ?? "");
    setQty(src?.quantity ?? 1);
    setNote(src?.note ?? "");
    setFocus(null);
    setWarn(null);
    setView("live");
    // where to start: the fruit for a juice, the filling for one of our subs, the bread for your own
    const want = product.build!.type === "JUICE" ? "FRUIT" : product.build!.own ? tabs[0] : "MEAT";
    setTab(tabs.includes(want) ? want : tabs[0]);
  }, [st]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!st) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && s.openBuild(null);
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [st]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    gridRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  useEffect(() => {
    if (!warn) return;
    const t = setTimeout(() => setWarn(null), 2600);
    return () => clearTimeout(t);
  }, [warn]);

  if (!st || !product || !type) return null;
  const b = product.build!;
  const defaults = b.defaults;
  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
  const line: Omit<CartLine, "key"> = { kind: "ITEM", productId: product.id, variantId: variant?.id, quantity: qty, note: note.trim() || undefined, build: sameBuild(build, defaults) && !b.own ? undefined : cleanBuild(build) };
  const priced = priceLine(cat, { ...line, key: "x" });
  const total = priced.valid ? priced.unitPrice * qty : 0;
  const nut = lineNutrition(cat, line);
  const veg = builderVeg(product, opts, build);
  const close = () => s.openBuild(null);
  const groupOfTab = groups.find((g) => g.key === tab);
  const focused = focus ? opts.find((o) => o.id === focus) : undefined;
  const focusedGroup = focused ? groups.find((g) => g.key === focused.group) : undefined;
  const nextTab = tabs[tabs.indexOf(tab) + 1];
  const goTab = (t: Tab) => {
    setTab(t);
    setFocus(null);
  };
  const setN = (o: CatBuildOption, n: number) => {
    if (o.group === "FRUIT") setStarter(false);
    setBuild((x) => ({ ...x, [o.id]: Math.max(0, Math.min(o.maxPortions, n)) }));
    setView("live");
  };
  const tap = (g: BuildGroup, o: CatBuildOption) => {
    buzz();
    if (g.mode === "SHARE") setStarter(false);
    if (g.mode === "SHARE" && starter && !(build[o.id] ?? 0)) {
      const next = { ...build };
      for (const x of opts) if (x.group === g.key) delete next[x.id];
      setBuild({ ...next, [o.id]: 1 });
      setView("live");
      setFocus(o.id);
      return;
    }
    const r = tapOption(g, opts, build, o, focus === o.id, defaults);
    if (r.error) return setWarn(r.error);
    setBuild(r.build);
    setView("live");
    setFocus(g.mode === "ONE" ? null : o.id);
  };
  const reset = () => {
    setBuild(starterBuild(cat, product));
    setStarter(!!b.own);
    setNote("");
    setQty(1);
    setFocus(null);
    buzz();
  };
  const confirm = () =>
    s.requireMode(() => {
      if (editing) s.replace(editing.key, line);
      else s.add(line);
      s.openBuild(null);
    });

  const fruitParts = (g: string) => opts.filter((o) => o.group === g).reduce((n, o) => n + (build[o.id] ?? 0), 0);
  const groupCount = (g: string) => opts.filter((o) => o.group === g && (build[o.id] ?? 0) > 0).length;
  /** Shared fruit price relative to what the item comes with */
  const fruitBase = (() => {
    const d = opts.filter((o) => o.group === "FRUIT" && (defaults[o.id] ?? 0) > 0);
    const parts = d.reduce((n, o) => n + defaults[o.id], 0);
    return parts ? d.reduce((s2, o) => s2 + (o.price * defaults[o.id]) / parts, 0) : Math.min(...opts.filter((o) => o.group === "FRUIT").map((o) => o.price), 0);
  })();
  const subOf = (g: BuildGroup, o: CatBuildOption): { text: string; hot: boolean } => {
    const n = build[o.id] ?? 0;
    if (g.mode === "ONE") return { text: n ? "Chosen" : o.price ? `+${money(o.price)}` : "", hot: n > 0 };
    if (g.mode === "SHARE") {
      if (n) {
        const parts = fruitParts(g.key);
        return { text: parts > 1 ? `${glassShare(n, parts)} glass` : "Full glass", hot: true };
      }
      const d = Math.round((o.price - fruitBase) / 10) * 10;
      return { text: defaults[o.id] ? "Included" : d > 0 ? `+${money(d)}` : d < 0 ? `−${money(-d)}` : "Same price", hot: false };
    }
    if (n) return { text: ADD_WORD[n] ?? `${n}×`, hot: true };
    if (defaults[o.id]) return { text: "Removed", hot: false };
    return { text: o.price ? `+${money(o.price)}` : "Free", hot: false };
  };
  const hint = warn ?? (groupOfTab?.key === "FRUIT" && fruitParts("FRUIT") > 1 ? "Tap a fruit again for more of it in the mix" : groupOfTab?.hint ?? "Check it over and add a note");
  const titleName = b.own ? BUILDER_NAME[type] : product.name;
  const picks = describeBuild(cat, { ...product, build: { ...b, own: true } }, build);
  const allergens = builderAllergens(product, opts, build);

  return (
    <div className="fixed inset-0 z-[80] flex items-stretch justify-center bg-char-900/70 backdrop-blur-[3px] md:items-center md:p-6" onClick={close} role="dialog" aria-modal="true" aria-label={b.own ? `Build your ${BUILDER_NAME[type].toLowerCase()}` : `Customise ${product.name}`}>
      <div
        className="relative flex h-[100dvh] w-full animate-[sheetUp_.25s_ease-out] flex-col overflow-hidden bg-[#161412] text-white md:h-[min(880px,94dvh)] md:max-w-[480px] md:rounded-[28px] md:shadow-2xl lg:max-w-[1080px] lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── stage ── */}
        <section className="relative flex min-h-0 flex-1 flex-col lg:w-[56%] lg:flex-none">
          <div className={`pointer-events-none absolute inset-0 ${type === "JUICE" ? "bg-[radial-gradient(circle_at_50%_58%,rgba(246,180,40,.18),transparent_58%)]" : "bg-[radial-gradient(circle_at_50%_58%,rgba(238,66,36,.20),transparent_58%)]"}`} />
          <header className="relative z-10 flex items-center gap-2 px-3 pb-1 pt-[max(10px,env(safe-area-inset-top))] min-[400px]:px-4">
            <button type="button" onClick={close} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[.08] hover:bg-white/15">
              <Icon name="left" />
            </button>
            <div className="min-w-0 flex-1 leading-none">
              <p className="text-[11px] font-bold uppercase tracking-[.14em] text-white/55">{b.own ? "Build your" : "Customise"}</p>
              <h2 className={`mt-1 line-clamp-2 font-display uppercase leading-[1.02] text-tomato [overflow-wrap:anywhere] ${titleName.length <= 9 ? "text-[22px] min-[400px]:text-[24px]" : titleName.length <= 16 ? "text-[17px] min-[400px]:text-[19px]" : "text-[14px] min-[400px]:text-[16px]"}`}>{titleName}</h2>
            </div>
            {product.variants.length > 1 ? (
              <div role="radiogroup" aria-label="Size" className="flex shrink-0 rounded-full bg-white/[.08] p-1">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={v.id === variant?.id}
                    onClick={() => {
                      setVariantId(v.id);
                      buzz();
                    }}
                    aria-label={v.name}
                    className={`flex h-9 flex-col items-center justify-center rounded-full px-2.5 text-[12px] font-extrabold leading-none transition ${v.id === variant?.id ? "bg-cream text-char shadow" : "text-white/70 hover:text-white"}`}
                  >
                    {/* "Large 450 ml": the size word, with the cup size small underneath, so the item's name keeps its room */}
                    {(() => {
                      const m = v.name.match(/^(.+?)\s+(\d+\s?ml)$/i);
                      return m ? (
                        <>
                          <span>{m[1]}</span>
                          <span className="mt-0.5 text-[9px] font-bold opacity-70">{m[2]}</span>
                        </>
                      ) : (
                        v.name
                      );
                    })()}
                  </button>
                ))}
              </div>
            ) : (
              variant && <span className="shrink-0 rounded-full bg-white/[.08] px-3 py-2 text-[12px] font-extrabold">{variant.name}</span>
            )}
            <button type="button" onClick={reset} aria-label="Start over" title="Start over" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[.08] hover:bg-white/15">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />
              </svg>
            </button>
          </header>

          <div className="relative min-h-[150px] flex-1">
            <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square h-[94%] max-w-[94%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,.07),rgba(255,255,255,.02)_62%,transparent_71%)]" />
            {view === "photo" && product.image ? (
              <img src={product.image} alt={product.name} className="absolute inset-3 m-auto max-h-[calc(100%-24px)] max-w-[calc(100%-24px)] rounded-3xl object-cover shadow-2xl" />
            ) : (
              <RealBuild catalog={cat} product={product} build={build} className="absolute inset-1" />
            )}
            {product.image && (
              <div className="absolute bottom-2 left-3 z-10 flex rounded-full bg-black/45 p-1 text-[12px] font-bold backdrop-blur">
                {(["live", "photo"] as const).map((v) => (
                  <button key={v} type="button" onClick={() => setView(v)} className={`rounded-full px-3 py-1.5 ${view === v ? "bg-cream text-char" : "text-white/75"}`}>
                    {v === "photo" ? "Photo" : "Live"}
                  </button>
                ))}
              </div>
            )}
            {nut && nut.total.kcal > 0 && view === "live" && (
              <button type="button" onClick={() => goTab("finish")} aria-label="See nutrition" className="absolute left-3 top-1 z-10 rounded-full bg-black/45 px-3 py-1.5 backdrop-blur">
                <MacroLine n={nut.perServing} dark className="!text-[11px]" />
              </button>
            )}
            <span className="absolute bottom-2 right-3 z-10 rounded-full bg-black/45 px-3 py-1.5 text-[12px] font-bold text-white/80 backdrop-blur">
              {type === "JUICE" ? "Fresh, blended to order" : type === "SUB" ? `${variant?.name ?? ""} mini sub`.trim() : "Made to order"}
            </span>
          </div>
        </section>

        {/* ── controls ── */}
        <section className="relative flex shrink-0 flex-col border-white/10 bg-[#1C1916] lg:min-h-0 lg:min-w-0 lg:flex-1 lg:border-l">
          <div className="flex h-12 items-center gap-2 px-3 min-[400px]:px-4 [@media(max-height:700px)]:h-11">
            {focused && focusedGroup && focusedGroup.mode !== "ONE" && !warn ? (
              <>
                <span className="flex max-w-[30%] shrink-0 flex-col leading-tight">
                  <span className="truncate text-[13px] font-extrabold text-white/90">{focused.name}</span>
                  {focusedGroup.mode === "SHARE" && fruitParts(focused.group) > 1 && (build[focused.id] ?? 0) > 0 && (
                    <span className="truncate text-[10.5px] font-bold text-mustard">{glassShare(build[focused.id], fruitParts(focused.group))} of the glass</span>
                  )}
                </span>
                <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto" role="radiogroup" aria-label={`How much ${focused.name}`}>
                  {Array.from({ length: focused.maxPortions + 1 }, (_, n) => n).map((n) => {
                    const cur = build[focused.id] ?? 0;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={cur === n}
                        onClick={() => {
                          setN(focused, n);
                          buzz();
                          if (n === 0) setFocus(null);
                        }}
                        className={`h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-[12px] font-extrabold transition ${cur === n ? "bg-tomato text-white" : "bg-white/[.07] text-white/75 ring-1 ring-white/10"}`}
                      >
                        {n === 0 ? "None" : focusedGroup.mode === "SHARE" ? `${n} part${n > 1 ? "s" : ""}` : ADD_WORD[n] ?? `${n}×`}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : priced.valid || warn ? (
              <>
                <p className={`min-w-0 flex-1 truncate text-[13px] font-semibold ${warn ? "font-bold text-mustard" : "text-white/60"}`}>{hint}</p>
                {nextTab && !warn && (
                  <button type="button" onClick={() => goTab(nextTab)} className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-white/[.07] pl-3 pr-2 text-[12px] font-extrabold text-white/85 ring-1 ring-white/10">
                    Next: {groups.find((g) => g.key === nextTab)?.label ?? "Finish"}
                    <Icon name="right" className="h-4 w-4" />
                  </button>
                )}
              </>
            ) : (
              <p className="text-[13px] font-bold text-tomato-300">{priced.error}</p>
            )}
          </div>

          <div ref={tabsRef} role="tablist" aria-label="Steps" className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-2 min-[400px]:px-4">
            {tabs.map((t) => {
              const g = groups.find((x) => x.key === t);
              const n = g && g.mode !== "ONE" ? groupCount(t) : 0;
              return (
                <button
                  key={t}
                  data-tab={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => goTab(t)}
                  className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-extrabold transition ${tab === t ? "bg-cream text-char" : "bg-white/[.07] text-white/80 ring-1 ring-white/10"}`}
                >
                  {g?.label ?? "Finish"}
                  {n > 0 && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-tomato px-1 text-[10px] leading-none text-white">{n}</span>}
                </button>
              );
            })}
          </div>

          <div ref={gridRef} className="h-[clamp(132px,26dvh,250px)] overflow-y-auto overscroll-contain px-2 pb-2 pt-1 min-[400px]:px-3 lg:h-auto lg:min-h-0 lg:flex-1">
            {groupOfTab ? (
              <div className="grid grid-cols-4 gap-x-1 gap-y-2 lg:grid-cols-5">
                {opts
                  .filter((o) => o.group === groupOfTab.key)
                  .map((o) => {
                    const n = build[o.id] ?? 0;
                    const sub = subOf(groupOfTab, o);
                    const parts = groupOfTab.mode === "SHARE" ? fruitParts(o.group) : 0;
                    return (
                      <Tile
                        key={o.id}
                        label={o.name}
                        sub={sub.text}
                        subHot={sub.hot}
                        thumb={{ kind: "option", visual: o.visual, name: o.name }}
                        count={n}
                        badge={groupOfTab.mode === "SHARE" && parts > 1 && n ? glassShare(n, parts) : undefined}
                        selected={focus === o.id || (groupOfTab.mode === "ONE" && n > 0)}
                        ariaLabel={`${o.name}, ${n ? sub.text : "not added"}`}
                        onTap={() => tap(groupOfTab, o)}
                        onMinus={
                          groupOfTab.mode === "ONE"
                            ? undefined
                            : () => {
                                setN(o, n - 1);
                                setFocus(n - 1 > 0 ? o.id : null);
                                buzz();
                              }
                        }
                      />
                    );
                  })}
              </div>
            ) : (
              <div className="space-y-3 px-1 pb-2 lg:px-2">
                <div>
                  <label htmlFor="bd-note" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-white/50">
                    Note for the kitchen
                  </label>
                  <input
                    id="bd-note"
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={type === "JUICE" ? "No straw, extra cold…" : "Cut in half, extra toasted…"}
                    className="w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-base text-white outline-none placeholder:text-white/35 focus:border-cream/60"
                  />
                </div>
                <div className="rounded-2xl bg-white/[.05] p-3 ring-1 ring-white/10">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-extrabold">
                      {product.name}
                      {variant && <span className="font-semibold text-white/55"> · {variant.name}</span>}
                    </p>
                    <VegMark veg={veg} />
                  </div>
                  <p className="mt-2 text-[13px] leading-snug text-white/85">{picks || "Nothing picked yet"}</p>
                  {!b.own && priced.summary && <p className="mt-2 text-[12px] text-white/60">Your changes: {priced.summary}</p>}
                </div>
                {nut && nut.total.kcal > 0 && (
                  <div className="rounded-2xl bg-white/[.05] p-3 ring-1 ring-white/10">
                    <NutritionFacts info={nut} dark compact veg={veg} />
                  </div>
                )}
                <p className="text-[12px] leading-snug text-white/50">
                  {allergens.length ? `Allergens: ${allergens.join(", ")}. ` : "Fresh fruit, blended to order. "}Made in a kitchen that handles wheat, milk, soy and egg.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 border-t border-white/10 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 min-[400px]:gap-3 min-[400px]:px-4">
            <div className="flex h-12 shrink-0 items-center rounded-full bg-white/[.08] [@media(max-height:700px)]:h-11">
              <button type="button" className="grid h-12 w-9 place-items-center disabled:opacity-30" disabled={qty <= 1} onClick={() => setQty(qty - 1)} aria-label="One less">
                <Icon name="minus" className="h-4 w-4" />
              </button>
              <span className="w-5 text-center text-[15px] font-extrabold" aria-label={`Quantity ${qty}`}>{qty}</span>
              <button type="button" className="grid h-12 w-9 place-items-center disabled:opacity-30" disabled={qty >= 20} onClick={() => setQty(qty + 1)} aria-label="One more">
                <Icon name="plus" className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              disabled={!priced.valid}
              onClick={confirm}
              className="flex h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-full bg-tomato pl-5 pr-4 font-extrabold text-white shadow-[0_8px_24px_-6px_rgba(238,66,36,.7)] transition active:scale-[.98] disabled:bg-white/15 disabled:shadow-none [@media(max-height:700px)]:h-11"
            >
              <span className="truncate text-[15px]">{editing ? "Update order" : "Add to order"}</span>
              <span key={total} className="animate-pop whitespace-nowrap text-[15px]">{priced.valid ? money(total) : ""}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
