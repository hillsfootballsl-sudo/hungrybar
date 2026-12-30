"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { energySplit, g, isHighProtein, kcal, productNutrition, proteinBoosts, type ItemNutrition } from "@/lib/nutrition";
import { money } from "@/lib/pricing";
import type { CatProduct } from "@/lib/types";
import { HighProteinBadge, NutIcon, topProteinItems } from "./Nutrition";
import { useStore } from "./StoreProvider";
import { Icon, VegMark } from "./ui";

type Row = { p: CatProduct; label: string; sizeId?: string; variantId?: string; price: number; n: ItemNutrition };
const SORTS = [
  ["menu", "Menu order"],
  ["protein", "Most protein"],
  ["ratio", "Protein per kcal"],
  ["light", "Lightest"],
] as const;

export function NutritionGuide() {
  const s = useStore();
  const cat = s.catalog;
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("protein");
  const [catId, setCatId] = useState<string>("all");
  const rows = useMemo(() => {
    const out: Row[] = [];
    for (const p of cat.products) {
      if (p.kind === "COMBO") continue;
      if (p.kind === "PIZZA") {
        for (const v of p.variants) {
          const sz = cat.sizes.find((x) => x.id === v.sizeId);
          const n = sz ? productNutrition(cat, p, sz.id) : null;
          if (sz && n) out.push({ p, label: sz.name, sizeId: sz.id, price: v.price, n });
        }
      } else {
        for (const v of p.variants) {
          const n = productNutrition(cat, p, undefined, undefined, v.id);
          if (n) out.push({ p, label: v.name, variantId: v.id, price: v.price, n });
        }
      }
    }
    return out;
  }, [cat]);
  const cats = cat.categories.filter((c) => rows.some((r) => r.p.categoryId === c.id));
  // tips worked out from the menu itself, so they stay true when recipes change
  const small = cat.sizes.filter((x) => x.shape !== "RECT").sort((a, b) => a.persons - b.persons)[0];
  const boosts = small ? proteinBoosts(cat, small.id, {}, 2) : [];
  const sameDough = cat.crusts.length > 1 && cat.crusts.every((c) => c.nut && cat.crusts[0].nut && Math.abs(c.nut.kcal - cat.crusts[0].nut.kcal) < 0.01);
  const best = topProteinItems(cat, [], 3).filter((x) => x.p.kind === "ITEM");
  const tips = [
    boosts.length > 0 && small && (
      <>Add {boosts.map((b, i) => <span key={b.t.id}>{i > 0 && " or "}<b>{b.t.name.toLowerCase()}</b> (+{g(b.protein)} g)</span>)} to any {small.name} pizza, per portion.</>
    ),
    sameDough && <>Thin &amp; crispy uses the same dough as our thick crust, so pick toppings, not the crust, to change your macros.</>,
    best.length > 0 && <>Most protein for the price: {best.map((x, i) => <span key={x.p.id}>{i > 0 && (i === best.length - 1 ? " and " : ", ")}<b>{x.p.name}</b> ({g(x.n.protein)} g)</span>)}.</>,
  ].filter(Boolean);
  const shown = rows
    .filter((r) => catId === "all" || r.p.categoryId === catId)
    .sort((a, b) =>
      sort === "protein" ? b.n.perServing.protein - a.n.perServing.protein : sort === "ratio" ? energySplit(b.n.perServing).protein - energySplit(a.n.perServing).protein : sort === "light" ? a.n.perServing.kcal - b.n.perServing.kcal : 0,
    );

  return (
    <div className="mx-auto max-w-4xl px-4 pb-28 pt-6 md:px-6">
      <div className="doodles-dark rounded-[28px] p-6 text-white md:p-8">
        <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.14em] text-[#a9e0a4]">
          <NutIcon name="protein" className="h-4 w-4" /> Nutrition &amp; protein
        </p>
        <h1 className="mt-2 font-condensed text-[clamp(2.3rem,8vw,4rem)] uppercase leading-[.92]">Know what&apos;s on your plate</h1>
        <p className="mt-3 max-w-xl text-white/75">
          Calories, protein, carbs and fat for everything on our menu, worked out from our own recipes. Pizzas are shown per person: a pizza that serves two, split between two.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
          <Link href="/menu?f=protein" className="btn btn-sm bg-[#8fd18a] text-char hover:bg-[#a9e0a4]">See high-protein picks</Link>
          <Link href="/menu?build=1" className="btn btn-sm border border-white/30 text-white">Build a protein pizza</Link>
        </div>
      </div>

      {tips.length > 0 && (
        <div className="mt-5 rounded-2xl bg-basil/10 p-4 text-sm ring-1 ring-basil/20">
          <p className="font-extrabold text-basil">Tips for more protein</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-char-600">
            {tips.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </div>
      )}

      <div className="sticky top-[var(--hdr)] z-20 -mx-4 mt-5 bg-white/95 px-4 py-2 backdrop-blur md:mx-0 md:px-0">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {SORTS.map(([k, label]) => (
            <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k} className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-bold ${sort === k ? "bg-char text-white" : "bg-char-50"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {[{ id: "all", name: "Everything" }, ...cats].map((c) => (
            <button key={c.id} onClick={() => setCatId(c.id)} aria-pressed={catId === c.id} className={`shrink-0 rounded-xl border px-3 py-1.5 text-[13px] font-bold ${catId === c.id ? "border-char bg-char text-white" : "border-char-200"}`}>
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-3 divide-y divide-char-100">
        {shown.map((r) => {
          const n = r.n.perServing;
          return (
            <li key={`${r.p.id}:${r.label}`}>
              <button onClick={() => s.openNutrition({ productId: r.p.id, sizeId: r.sizeId, variantId: r.variantId })} className="flex w-full items-center gap-3 py-3 text-left hover:bg-char-50 md:px-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-extrabold leading-tight">
                    <VegMark veg={r.p.isVeg} /> <span className="line-clamp-2 min-w-0">{r.p.name}</span>
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-char-400">
                    {r.label}
                    {r.n.servings > 1 ? ` · per person (÷${r.n.servings})` : ""} · {money(r.price)}
                  </p>
                  {isHighProtein(n) && <HighProteinBadge className="mt-1 !px-2 !py-0.5 !text-[10px]" />}
                </div>
                <div className="grid shrink-0 grid-cols-4 gap-0.5 text-center text-[10.5px] font-bold text-char-400 min-[420px]:gap-3 min-[420px]:text-[11px]">
                  <span><b className="block text-[15px] text-char">{kcal(n.kcal)}</b>kcal</span>
                  <span><b className="block text-[15px] text-basil">{g(n.protein)}</b>protein</span>
                  <span><b className="block text-[15px] text-char">{g(n.carbs)}</b>carbs</span>
                  <span><b className="block text-[15px] text-char">{g(n.fat)}</b>fat</span>
                </div>
                <Icon name="right" className="h-4 w-4 shrink-0 text-char-300" />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-xs leading-relaxed text-char-400">
        Grams are for protein, carbs and fat. Values are approximate, worked out from our recipe weights and standard food tables; freshly made food varies a little from batch to batch. Daily figures in the details are for an average adult (2,000 kcal). If you have an allergy, please read our <Link href="/help#allergens" className="underline">allergen information</Link> or ask us.
      </p>
    </div>
  );
}
