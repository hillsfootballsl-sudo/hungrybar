// Browser-safe: how much of a cart line is set aside for charity (mirrors lib/costing.ts)
import type { CartLine, Catalog } from "./types";

export function lineCharity(cat: Catalog, line: Pick<CartLine, "kind" | "productId" | "variantId" | "sizeId" | "picks" | "quantity">): number {
  const qty = Math.max(1, line.quantity || 1);
  if (line.kind === "PIZZA") return (cat.sizes.find((s) => s.id === line.sizeId)?.charity ?? 0) * qty;
  if (line.kind === "ITEM") {
    const p = cat.products.find((x) => x.id === line.productId);
    return ((p?.variants.find((v) => v.id === line.variantId) ?? p?.variants[0])?.charity ?? 0) * qty;
  }
  let sum = 0;
  for (const pick of line.picks ?? []) {
    const p = cat.products.find((x) => x.id === pick.productId);
    if (p?.kind === "PIZZA") sum += cat.sizes.find((s) => s.id === pick.sizeId)?.charity ?? 0;
    else sum += (p?.variants.find((v) => v.id === pick.variantId) ?? p?.variants[0])?.charity ?? 0;
  }
  return sum * qty;
}

/**
 * The charity rule for products without a fixed amount: a share of the price, to the nearest Rs 5, at least Rs 5.
 * 3.8% is the share the owner's own amounts work out to (Dec 2026): pizzas 1P Rs 50 · 2P Rs 75 · 4P Rs 100,
 * fresh juices Rs 20, subs & sandwiches Rs 20 — Rs 1,325 out of Rs 35,080 of menu prices.
 */
export const CHARITY_PERCENT = 3.8;
export const CHARITY_FIXED: Record<string, number> = { "fresh-juices": 20, "subs-sandwiches": 20 };

export function charityFor(price: number, percent = CHARITY_PERCENT): number {
  if (!(price > 0) || !(percent > 0)) return 0;
  return Math.max(5, Math.round((price * percent) / 100 / 5) * 5);
}

/** What an item of this category and price should give, by the rule in Admin → Settings → Charity programme */
export function itemCharity(price: number, categorySlug: string | undefined, rule: { percent: number; fixed: Record<string, number> }): number {
  const f = categorySlug ? rule.fixed[categorySlug] : undefined;
  if (f != null && f > 0 && price > 0) return f;
  return charityFor(price, rule.percent);
}
