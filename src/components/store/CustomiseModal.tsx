"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ToppingIcon } from "@/components/PizzaArt";
import { RealPizza } from "@/components/RealPizza";
import { g as grams, lineNutrition, proteinBoosts, toppingProtein } from "@/lib/nutrition";
import { optionThumbLater } from "@/lib/buildPaint";
import { thumbLater, type ThumbKind } from "@/lib/pizzaPaint";
import { money, priceLine } from "@/lib/pricing";
import type { CartLine, CatTopping, ToppingGroup } from "@/lib/types";
import { MacroLine, NutritionFacts, ProteinBoosts } from "./Nutrition";
import { useStore } from "./StoreProvider";
import { Icon, Stepper, VegMark } from "./ui";

const WORD = ["None", "Regular", "Extra", "Triple", "Quad", "Max"];
export const portionWord = (t: CatTopping, n: number) => (t.unitLabel === "scoop" ? (n === 0 ? "None" : `${n} scoop${n > 1 ? "s" : ""}`) : WORD[n] ?? `${n}×`);

/** Compact row with a stepper (used by the combo picker) */
export function ToppingRow({ t, sizeId, value, included, onChange }: { t: CatTopping; sizeId: string; value: number; included: number; onChange: (n: number) => void }) {
  const ts = t.sizes[sizeId];
  const extraNote = included > 0 && value <= included ? "Included" : ts ? `+${money(ts.price)} each` : "";
  return (
    <div className="flex items-center gap-2 py-3 min-[400px]:gap-3">
      <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl min-[400px]:h-11 min-[400px]:w-11 ${value > 0 ? "bg-cream-200" : "bg-char-50"}`}>
        <ToppingIcon visual={t.visual} className="h-7 w-7 min-[400px]:h-8 min-[400px]:w-8" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-bold leading-tight [overflow-wrap:anywhere] min-[400px]:text-[15px]">{t.name}</p>
        <p className={`text-xs font-bold ${extraNote === "Included" ? "text-basil" : "text-char-400"}`}>{extraNote.replace(" each", "")}{ts ? ` · ${ts.grams}g` : ""}</p>
      </div>
      <Stepper dark={value > 0} value={value} min={0} max={t.maxPortions} onChange={onChange} label={portionWord(t, value)} />
    </div>
  );
}

type Tab = "crust" | ToppingGroup | "finish";
const TAB_LABEL: Record<Tab, string> = { crust: "Crust", SAUCE: "Sauce", CHEESE: "Cheese", MEAT: "Meats", VEG: "Veggies", EXTRA: "Extras", finish: "Finish" };
const TAB_HINT: Record<Tab, string> = {
  crust: "Pick your base",
  SAUCE: "Our home-made sauce. Tap to add",
  CHEESE: "Tap a cheese to melt it on",
  MEAT: "100% halal, cooked in-house",
  VEG: "Fresh and crunchy. Tap to add",
  EXTRA: "Finishing touches",
  finish: "Check it over and add a note",
};
const GROUPS: ToppingGroup[] = ["SAUCE", "CHEESE", "MEAT", "VEG", "EXTRA"];
/** Long pizza names get a smaller title so they fit next to the size buttons */
const titleSize = (name: string) => (name.length <= 8 ? "text-[22px] min-[400px]:text-[24px]" : name.length <= 14 ? "text-[16px] min-[400px]:text-[18px]" : "text-[13px] min-[400px]:text-[15px]");

const thumbOf = (t: CatTopping): ThumbKind => (t.visual === "sauce" ? { kind: "sauce", name: t.name } : t.visual === "cheese" ? { kind: "cheese", name: t.name } : { kind: "piece", visual: t.visual, name: t.name });
export const buzz = () => {
  try {
    navigator.vibrate?.(8);
  } catch {}
};

function allergens(toppings: Record<string, number>, list: CatTopping[]) {
  const out = ["Wheat"];
  if (list.some((t) => t.visual === "cheese" && (toppings[t.id] ?? 0) > 0)) out.push("Milk");
  return out;
}

/** A juice / sub option picture (drawn by buildPaint) instead of a pizza part */
export type TileThumb = ThumbKind | { kind: "option"; visual: string; name: string };

/** Round picture tile, like a chip of the ingredient */
export function Tile({
  label,
  sub,
  subHot,
  thumb,
  count,
  selected,
  onTap,
  onMinus,
  ariaLabel,
  badge,
}: {
  label: string;
  sub: string;
  subHot?: boolean;
  thumb: TileThumb;
  count: number;
  /** text for the corner badge instead of the tick / "2×" */
  badge?: string;
  selected: boolean;
  onTap: () => void;
  onMinus?: () => void;
  ariaLabel: string;
}) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    if (thumb.kind === "option") optionThumbLater(thumb.visual, thumb.name, (u) => live && setSrc(u));
    else thumbLater(thumb, (u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [JSON.stringify(thumb)]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = count > 0;
  return (
    <div className="relative flex flex-col items-center">
      <button type="button" onClick={onTap} aria-pressed={on} aria-label={ariaLabel} className="group flex w-full flex-col items-center gap-1.5 rounded-2xl pb-1 pt-1.5 outline-none focus-visible:ring-2 focus-visible:ring-cream">
        <span
          className={`relative grid h-[58px] w-[58px] place-items-center rounded-full transition duration-200 min-[400px]:h-16 min-[400px]:w-16 [@media(max-height:700px)]:h-[52px] [@media(max-height:700px)]:w-[52px] ${
            on ? "bg-white/[.09] ring-2 ring-tomato" : "bg-white/[.06] ring-1 ring-white/10 group-active:scale-95"
          } ${selected ? "scale-105 shadow-[0_0_0_5px_rgba(238,66,36,.18)]" : ""}`}
        >
          {src ? <img src={src} alt="" className="h-[86%] w-[86%] select-none object-contain" draggable={false} /> : <span className="h-8 w-8 animate-pulse rounded-full bg-white/10" />}
          {on && (
            <span key={count} className="absolute -right-1 -top-1 grid h-[22px] min-w-[22px] animate-pop place-items-center rounded-full bg-tomato px-1 text-[11px] font-extrabold leading-none text-white shadow ring-2 ring-[#161412]">
              {badge ?? (count > 1 ? `${count}×` : <Icon name="check" className="h-3 w-3" />)}
            </span>
          )}
        </span>
        <span className="line-clamp-2 min-h-[2.1em] max-w-full px-0.5 text-center text-[12px] font-bold leading-[1.05] text-white/90 [overflow-wrap:anywhere]">{label}</span>
        <span className={`-mt-1 whitespace-nowrap text-[11px] font-bold leading-none ${subHot ? "text-tomato-300" : "text-white/45"}`}>{sub}</span>
      </button>
      {on && onMinus && (
        <button type="button" onClick={onMinus} aria-label={`Less ${label}`} className="absolute -left-0.5 top-0 grid h-8 w-8 place-items-center rounded-full">
          <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-char-500 text-white shadow ring-2 ring-[#161412]">
            <Icon name="minus" className="h-3 w-3" />
          </span>
        </button>
      )}
    </div>
  );
}

export function CustomiseModal() {
  const s = useStore();
  const c = s.customise;
  const cat = s.catalog;
  const editing = c?.editKey ? s.lines.find((l) => l.key === c.editKey) : undefined;
  const src = editing ?? c?.line;
  const product = cat.products.find((p) => p.id === (src?.productId ?? c?.productId) && p.kind === "PIZZA") ?? null;
  const sizes = useMemo(() => (product ? cat.sizes.filter((sz) => product.variants.some((v) => v.sizeId === sz.id)) : cat.sizes.filter((sz) => sz.inBuilder && sz.shape !== "RECT")), [product, cat.sizes]);
  const sauce = cat.toppings.find((t) => t.group === "SAUCE");
  const cheese = cat.toppings.find((t) => t.group === "CHEESE");

  const [sizeId, setSizeId] = useState<string>("");
  const [crustId, setCrustId] = useState<string>("");
  const [toppings, setToppings] = useState<Record<string, number>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [view, setView] = useState<"photo" | "live">("live");
  const [tab, setTab] = useState<Tab>("crust");
  const [focus, setFocus] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const defaults = () => (product ? { ...product.toppings } : { ...(sauce ? { [sauce.id]: 1 } : {}), ...(cheese ? { [cheese.id]: 1 } : {}) });

  useEffect(() => {
    if (!c) {
      setToppings({}); // the next pizza opened starts empty, so all its toppings drop in together
      return;
    }
    setSizeId(src?.sizeId ?? c.sizeId ?? sizes[sizes.length > 1 ? 1 : 0]?.id ?? sizes[0]?.id ?? "");
    setCrustId(src?.crustId ?? cat.crusts[0]?.id ?? "");
    setToppings(src?.toppings ?? defaults());
    setQty(src?.quantity ?? 1);
    setNote(src?.note ?? "");
    setView("live");
    setFocus(null);
  }, [c]); // eslint-disable-line react-hooks/exhaustive-deps

  const size = cat.sizes.find((x) => x.id === sizeId);
  const isRect = size?.shape === "RECT";
  const tabs: Tab[] = useMemo(() => {
    const t: Tab[] = [];
    if (!isRect && cat.crusts.length > 1) t.push("crust");
    for (const g of GROUPS) if (cat.toppings.some((x) => x.group === g)) t.push(g);
    t.push("finish");
    return t;
  }, [isRect, cat.crusts.length, cat.toppings]);

  // where to start: the base for a new pizza; the toppings for one of ours
  useEffect(() => {
    if (!c) return;
    const want: Tab = product ? (product.isVeg ? "VEG" : "MEAT") : "crust";
    setTab(tabs.includes(want) ? want : tabs[0]);
  }, [c]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!c) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && s.openCustomise(null);
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [c]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the chosen tab in view and start its list at the top
  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    gridRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  if (!c) return null;
  const preset = product?.toppings ?? {};
  const line: Omit<CartLine, "key"> = { kind: "PIZZA", productId: product?.id, sizeId, crustId: isRect ? cat.crusts[0]?.id : crustId, toppings: Object.fromEntries(Object.entries(toppings).filter(([, n]) => n > 0)), quantity: qty, note: note.trim() || undefined };
  const priced = priceLine(cat, { ...line, key: "x" });
  const close = () => s.openCustomise(null);
  const setT = (t: CatTopping, n: number) => {
    setToppings((x) => ({ ...x, [t.id]: Math.max(0, Math.min(t.maxPortions, n)) }));
    setView("live");
  };
  const tapTopping = (t: CatTopping) => {
    const n = toppings[t.id] ?? 0;
    buzz();
    if (n === 0) {
      setT(t, Math.max(1, preset[t.id] ?? 0));
      setFocus(t.id);
    } else if (focus !== t.id) setFocus(t.id);
    else if (n < t.maxPortions) setT(t, n + 1);
  };
  const reset = () => {
    setToppings(defaults());
    setCrustId(cat.crusts[0]?.id ?? "");
    setNote("");
    setQty(1);
    setFocus(null);
    buzz();
  };
  const confirm = () =>
    s.requireMode(() => {
      if (editing) s.replace(editing.key, line);
      else s.add(line);
      s.openCustomise(null);
    });
  const focused = focus ? cat.toppings.find((t) => t.id === focus) : undefined;
  const groupCount = (g: ToppingGroup) => cat.toppings.filter((t) => t.group === g && (toppings[t.id] ?? 0) > 0).length;
  const veg = product ? product.isVeg && !cat.toppings.some((t) => !t.isVeg && (toppings[t.id] ?? 0) > (preset[t.id] ?? 0)) : !cat.toppings.some((t) => !t.isVeg && (toppings[t.id] ?? 0) > 0);
  const nextTab = tabs[tabs.indexOf(tab) + 1];
  const goTab = (t: Tab) => {
    setTab(t);
    setFocus(null);
  };
  const toppingSub = (t: CatTopping) => {
    const n = toppings[t.id] ?? 0;
    const inc = preset[t.id] ?? 0;
    if (n > 0) return { text: portionWord(t, n), hot: true };
    if (inc > 0) return { text: "Removed", hot: false };
    const ts = t.sizes[sizeId];
    return { text: ts ? `+${money(ts.price)}` : "", hot: false };
  };
  const total = priced.valid ? priced.unitPrice * qty : 0;
  const summary = cat.toppings.filter((t) => (toppings[t.id] ?? 0) > 0);
  const nut = size ? lineNutrition(cat, line) : null;
  const boost = size ? proteinBoosts(cat, size.id, toppings, 1)[0] : undefined;
  const hint = tab === "MEAT" && boost ? `Most protein: ${boost.t.name}, +${grams(boost.protein)} g a portion` : TAB_HINT[tab];
  const addPortion = (tid: string) => {
    const t = cat.toppings.find((x) => x.id === tid);
    if (!t) return;
    setT(t, (toppings[t.id] ?? 0) + 1);
    setFocus(t.id);
    buzz();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-stretch justify-center bg-char-900/70 backdrop-blur-[3px] md:items-center md:p-6" onClick={close} role="dialog" aria-modal="true" aria-label={product ? `Customise ${product.name}` : "Build your pizza"}>
      <div
        className="relative flex h-[100dvh] w-full animate-[sheetUp_.25s_ease-out] flex-col overflow-hidden bg-[#161412] text-white md:h-[min(880px,94dvh)] md:max-w-[480px] md:rounded-[28px] md:shadow-2xl lg:max-w-[1080px] lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── stage: title, size and the pizza ── */}
        <section className="relative flex min-h-0 flex-1 flex-col lg:w-[56%] lg:flex-none">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_58%,rgba(238,66,36,.20),transparent_58%)]" />
          <header className="relative z-10 flex items-center gap-2 px-3 pb-1 pt-[max(10px,env(safe-area-inset-top))] min-[400px]:px-4">
            <button type="button" onClick={close} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[.08] hover:bg-white/15">
              <Icon name="left" />
            </button>
            <div className="min-w-0 flex-1 leading-none">
              <p className="text-[11px] font-bold uppercase tracking-[.14em] text-white/55">{product ? "Customise" : "Build your"}</p>
              <h2 className={`mt-1 line-clamp-2 font-display uppercase leading-[1.02] text-tomato [overflow-wrap:anywhere] ${titleSize(product ? product.name : "Pizza")}`}>{product ? product.name : "Pizza"}</h2>
            </div>
            {sizes.length > 1 ? (
              <div role="radiogroup" aria-label="Size" className="flex shrink-0 rounded-full bg-white/[.08] p-1">
                {sizes.map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    role="radio"
                    aria-checked={sz.id === sizeId}
                    aria-label={sz.name}
                    onClick={() => {
                      setSizeId(sz.id);
                      buzz();
                    }}
                    className={`h-8 min-w-[2.4rem] rounded-full px-2 text-[13px] font-extrabold transition ${sz.id === sizeId ? "bg-cream text-char shadow" : "text-white/70 hover:text-white"}`}
                  >
                    {sz.short}
                  </button>
                ))}
              </div>
            ) : (
              size && <span className="shrink-0 rounded-full bg-white/[.08] px-3 py-2 text-[13px] font-extrabold">{size.short}</span>
            )}
            <button type="button" onClick={reset} aria-label="Start over" title="Start over" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[.08] hover:bg-white/15">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />
              </svg>
            </button>
          </header>

          <div className="relative min-h-[150px] flex-1">
            <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square h-[94%] max-w-[94%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,.07),rgba(255,255,255,.02)_62%,transparent_71%)]" />
            {view === "photo" && product?.image ? (
              <img src={product.image} alt={product.name} className="absolute inset-3 m-auto aspect-square max-h-[calc(100%-24px)] max-w-[calc(100%-24px)] rounded-full object-cover shadow-2xl" />
            ) : (
              <RealPizza catalog={cat} sizeId={sizeId} crustId={isRect ? undefined : crustId} toppings={toppings} className="absolute inset-1" />
            )}
            {product?.image && (
              <div className="absolute bottom-2 left-3 z-10 flex rounded-full bg-black/45 p-1 text-[12px] font-bold backdrop-blur">
                {(["live", "photo"] as const).map((v) => (
                  <button key={v} type="button" onClick={() => setView(v)} className={`rounded-full px-3 py-1.5 ${view === v ? "bg-cream text-char" : "text-white/75"}`}>
                    {v === "photo" ? "Photo" : "Live"}
                  </button>
                ))}
              </div>
            )}
            {nut && view === "live" && (
              <button type="button" onClick={() => goTab("finish")} aria-label="See nutrition" className="absolute left-3 top-1 z-10 rounded-full bg-black/45 px-3 py-1.5 backdrop-blur">
                <MacroLine n={nut.perServing} per={nut.servings > 1 ? "/ person" : undefined} dark className="!text-[11px]" />
              </button>
            )}
            {size && (
              <span className="absolute bottom-2 right-3 z-10 rounded-full bg-black/45 px-3 py-1.5 text-[12px] font-bold text-white/80 backdrop-blur">
                {size.shape === "RECT" ? "Square deep-pan" : `${size.name} · serves ${size.persons}`}
              </span>
            )}
          </div>
        </section>

        {/* ── controls ── */}
        <section className="relative flex shrink-0 flex-col border-white/10 bg-[#1C1916] lg:min-h-0 lg:min-w-0 lg:flex-1 lg:border-l">
          {/* amount for the topping you just tapped, or a hint */}
          <div className="flex h-12 items-center gap-2 px-3 min-[400px]:px-4 [@media(max-height:700px)]:h-11">
            {focused ? (
              <>
                <span className="flex max-w-[28%] shrink-0 flex-col leading-tight">
                  <span className="truncate text-[13px] font-extrabold text-white/90">{focused.name}</span>
                  {toppingProtein(focused, sizeId) >= 1 && <span className="truncate text-[10.5px] font-bold text-[#a9e0a4]">+{grams(toppingProtein(focused, sizeId))} g protein</span>}
                </span>
                <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto" role="radiogroup" aria-label={`How much ${focused.name}`}>
                  {Array.from({ length: focused.maxPortions + 1 }, (_, n) => n).map((n) => {
                    const cur = toppings[focused.id] ?? 0;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={cur === n}
                        onClick={() => {
                          setT(focused, n);
                          buzz();
                          if (n === 0) setFocus(null);
                        }}
                        className={`h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-[12px] font-extrabold transition ${cur === n ? "bg-tomato text-white" : "bg-white/[.07] text-white/75 ring-1 ring-white/10"}`}
                      >
                        {n === 0 ? "None" : portionWord(focused, n)}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : priced.valid ? (
              <>
                <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-white/60">{hint}</p>
                {nextTab && (
                  <button type="button" onClick={() => goTab(nextTab)} className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-white/[.07] pl-3 pr-2 text-[12px] font-extrabold text-white/85 ring-1 ring-white/10">
                    Next: {TAB_LABEL[nextTab]}
                    <Icon name="right" className="h-4 w-4" />
                  </button>
                )}
              </>
            ) : (
              <p className="text-[13px] font-bold text-tomato-300">{priced.error}</p>
            )}
          </div>

          {/* steps */}
          <div ref={tabsRef} role="tablist" aria-label="Pizza parts" className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-2 min-[400px]:px-4">
            {tabs.map((t) => {
              const n = t === "crust" || t === "finish" ? 0 : groupCount(t);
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
                  {TAB_LABEL[t]}
                  {n > 0 && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-tomato px-1 text-[10px] leading-none text-white">{n}</span>}
                </button>
              );
            })}
          </div>

          {/* options */}
          <div ref={gridRef} className="h-[clamp(132px,26dvh,250px)] overflow-y-auto overscroll-contain px-2 pb-2 pt-1 min-[400px]:px-3 lg:h-auto lg:min-h-0 lg:flex-1">
            {tab === "crust" ? (
              <div className="grid grid-cols-4 gap-x-1 gap-y-2 lg:grid-cols-5">
                {cat.crusts.map((cr) => (
                  <Tile
                    key={cr.id}
                    label={cr.name}
                    sub={cr.extraPrice ? `+${money(cr.extraPrice)}` : "Free"}
                    subHot={cr.id === crustId}
                    thumb={{ kind: "crust", thin: /thin/i.test(cr.name) }}
                    count={cr.id === crustId ? 1 : 0}
                    selected={cr.id === crustId}
                    ariaLabel={`${cr.name}${cr.description ? `, ${cr.description}` : ""}`}
                    onTap={() => {
                      setCrustId(cr.id);
                      setView("live");
                      buzz();
                    }}
                  />
                ))}
              </div>
            ) : tab === "finish" ? (
              <div className="space-y-3 px-1 pb-2 lg:px-2">
                <div>
                  <label htmlFor="pz-note" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-white/50">
                    Note for the kitchen
                  </label>
                  <input
                    id="pz-note"
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Well done, cut in 8, extra crispy…"
                    className="w-full rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-base text-white outline-none placeholder:text-white/35 focus:border-cream/60"
                  />
                </div>
                <div className="rounded-2xl bg-white/[.05] p-3 ring-1 ring-white/10">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-extrabold">
                      {size?.name ?? "Pick a size"}
                      {!isRect && <span className="font-semibold text-white/55"> · {cat.crusts.find((x) => x.id === crustId)?.name}</span>}
                    </p>
                    <VegMark veg={veg} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {summary.length ? (
                      summary.map((t) => (
                        <span key={t.id} className="rounded-full bg-white/[.08] px-2.5 py-1 text-[12px] font-bold text-white/85">
                          {t.name}
                          {(toppings[t.id] ?? 0) > 1 && <span className="text-tomato-300"> · {portionWord(t, toppings[t.id])}</span>}
                        </span>
                      ))
                    ) : (
                      <span className="text-[12px] text-white/55">Plain base. Add some toppings!</span>
                    )}
                  </div>
                  {product && priced.summary && <p className="mt-2 text-[12px] text-white/60">Your changes: {priced.summary}</p>}
                  {s.config.charity.enabled && (size?.charity ?? 0) > 0 && (
                    <p className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-mustard">
                      <Icon name="heart" fill className="h-3.5 w-3.5" /> {money((size?.charity ?? 0) * qty)} of this goes to charity
                    </p>
                  )}
                </div>
                {size && <ProteinBoosts dark sizeId={size.id} toppings={toppings} onAdd={addPortion} />}
                {nut && (
                  <div className="rounded-2xl bg-white/[.05] p-3 ring-1 ring-white/10">
                    <NutritionFacts info={nut} dark compact veg={veg} wholeLabel={size ? `Whole ${size.name} pizza` : undefined} />
                  </div>
                )}
                <p className="text-[12px] leading-snug text-white/50">
                  Allergens: {allergens(toppings, cat.toppings).join(", ")}. Made in a kitchen that handles wheat, milk, soy and egg.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-x-1 gap-y-2 lg:grid-cols-5">
                {cat.toppings
                  .filter((t) => t.group === tab)
                  .map((t) => {
                    const sub = toppingSub(t);
                    const n = toppings[t.id] ?? 0;
                    return (
                      <Tile
                        key={t.id}
                        label={t.name}
                        sub={sub.text}
                        subHot={sub.hot}
                        thumb={thumbOf(t)}
                        count={n}
                        selected={focus === t.id}
                        ariaLabel={`${t.name}, ${n ? portionWord(t, n) : "not added"}${t.sizes[sizeId] ? `, ${money(t.sizes[sizeId].price)} a portion` : ""}`}
                        onTap={() => tapTopping(t)}
                        onMinus={() => {
                          setT(t, n - 1);
                          setFocus(n - 1 > 0 ? t.id : null);
                          buzz();
                        }}
                      />
                    );
                  })}
              </div>
            )}
          </div>

          {/* add */}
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
