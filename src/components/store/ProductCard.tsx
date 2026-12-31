"use client";
import { useState } from "react";
import { buildFromPrice } from "@/lib/build";
import { isHighProtein, lineNutrition, productNutrition } from "@/lib/nutrition";
import { fromPrice, money, priceLine } from "@/lib/pricing";
import type { CatProduct } from "@/lib/types";
import { HighProteinBadge, MacroLine } from "./Nutrition";
import { useStore } from "./StoreProvider";
import { Icon, ProductPhoto, VegMark } from "./ui";

function Select({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) {
  return (
    <label className="relative block min-w-0 flex-1">
      <span className="absolute -top-2 left-3 bg-white px-1 text-xs font-bold leading-none text-char-500">{label}</span>
      <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} className="h-11 w-full appearance-none truncate rounded-xl border border-char-200 bg-white pl-3 pr-8 text-sm font-bold outline-none focus:border-char disabled:bg-char-50 disabled:text-char-500">
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <Icon name="down" className="pointer-events-none absolute right-2.5 top-3 h-5 w-5 text-char-400" />
    </label>
  );
}

export function ProductCard({ p }: { p: CatProduct }) {
  const s = useStore();
  const cat = s.catalog;
  const sizes = cat.sizes.filter((sz) => p.variants.some((v) => v.sizeId === sz.id));
  const [sizeId, setSizeId] = useState(sizes[Math.min(1, sizes.length - 1)]?.id ?? "");
  const [crustId, setCrustId] = useState(cat.crusts[0]?.id ?? "");
  const [variantId, setVariantId] = useState(p.variants[0]?.id ?? "");
  // add-ons of this item's category (an extra whey scoop on a shake, a boiled egg on a bowl)
  const addons = p.kind === "ITEM" && !p.build ? cat.addons.filter((a) => a.categoryId === p.categoryId) : [];
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [added, setAdded] = useState(false);
  const fav = s.favourites.includes(p.id);
  const size = sizes.find((x) => x.id === sizeId);

  const line =
    p.kind === "PIZZA"
      ? ({ kind: "PIZZA", productId: p.id, sizeId, crustId: size?.shape === "RECT" ? cat.crusts[0]?.id : crustId, toppings: { ...p.toppings }, quantity: 1 } as const)
      : ({ kind: "ITEM", productId: p.id, variantId, quantity: 1, ...(Object.keys(picked).length ? { addons: picked } : {}) } as const);
  const builder = p.kind === "ITEM" && !!p.build;
  const own = !!p.build?.own;
  const price = p.kind === "COMBO" ? fromPrice(p) : own ? buildFromPrice(cat, p) : priceLine(cat, { ...line, key: "x" }).unitPrice;
  // a build-your-own item has nothing in it until you build it
  const nut = p.kind === "COMBO" || own ? null : line.kind === "ITEM" ? lineNutrition(cat, line) : productNutrition(cat, p, sizeId, line.crustId, variantId);
  const openBuilder = () => s.openBuild({ productId: p.id, line: { key: "x", kind: "ITEM", productId: p.id, variantId, quantity: 1 } });

  // savings for combos: cheapest separate price vs deal price
  let save = 0;
  if (p.kind === "COMBO") {
    let sep = 0;
    for (const slot of p.slots) {
      const o = slot.options[0];
      const op = cat.products.find((x) => x.id === o?.productId);
      const v = op?.kind === "PIZZA" ? op.variants.find((x) => x.sizeId === o?.sizeId) : op?.variants.find((x) => x.id === o?.variantId) ?? op?.variants[0];
      sep += (v?.price ?? 0) * slot.quantity;
    }
    save = Math.max(0, sep - fromPrice(p));
  }

  const add = () =>
    s.requireMode(() => {
      if (p.kind === "COMBO") return s.openCombo({ productId: p.id });
      if (own) return openBuilder();
      s.add(line);
      setPicked({});
      setAdded(true);
      setTimeout(() => setAdded(false), 1200);
    });

  return (
    <article className="card group flex flex-col overflow-hidden">
      <div className="relative aspect-[4/3] overflow-hidden">
        <button onClick={() => (p.kind === "PIZZA" ? s.openCustomise({ productId: p.id, sizeId }) : p.kind === "COMBO" ? s.openCombo({ productId: p.id }) : builder ? openBuilder() : add())} className="block h-full w-full" aria-label={builder ? (own ? `Start building: ${p.name}` : `Customise ${p.name}`) : `${p.name} details`}>
          <ProductPhoto product={p} catalog={cat} sizeId={sizeId} className="transition duration-500 group-hover:scale-[1.04]" />
        </button>
        <button onClick={() => s.toggleFavourite(p.id)} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/90 shadow" aria-label={fav ? "Remove from favourites" : "Add to favourites"} aria-pressed={fav}>
          <Icon name="heart" fill={fav} className={`h-5 w-5 ${fav ? "text-tomato" : "text-char-300"}`} />
        </button>
        {/* badges stack, so "Save Rs. …" never hides "Bestseller" */}
        <div className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-4.5rem)] flex-col items-start gap-1.5">
          {save > 0 && <span className="rounded-full bg-tomato px-2.5 py-1 text-xs font-extrabold uppercase text-white shadow-sm">Save {money(save)}</span>}
          {own && <span className="rounded-full bg-tomato px-2.5 py-1 text-xs font-extrabold uppercase text-white shadow-sm">Live builder</span>}
          {p.tags.filter((t) => ["bestseller", "new", "spicy", "family", "save"].includes(t)).slice(0, 1).map((t) => (
            <span key={t} className="rounded-full bg-mustard px-2.5 py-1 text-xs font-extrabold uppercase text-char shadow-sm">{t === "save" ? "Best value" : t}</span>
          ))}
          {nut && isHighProtein(nut.perServing) && <HighProteinBadge />}
        </div>
        {(p.kind === "PIZZA" || (builder && !own)) && (
          <button onClick={() => (builder ? openBuilder() : s.openCustomise({ productId: p.id, sizeId }))} className="absolute bottom-3 right-3 rounded-full bg-white px-4 py-2 text-sm font-bold shadow-lg hover:bg-char hover:text-white">Customise</button>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg h-head leading-tight">{p.name}</h3>
          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
            {p.kind !== "COMBO" && <VegMark veg={p.isVeg} />}
            {p.kind === "PIZZA" && (
              <button onClick={() => s.openCustomise({ productId: p.id, sizeId })} aria-label="See ingredients" className="-m-2.5 grid h-10 w-10 place-items-center text-char-400 hover:text-char">
                <Icon name="info" className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        {p.kind === "PIZZA" && size && (
          <p className="mt-1 flex items-center justify-end gap-1 text-sm font-bold text-char-500">
            <Icon name="user" className="h-4 w-4" /> {size.shape === "RECT" ? "1-2" : size.persons === 1 ? "1" : size.persons === 2 ? "2-3" : "3-4"}
          </p>
        )}
        <p className="mt-1 line-clamp-2 text-sm text-char-500">{p.description}</p>
        {nut && (
          <button
            onClick={() => s.openNutrition({ productId: p.id, sizeId: p.kind === "PIZZA" ? sizeId : undefined, variantId: p.kind === "ITEM" ? variantId : undefined })}
            className="-mx-2 mt-1.5 flex min-h-10 items-center justify-between gap-2 rounded-xl px-2 py-1 text-left hover:bg-char-50"
            aria-label={`Nutrition for ${p.name}`}
          >
            <MacroLine n={nut.perServing} per={nut.servings > 1 ? "per person" : undefined} />
            <span className="flex shrink-0 items-center text-[12px] font-extrabold text-char-600">Nutrition<Icon name="right" className="h-4 w-4" /></span>
          </button>
        )}
        <div className="mt-auto pt-4">
          {p.kind === "PIZZA" && (
            <div className="mb-3 flex gap-2">
              <Select label="Select Size" value={sizeId} onChange={setSizeId} disabled={sizes.length < 2} options={sizes.map((x) => ({ value: x.id, label: x.name }))} />
              {size?.shape !== "RECT" && cat.crusts.length > 1 && <Select label="Select Crust" value={crustId} onChange={setCrustId} options={cat.crusts.map((x) => ({ value: x.id, label: x.name.replace(" · Hand-tossed", "") }))} />}
            </div>
          )}
          {p.kind === "ITEM" && p.variants.length > 1 && (
            <div className="mb-3 flex gap-2">
              <Select label="Select Size" value={variantId} onChange={setVariantId} options={p.variants.map((v) => ({ value: v.id, label: v.name }))} />
            </div>
          )}
          {addons.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Add-ons">
              {addons.map((a) => {
                const on = (picked[a.id] ?? 0) > 0;
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPicked((x) => (on ? Object.fromEntries(Object.entries(x).filter(([id]) => id !== a.id)) : { ...x, [a.id]: 1 }))}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${on ? "border-char bg-char text-white" : "border-char-200 bg-white text-char-600 hover:border-char"}`}
                  >
                    {on ? "✓ " : "+ "}
                    {a.name} <span className={on ? "text-white/70" : "text-char-400"}>{a.price ? money(a.price) : "free"}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex items-end justify-between gap-2">
            <p className="min-w-0 whitespace-nowrap text-xl font-extrabold leading-tight">
              {p.kind === "COMBO" || own ? <span className="block text-xs font-bold text-char-400">from</span> : null}
              {money(price)}
            </p>
            {own ? (
              <button onClick={openBuilder} className="btn-dark h-11 shrink-0 whitespace-nowrap px-4 text-sm">Start building</button>
            ) : (
              <button onClick={add} className={`btn h-11 shrink-0 whitespace-nowrap px-4 text-sm ${added ? "bg-basil text-white" : "bg-tomato text-white hover:bg-tomato-600"}`}>
                {added ? "Added ✓" : p.kind === "COMBO" ? "Choose items" : "Add To Cart"}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Special first card: build your own */
export function BuildYourOwnCard() {
  const s = useStore();
  const cat = s.catalog;
  const sauce = cat.toppings.find((t) => t.group === "SAUCE");
  const cheese = cat.toppings.find((t) => t.group === "CHEESE");
  const from = Math.min(...cat.sizes.filter((x) => x.inBuilder && x.shape !== "RECT").map((x) => x.basePrice + (sauce?.sizes[x.id]?.price ?? 0) + (cheese?.sizes[x.id]?.price ?? 0)));
  const demo = Object.fromEntries(cat.toppings.filter((t) => ["sauce", "cheese", "pepperoni", "pepper_green", "onion"].includes(t.visual)).map((t) => [t.id, 1]));
  const pizza = cat.products.find((p) => p.kind === "PIZZA" && p.variants.some((v) => cat.sizes.find((x) => x.id === v.sizeId)?.shape !== "RECT"));
  const round = cat.sizes.find((x) => x.inBuilder && x.shape !== "RECT" && x.persons >= 2) ?? cat.sizes[0];
  return (
    <article className="card flex flex-col overflow-hidden border-2 border-dashed border-tomato/40">
      <button onClick={() => s.openCustomise({})} className="relative aspect-[4/3] overflow-hidden">
        {pizza && <ProductPhoto product={{ ...pizza, image: null, toppings: demo }} catalog={cat} sizeId={round?.id} live />}
        <span className="absolute left-3 top-3 rounded-full bg-tomato px-2.5 py-1 text-xs font-extrabold uppercase text-white">Live builder</span>
      </button>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg h-head leading-tight">Build Your Own</h3>
        <p className="mt-1 text-sm text-char-500">Choose every scoop of sauce, cheese and topping, and watch your pizza come alive as you go.</p>
        <div className="mt-auto flex items-center justify-between pt-4">
          <p className="text-xl font-extrabold"><span className="text-sm font-bold text-char-400">from </span>{money(from)}</p>
          <button onClick={() => s.openCustomise({})} className="btn-dark h-11 px-5 text-sm">Start building</button>
        </div>
      </div>
    </article>
  );
}
