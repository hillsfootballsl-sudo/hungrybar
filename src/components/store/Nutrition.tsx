"use client";
// Nutrition facts for customers: a compact line for menu cards, the full panel, protein suggestions,
// and a pop-up for any menu item. Numbers come from lib/nutrition.ts (recipe grams × standard food values).
import { useState } from "react";
import { DAILY, energySplit, g, isFibreSource, isHighProtein, kcal, lineNutrition, productNutrition, proteinBoosts, type ItemNutrition, type Nut } from "@/lib/nutrition";
import { money } from "@/lib/pricing";
import type { CatProduct } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { Icon, Sheet, VegMark } from "./ui";

export function NutIcon({ name, className = "h-4 w-4" }: { name: "flame" | "protein" | "leaf"; className?: string }) {
  const d = {
    flame: "M12 21c-3.9 0-7-2.7-7-6.6 0-3 1.9-5 3.4-6.5.2 1.9 1.3 3.1 2.4 3.4C10.6 8 11.9 5.1 14.4 3c.4 3.5 4.6 5.6 4.6 11.2C19 18.2 15.9 21 12 21z",
    protein: "M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11",
    leaf: "M5 19C5 10.5 10.5 5 20 4c0 9.5-5.5 15-15 15zm0 0 7.5-7.5",
  }[name];
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** "540 kcal · 28 g protein" */
export function MacroLine({ n, per, dark, className = "" }: { n: Nut; per?: string; dark?: boolean; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-bold ${dark ? "text-white/75" : "text-char-500"} ${className}`}>
      <span className="inline-flex items-center gap-1"><NutIcon name="flame" className={`h-3.5 w-3.5 ${dark ? "text-mustard" : "text-tomato"}`} />{kcal(n.kcal)} kcal</span>
      <span className="inline-flex items-center gap-1"><NutIcon name="protein" className={`h-3.5 w-3.5 ${dark ? "text-[#8fd18a]" : "text-basil"}`} />{g(n.protein)} g protein</span>
      {per && <span className={dark ? "font-semibold text-white/45" : "font-semibold text-char-400"}>{per}</span>}
    </span>
  );
}

export function HighProteinBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-basil px-2.5 py-1 text-xs font-extrabold uppercase text-white shadow-sm ${className}`}>
      <NutIcon name="protein" className="h-3.5 w-3.5" /> High protein
    </span>
  );
}

const MACROS = [
  ["protein", "Protein", "bg-basil", "bg-[#8fd18a]"],
  ["carbs", "Carbs", "bg-mustard", "bg-mustard"],
  ["fat", "Fat", "bg-tomato", "bg-tomato-400"],
] as const;

