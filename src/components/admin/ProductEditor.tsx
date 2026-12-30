"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ItemArt } from "@/components/ItemArt";
import { PizzaArt, ToppingIcon } from "@/components/PizzaArt";
import { saveProduct } from "@/lib/actions/admin";
import { charityFor } from "@/lib/giving";
import { PhotoUpload } from "./PhotoUpload";
import type { Catalog } from "@/lib/types";

type Ing = { id: string; name: string; unit: string; costPerUnit: number; isPackaging: boolean };
type Variant = { id?: string; name: string; sizeId: string; price: number; royalty: number; charity: number; buildScale?: number; active: boolean; recipe: { ingredientId: string; quantity: number }[] };
type Opt = { productId: string; sizeId: string | null; variantId: string | null; upcharge: number };
type Slot = { label: string; quantity: number; options: Opt[] };
type P = { id?: string; name: string; description: string; categoryId: string; kind: "PIZZA" | "ITEM" | "COMBO"; builder?: string; isVeg: boolean; art: string; image: string; tags: string[]; featured: boolean; active: boolean; sortOrder: number; variants: Variant[]; toppings: Record<string, number>; slots: Slot[] };
type Choice = { id: string; name: string; kind: string; variants: { id: string; name: string; sizeId: string | null; price: number }[] };

const ARTS = [
  "juice:#F25C54", "juice:#F7C548", "juice:#FFA62B", "juice:#A7C957", "mojito:#B8E986", "mojito:#FF5D73", "mojito:#3AB0FF",
  "shake:#F7E7C6", "shake:#6B3A1F", "shake:#FFC145", "coffee:#6F4426", "falooda:#F9C5D5", "protein:#2F2F2F", "slice:#B5452A", "slice:#3F9D45", "bowl:#C8662B", "box:#C8662B",
  "panini", "lasagna", "garlicbread", "water",
];

