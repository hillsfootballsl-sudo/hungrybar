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