/** The full facts: energy, protein/carbs/fat with their share of energy, fibre, sugar, sodium and the good bits */
export function NutritionFacts({ info, dark, veg, perLabel, wholeLabel, compact }: { info: ItemNutrition; dark?: boolean; veg?: boolean; perLabel?: string; wholeLabel?: string; compact?: boolean }) {
  const shared = info.servings > 1;
  const [whole, setWhole] = useState(false);
  const n = whole ? info.total : info.perServing;
  const split = energySplit(n);
  const sub = dark ? "text-white/55" : "text-char-400";
  const box = dark ? "bg-white/[.05] ring-1 ring-white/10" : "bg-char-50";
  const highlights = [
    isHighProtein(info.perServing) && { k: "hp", text: "High protein", icon: "protein" as const },
    isFibreSource(info.perServing) && { k: "fib", text: "Source of fibre", icon: "leaf" as const },
  ].filter(Boolean) as { k: string; text: string; icon: "protein" | "leaf" }[];
  return (
    <div className={dark ? "text-white" : "text-char"}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className={`text-[11px] font-bold uppercase tracking-wider ${sub}`}>{whole ? wholeLabel ?? "Whole" : shared ? perLabel ?? `Per person (1 of ${info.servings})` : perLabel ?? "Per serving"}</p>
          <p className="mt-0.5 flex items-baseline gap-1.5">
            <span className={`font-extrabold leading-none ${compact ? "text-[28px]" : "text-[34px]"}`}>{kcal(n.kcal).toLocaleString()}</span>
            <span className={`text-sm font-bold ${sub}`}>kcal</span>
          </p>
        </div>
        {shared && (
          <div role="radiogroup" aria-label="Show nutrition for" className={`flex shrink-0 rounded-full p-1 text-[12px] font-extrabold ${dark ? "bg-white/[.08]" : "bg-char-50"}`}>
            {[false, true].map((w) => (
              <button key={String(w)} type="button" role="radio" aria-checked={whole === w} onClick={() => setWhole(w)} className={`rounded-full px-3 py-1.5 ${whole === w ? (dark ? "bg-cream text-char" : "bg-char text-white") : dark ? "text-white/70" : "text-char-500"}`}>
                {w ? "Whole" : "Per person"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 space-y-2">
        {MACROS.map(([k, label, bar, barDark]) => (
          <div key={k}>
            <div className="flex items-baseline justify-between text-[13px] font-bold">
              <span>{label}</span>
              <span>
                {g(n[k])} g <span className={`font-semibold ${sub}`}>· {Math.round(split[k] * 100)}% of energy</span>
              </span>
            </div>
            <div className={`mt-1 h-2 overflow-hidden rounded-full ${dark ? "bg-white/10" : "bg-char-100"}`}>
              <div className={`h-full rounded-full ${dark ? barDark : bar}`} style={{ width: `${Math.max(3, Math.round(split[k] * 100))}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {(
          [
            ["Fibre", `${g(n.fibre)} g`],
            ["Sugars", `${g(n.sugar)} g`],
            ["Sodium", `${Math.round(n.sodium / 10) * 10} mg`],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className={`rounded-xl px-2 py-2 ${box}`}>
            <p className={`text-[11px] font-bold uppercase ${sub}`}>{k}</p>
            <p className="text-[14px] font-extrabold">{v}</p>
          </div>
        ))}
      </div>
      <p className={`mt-2 text-[12px] font-semibold ${sub}`}>
        Of an adult&apos;s day: {Math.round((n.kcal / DAILY.kcal) * 100)}% energy · {Math.round((n.protein / DAILY.protein) * 100)}% protein · {Math.round((n.sodium / DAILY.sodium) * 100)}% sodium
      </p>

      {(highlights.length > 0 || veg !== undefined) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {highlights.map((h) => (
            <span key={h.k} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-extrabold ${dark ? "bg-[#8fd18a]/15 text-[#a9e0a4]" : "bg-basil/10 text-basil"}`}>
              <NutIcon name={h.icon} className="h-3.5 w-3.5" /> {h.text}
            </span>
          ))}
          {veg !== undefined && (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-extrabold ${dark ? "bg-white/[.08] text-white/80" : "bg-char-50 text-char-600"}`}>
              <VegMark veg={veg} /> {veg ? "Vegetarian" : "Halal meat"}
            </span>
          )}
        </div>
      )}

      {info.benefits.length > 0 && (
        <div className="mt-3">
          <p className={`text-[11px] font-bold uppercase tracking-wider ${sub}`}>What&apos;s good in it</p>
          <ul className="mt-1.5 space-y-1.5">
            {info.benefits.map((b) => (
              <li key={b.name} className="flex gap-2 text-[13px] leading-snug">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dark ? "bg-[#8fd18a]" : "bg-basil"}`} />
                <span>
                  <b>{b.name}:</b> <span className={dark ? "text-white/75" : "text-char-600"}>{b.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className={`mt-3 text-[11px] leading-snug ${sub}`}>
        Approximate values worked out from our recipes and standard food tables; homemade food varies a little. {info.complete ? "" : "Some ingredients aren't counted yet. "}Daily figures are for an average adult (2,000 kcal).
      </p>
    </div>
  );
}

/** Protein toppings to add to a pizza, the most protein first */
export function ProteinBoosts({ sizeId, toppings, onAdd, dark, title = "Boost your protein" }: { sizeId: string; toppings: Record<string, number>; onAdd: (toppingId: string) => void; dark?: boolean; title?: string }) {
  const s = useStore();
  const list = proteinBoosts(s.catalog, sizeId, toppings);
  if (!list.length) return null;
  return (
    <div>
      <p className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${dark ? "text-white/55" : "text-char-400"}`}>
        <NutIcon name="protein" className="h-3.5 w-3.5" /> {title}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {list.map(({ t, protein, price, has }) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onAdd(t.id)}
            className={`flex items-center gap-1.5 rounded-full py-1.5 pl-2 pr-3 text-left text-[12px] font-extrabold transition active:scale-95 ${dark ? "bg-[#8fd18a]/12 text-white ring-1 ring-[#8fd18a]/30 hover:bg-[#8fd18a]/20" : "bg-basil/10 text-char ring-1 ring-basil/25 hover:bg-basil/15"}`}
          >
            <span className={`grid h-5 w-5 place-items-center rounded-full ${dark ? "bg-[#8fd18a] text-char" : "bg-basil text-white"}`}>
              <Icon name="plus" className="h-3 w-3" />
            </span>
            <span>
              {has ? "More " : ""}
              {t.name} <span className={dark ? "text-[#a9e0a4]" : "text-basil"}>+{g(protein)} g</span>
              <span className={`font-bold ${dark ? "text-white/50" : "text-char-400"}`}> · {money(price)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Pop-up with the nutrition of a menu item, opened from its card */
export function NutritionSheet() {
  const s = useStore();
  const req = s.nutrition;
  const cat = s.catalog;
  const p = req ? cat.products.find((x) => x.id === req.productId) : undefined;
  const sizes = p?.kind === "PIZZA" ? cat.sizes.filter((sz) => p.variants.some((v) => v.sizeId === sz.id)) : [];
  const [pick, setPick] = useState<{ key: string; id: string } | null>(null);
  const key = req ? `${req.productId}:${req.sizeId ?? ""}:${req.variantId ?? ""}` : "";
  const chosen = pick?.key === key ? pick.id : p?.kind === "PIZZA" ? req?.sizeId ?? sizes[0]?.id : req?.variantId ?? p?.variants[0]?.id;
  const info = p ? (p.kind === "PIZZA" ? productNutrition(cat, p, chosen) : productNutrition(cat, p, undefined, undefined, chosen)) : null;
  const close = () => s.openNutrition(null);
  const size = sizes.find((x) => x.id === chosen);
  return (
    <Sheet open={!!p} onClose={close} label={p ? `Nutrition: ${p.name}` : "Nutrition"}>
      {p && (
        <>
          <button onClick={close} aria-label="Close" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-char-50 hover:bg-char-100">
            <Icon name="close" />
          </button>
          <p className="text-[11px] font-bold uppercase tracking-[.14em] text-char-400">Nutrition</p>
          <h2 className="mt-1 pr-12 text-2xl font-extrabold uppercase leading-tight">{p.name}</h2>
          {(sizes.length > 1 || (p.kind === "ITEM" && p.variants.length > 1)) && (
            <div role="radiogroup" aria-label="Size" className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto">
              {(p.kind === "PIZZA" ? sizes.map((x) => ({ id: x.id, label: x.name })) : p.variants.map((v) => ({ id: v.id, label: v.name }))).map((o) => (
                <button key={o.id} role="radio" aria-checked={o.id === chosen} onClick={() => setPick({ key, id: o.id })} className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-extrabold ${o.id === chosen ? "bg-char text-white" : "bg-char-50 text-char-600"}`}>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          <div className="mt-4">
            {info ? (
              <NutritionFacts info={info} veg={p.isVeg} wholeLabel={size ? `Whole ${size.name} pizza` : undefined} />
            ) : (
              <p className="rounded-2xl bg-char-50 p-4 text-sm text-char-500">We&apos;re still working out the nutrition for this one.</p>
            )}
          </div>
          {p.kind === "PIZZA" && chosen && (
            <div className="mt-4 border-t border-char-100 pt-4">
              <ProteinBoosts
                sizeId={chosen}
                toppings={p.toppings}
                onAdd={(tid) => {
                  close();
                  s.openCustomise({ productId: p.id, sizeId: chosen, line: { key: "x", kind: "PIZZA", productId: p.id, sizeId: chosen, crustId: cat.crusts[0]?.id, toppings: { ...p.toppings, [tid]: (p.toppings[tid] ?? 0) + 1 }, quantity: 1 } });
                }}
              />
            </div>
          )}
          {p.kind === "ITEM" && <HighProteinPicks exclude={p.id} onPick={(id) => s.openNutrition({ productId: id })} />}
          <div className="mt-5 flex gap-2">
            {p.kind === "PIZZA" ? (
              <button onClick={() => { close(); s.openCustomise({ productId: p.id, sizeId: chosen }); }} className="btn-primary h-12 flex-1">Customise &amp; add</button>
            ) : (
              <button
                onClick={() =>
                  s.requireMode(() => {
                    s.add({ kind: "ITEM", productId: p.id, variantId: chosen, quantity: 1 });
                    close();
                  })
                }
                className="btn-primary h-12 flex-1"
              >
                Add to cart · {money(p.variants.find((v) => v.id === chosen)?.price ?? 0)}
              </button>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** Menu items with the most protein (per serving), for suggestions */
export function topProteinItems(cat: ReturnType<typeof useStore>["catalog"], exclude: string[] = [], limit = 3) {
  const out: { p: CatProduct; n: Nut; price: number; variantId?: string; sizeId?: string }[] = [];
  for (const p of cat.products) {
    if (exclude.includes(p.id) || p.kind === "COMBO") continue;
    if (p.kind === "PIZZA") {
      const v = p.variants[0];
      const n = v ? productNutrition(cat, p, v.sizeId ?? undefined) : null;
      if (n && isHighProtein(n.perServing)) out.push({ p, n: n.perServing, price: v!.price, sizeId: v!.sizeId ?? undefined });
    } else {
      for (const v of p.variants.slice(0, 1)) {
        const n = lineNutrition(cat, { kind: "ITEM", productId: p.id, variantId: v.id });
        if (n && isHighProtein(n.perServing)) out.push({ p, n: n.perServing, price: v.price, variantId: v.id });
      }
    }
  }
  return out.sort((a, b) => b.n.protein / Math.max(1, b.price) - a.n.protein / Math.max(1, a.price)).slice(0, limit);
}

function HighProteinPicks({ exclude, onPick }: { exclude: string; onPick: (productId: string) => void }) {
  const s = useStore();
  const items = topProteinItems(s.catalog, [exclude], 3).filter((x) => x.p.kind === "ITEM");
  if (!items.length) return null;
  return (
    <div className="mt-4 border-t border-char-100 pt-4">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-char-400">
        <NutIcon name="protein" className="h-3.5 w-3.5" /> High-protein picks
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map(({ p, n, price }) => (
          <button key={p.id} onClick={() => onPick(p.id)} className="rounded-full bg-basil/10 px-3 py-1.5 text-[12px] font-extrabold ring-1 ring-basil/25 hover:bg-basil/15">
            {p.name} <span className="text-basil">{g(n.protein)} g</span> <span className="font-bold text-char-400">· {money(price)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