export function ProductEditor({ catalog, categories, ingredients, sizes, dough, toppingIngredient, initial, choices, charityRule }: {
  catalog: Catalog; categories: { id: string; name: string }[]; ingredients: Ing[]; choices: Choice[];
  /** Admin → Settings → Charity programme: flat Rs per category id, else % of price */
  charityRule: { percent: number; fixed: Record<string, number> };
  sizes: { id: string; name: string; doughGrams: number; boxId: string | null; royalty: number; charity: number }[];
  dough: { id: string | null }; toppingIngredient: Record<string, string | null>; initial: P | null;
}) {
  const [p, setP] = useState<P>(
    initial ?? { name: "", description: "", categoryId: categories[0]?.id ?? "", kind: "ITEM", isVeg: false, art: "juice:#F25C54", image: "", tags: [], featured: false, active: true, sortOrder: 0, variants: [{ name: "Regular", sizeId: "", price: 0, royalty: 0, charity: 0, active: true, recipe: [] }], toppings: {}, slots: [] },
  );
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const cost = (id: string) => ingredients.find((i) => i.id === id)?.costPerUnit ?? 0;
  const setV = (k: number, patch: Partial<Variant>) => setP((x) => ({ ...x, variants: x.variants.map((v, i) => (i === k ? { ...v, ...patch } : v)) }));
  /** The charity rule for an item of this price in the chosen category */
  const ruleCharity = (price: number, categoryId = p.categoryId) => {
    const f = charityRule.fixed[categoryId];
    return f && price > 0 ? f : charityFor(price, charityRule.percent);
  };
  /** A new price keeps following the rule unless the charity was typed by hand */
  const setPrice = (k: number, price: number) =>
    setP((x) => ({
      ...x,
      variants: x.variants.map((v, i) => (i !== k ? v : x.kind === "ITEM" && (v.charity === 0 || v.charity === ruleCharity(v.price, x.categoryId)) ? { ...v, price, charity: ruleCharity(price, x.categoryId) } : { ...v, price })),
    }));

  const variantCost = (v: Variant) => {
    let c = v.recipe.reduce((s, r) => s + cost(r.ingredientId) * r.quantity, 0);
    let roy = v.royalty, ch = v.charity;
    if (p.kind === "PIZZA") {
      const s = sizes.find((x) => x.id === v.sizeId);
      if (s) {
        if (dough.id) c += cost(dough.id) * s.doughGrams;
        if (s.boxId) c += cost(s.boxId);
        roy = s.royalty;
        ch = s.charity;
        for (const [tid, n] of Object.entries(p.toppings)) {
          const g = catalog.toppings.find((t) => t.id === tid)?.sizes[s.id]?.grams ?? 0;
          const ing = toppingIngredient[tid];
          if (ing) c += cost(ing) * g * n;
        }
      }
    }
    return { c, roy, ch, profit: v.price - c - roy - ch };
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <section className="card grid gap-3 p-4 md:grid-cols-2">
          <label className="md:col-span-2"><span className="label">Name</span><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
          <label className="md:col-span-2"><span className="label">Description</span><textarea className="input" value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></label>
          <label><span className="label">Category</span>
            <select className="input" value={p.categoryId} onChange={(e) => setP({ ...p, categoryId: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
          <label><span className="label">Type</span>
            <select className="input" value={p.kind} onChange={(e) => setP({ ...p, kind: e.target.value as P["kind"] })}>
              <option value="PIZZA">Pizza (uses builder, sizes & toppings)</option>
              <option value="ITEM">Item (own recipe)</option>
              <option value="COMBO">Combo deal (customer picks items)</option>
            </select>
          </label>
          <label><span className="label">Tags (comma separated)</span><input className="input" value={p.tags.join(", ")} placeholder="bestseller, spicy, veg, new" onChange={(e) => setP({ ...p, tags: e.target.value.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean) })} /></label>
          <label><span className="label">Sort order</span><input className="input" type="number" value={p.sortOrder} onChange={(e) => setP({ ...p, sortOrder: Number(e.target.value) })} /></label>
          {p.kind === "ITEM" && (
            <>
              <label className="md:col-span-2">
                <span className="label">Customers can change it (live builder)</span>
                <select className="input" value={p.builder ?? ""} onChange={(e) => setP({ ...p, builder: e.target.value })}>
                  <option value="">No, sold as it is</option>
                  <option value="JUICE">Juice builder (fruits, sweetness, ice, extras)</option>
                  <option value="SUB">Mini sub builder (bread, sauces, meat, cheese, veg)</option>
                  <option value="SANDWICH">Sandwich builder (bread, sauces, meat, cheese, veg)</option>
                </select>
                <span className="mt-1 block text-xs text-char-400">Recipe lines that match a builder choice (e.g. Mango 170 g) become what it comes with; the rest (cup, roll, paper) stays as its base.</span>
              </label>
              <div className="md:col-span-2">
                <span className="label">Illustration</span>
                <div className="flex flex-wrap gap-2">
                  {ARTS.map((a) => (
                    <button key={a} type="button" onClick={() => setP({ ...p, art: a })} className={`rounded-lg border-2 p-1 ${p.art === a ? "border-tomato" : "border-transparent"}`}><ItemArt art={a} className="h-10 w-10" /></button>
                  ))}
                </div>
              </div>
              <label className="md:col-span-2"><span className="label">Photo URL (optional — overrides illustration)</span><input className="input" value={p.image} onChange={(e) => setP({ ...p, image: e.target.value })} placeholder="https://…" /></label>
            </>
          )}
          <div className="flex gap-6 md:col-span-2">
            <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-tomato" checked={p.featured} onChange={(e) => setP({ ...p, featured: e.target.checked })} /> Featured on homepage</label>
            <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-tomato" checked={p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} /> Visible</label>
            {p.kind !== "COMBO" && <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-tomato" checked={p.isVeg} onChange={(e) => setP({ ...p, isVeg: e.target.checked })} /> Vegetarian</label>}
          </div>
        </section>

        {p.id && (
          <section className="card p-4">
            <PhotoUpload target="product" id={p.id} current={p.image || null} label="Menu photo (square works best; leave empty to use the drawing)" />
          </section>
        )}
        {!p.id && <p className="rounded-xl bg-cream-100 p-3 text-sm">Save the product first, then you can upload its photo.</p>}

        {p.kind === "COMBO" && (
          <section className="card p-4">
            <div className="mb-3 flex items-end gap-3">
              <label className="w-40"><span className="label">Deal price (Rs)</span><input className="input" type="number" value={p.variants[0]?.price ?? 0} onChange={(e) => setP({ ...p, variants: [{ ...(p.variants[0] ?? { name: "Deal", sizeId: "", royalty: 0, charity: 0, active: true, recipe: [] }), name: "Deal", price: Number(e.target.value) }] })} /></label>
              <p className="pb-2 text-xs text-char-400">Stock, food cost, royalty and charity come from the items the customer picks.</p>
            </div>
            <p className="mb-2 font-bold">Choices in this combo</p>
            <div className="space-y-3">
              {p.slots.map((sl, si) => (
                <div key={si} className="rounded-lg border border-char-100 p-3">
                  <div className="grid gap-2 md:grid-cols-[1fr_100px_auto]">
                    <label><span className="label">Shown as</span><input className="input" value={sl.label} placeholder="Your 2-person pizza" onChange={(e) => setP({ ...p, slots: p.slots.map((x, i) => (i === si ? { ...x, label: e.target.value } : x)) })} /></label>
                    <label><span className="label">How many</span><input className="input" type="number" min={1} value={sl.quantity} onChange={(e) => setP({ ...p, slots: p.slots.map((x, i) => (i === si ? { ...x, quantity: Number(e.target.value) } : x)) })} /></label>
                    <button type="button" className="self-end pb-2 text-sm text-tomato" onClick={() => setP({ ...p, slots: p.slots.filter((_, i) => i !== si) })}>Remove choice</button>
                  </div>
                  <p className="mt-2 text-xs font-bold uppercase text-char-400">Options the customer can pick (top-up added for pricier options)</p>
                  {sl.options.map((o, oi) => {
                    const ch = choices.find((c) => c.id === o.productId);
                    const setO = (patch: Partial<Opt>) => setP({ ...p, slots: p.slots.map((x, i) => (i === si ? { ...x, options: x.options.map((y, k) => (k === oi ? { ...y, ...patch } : y)) } : x)) });
                    return (
                      <div key={oi} className="mt-1 grid items-center gap-2 md:grid-cols-[1fr_180px_110px_auto]">
                        <select className="input" value={o.productId} onChange={(e) => { const c = choices.find((x) => x.id === e.target.value); setO({ productId: e.target.value, sizeId: c?.kind === "PIZZA" ? c.variants[0]?.sizeId ?? null : null, variantId: c?.kind === "PIZZA" ? null : c?.variants[0]?.id ?? null }); }}>
                          {choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        {ch && ch.variants.length > 1 ? (
                          <select className="input" value={(ch.kind === "PIZZA" ? o.sizeId : o.variantId) ?? ""} onChange={(e) => setO(ch.kind === "PIZZA" ? { sizeId: e.target.value } : { variantId: e.target.value })}>
                            {ch.variants.map((v) => <option key={v.id} value={(ch.kind === "PIZZA" ? v.sizeId : v.id) ?? ""}>{v.name} · Rs {v.price}</option>)}
                          </select>
                        ) : (
                          <span className="text-xs text-char-400">{ch?.variants[0] ? `Rs ${ch.variants[0].price}` : ""}</span>
                        )}
                        <label className="flex items-center gap-1 text-xs">+Rs<input className="input" type="number" value={o.upcharge} onChange={(e) => setO({ upcharge: Number(e.target.value) })} /></label>
                        <button type="button" className="text-tomato" onClick={() => setP({ ...p, slots: p.slots.map((x, i) => (i === si ? { ...x, options: x.options.filter((_, k) => k !== oi) } : x)) })}>✕</button>
                      </div>
                    );
                  })}
                  <button type="button" className="mt-2 text-sm font-bold text-tomato" onClick={() => { const c = choices[0]; setP({ ...p, slots: p.slots.map((x, i) => (i === si ? { ...x, options: [...x.options, { productId: c.id, sizeId: c.kind === "PIZZA" ? c.variants[0]?.sizeId ?? null : null, variantId: c.kind === "PIZZA" ? null : c.variants[0]?.id ?? null, upcharge: 0 }] } : x)) }); }}>+ option</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn-ghost btn-sm mt-3" onClick={() => setP({ ...p, slots: [...p.slots, { label: "", quantity: 1, options: [] }] })}>+ Choice</button>
          </section>
        )}

        {p.kind !== "COMBO" && (
        <section className="card p-4">
          <p className="mb-2 font-bold">{p.kind === "PIZZA" ? "Sizes & prices" : "Variants, prices & recipe"}</p>
          <div className="space-y-3">
            {p.variants.map((v, k) => {
              const m = variantCost(v);
              const pct = v.price ? (m.c / v.price) * 100 : 0;
              return (
                <div key={k} className="rounded-lg border border-char-100 p-3">
                  <div className="grid items-end gap-2 md:grid-cols-[1fr_1fr_120px_auto]">
                    {p.kind === "PIZZA" ? (
                      <label><span className="label">Size</span>
                        <select className="input" value={v.sizeId} onChange={(e) => setV(k, { sizeId: e.target.value, name: sizes.find((s) => s.id === e.target.value)?.name ?? v.name })}>
                          <option value="">Choose…</option>
                          {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </label>
                    ) : (
                      <label><span className="label">Variant name</span><input className="input" value={v.name} onChange={(e) => setV(k, { name: e.target.value })} /></label>
                    )}
                    <label><span className="label">Price (Rs)</span><input className="input" type="number" value={v.price} onChange={(e) => setPrice(k, Number(e.target.value))} /></label>
                    <div className="text-xs">
                      <p>Cost <b>Rs {Math.round(m.c)}</b> ({pct.toFixed(0)}%)</p>
                      <p className={m.profit < 0 ? "font-bold text-tomato" : "text-basil"}>Profit Rs {Math.round(m.profit)}</p>
                    </div>
                    <button type="button" className="text-sm text-tomato" onClick={() => setP({ ...p, variants: p.variants.filter((_, i) => i !== k) })}>Remove</button>
                  </div>
                  {p.kind === "ITEM" && (
                    <div className={`mt-2 grid gap-2 ${p.builder ? "grid-cols-3 md:w-3/4" : "grid-cols-2 md:w-1/2"}`}>
                      <label><span className="label">Royalty / unit</span><input className="input" type="number" value={v.royalty} onChange={(e) => setV(k, { royalty: Number(e.target.value) })} /></label>
                      <label><span className="label">Charity / unit</span><input className="input" type="number" value={v.charity} onChange={(e) => setV(k, { charity: Number(e.target.value) })} /></label>
                      {p.builder && (
                        <label title="Builder fruit and sugar amounts × this. A Large juice is 1.3; extras stay one portion.">
                          <span className="label">Size × (fruit, sugar)</span>
                          <input className="input" type="number" step="0.05" min="0.2" max="5" value={v.buildScale ?? 1} onChange={(e) => setV(k, { buildScale: Number(e.target.value) || 1 })} />
                        </label>
                      )}
                      {v.price > 0 && v.charity !== ruleCharity(v.price) && (
                        <p className="col-span-2 text-xs text-char-400">
                          The charity rule says Rs {ruleCharity(v.price)}.{" "}
                          <button type="button" className="font-bold text-tomato" onClick={() => setV(k, { charity: ruleCharity(v.price) })}>Use it</button>
                        </p>
                      )}
                    </div>
                  )}
                  <div className="mt-2">
                    <p className="text-xs font-bold uppercase text-char-400">{p.kind === "PIZZA" ? "Extra recipe lines (dough, box & toppings are automatic)" : "Recipe (incl. cups, wraps, packaging)"}</p>
                    {v.recipe.map((r, ri) => {
                      const ing = ingredients.find((i) => i.id === r.ingredientId);
                      return (
                        <div key={ri} className="mt-1 flex items-center gap-2">
                          <select className="input" value={r.ingredientId} onChange={(e) => setV(k, { recipe: v.recipe.map((x, i) => (i === ri ? { ...x, ingredientId: e.target.value } : x)) })}>
                            {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                          </select>
                          <input className="input w-28" type="number" step="any" value={r.quantity} onChange={(e) => setV(k, { recipe: v.recipe.map((x, i) => (i === ri ? { ...x, quantity: Number(e.target.value) } : x)) })} />
                          <span className="w-10 text-xs">{ing?.unit}</span>
                          <span className="w-16 text-right text-xs text-char-400">Rs {Math.round(cost(r.ingredientId) * r.quantity)}</span>
                          <button type="button" className="text-tomato" onClick={() => setV(k, { recipe: v.recipe.filter((_, i) => i !== ri) })}>✕</button>
                        </div>
                      );
                    })}
                    <button type="button" className="mt-1 text-sm font-bold text-tomato" onClick={() => setV(k, { recipe: [...v.recipe, { ingredientId: ingredients[0]?.id ?? "", quantity: 1 }] })}>+ ingredient</button>
                  </div>
                </div>
              );
            })}
          </div>
          <button type="button" className="btn-ghost btn-sm mt-3" onClick={() => setP({ ...p, variants: [...p.variants, { name: p.kind === "PIZZA" ? "" : "Large", sizeId: "", price: 0, royalty: 0, charity: 0, active: true, recipe: [] }] })}>+ {p.kind === "PIZZA" ? "Size" : "Variant"}</button>
        </section>
        )}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        {p.kind === "PIZZA" && (
          <section className="card p-4">
            <p className="mb-2 font-bold">Recipe toppings (portions)</p>
            <div className="mx-auto h-44 w-44">
              <PizzaArt catalog={catalog} sizeId={p.variants[0]?.sizeId || catalog.sizes[0]?.id} toppings={p.toppings} board={false} />
            </div>
            <div className="mt-2 space-y-1">
              {catalog.toppings.map((t) => {
                const n = p.toppings[t.id] ?? 0;
                return (
                  <div key={t.id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2"><ToppingIcon visual={t.visual} className="h-6 w-6" />{t.name}</span>
                    <span className="flex items-center gap-1">
                      <button type="button" className="h-7 w-7 rounded bg-char-50 font-bold" onClick={() => setP({ ...p, toppings: { ...p.toppings, [t.id]: Math.max(0, n - 1) } })}>−</button>
                      <span className="w-5 text-center font-bold">{n}</span>
                      <button type="button" className="h-7 w-7 rounded bg-char-50 font-bold" onClick={() => setP({ ...p, toppings: { ...p.toppings, [t.id]: Math.min(t.maxPortions, n + 1) } })}>+</button>
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-char-400">Grams per portion for each size are set in Builders & recipes.</p>
          </section>
        )}
        {err && <p className="rounded-lg bg-tomato-50 p-3 text-sm font-bold text-tomato-700">{err}</p>}
        <button
          className="btn-primary w-full"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setErr(null);
              const r = await saveProduct({ ...p, variants: (p.kind === "COMBO" ? p.variants.slice(0, 1).map((v) => ({ ...v, name: "Deal", recipe: [] })) : p.variants).map((v) => ({ ...v, sizeId: v.sizeId || null })), slots: p.kind === "COMBO" ? p.slots : undefined });
              if (!r.ok) return setErr(r.error);
              router.push("/admin/menu");
              router.refresh();
            })
          }
        >
          {pending ? "Saving…" : "Save product"}
        </button>
      </aside>
    </div>
  );
}
