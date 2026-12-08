// Worst-case maths for the loyalty schemes together (points + stamp card + comeback discount).
// Pure, so the admin form can recalculate as the owner types.

export interface Econ {
  levels: Record<string, { price: number; cost: number }>; // "productId:variantId" → menu price and food cost of the free item
  costPct: number; // average food+packaging+royalty+charity as a share of the menu price (last 30 days), e.g. 0.45
  pointsBackPct: number; // best rewards-menu deal: menu value back per rupee spent, e.g. 0.099
  pointsBackCostPct: number; // same at food cost
}

export interface WorstCase {
  spendPerCard: number; // what the regular pays over one card, before discounts
  discounts: number; // comeback discounts over the card (real money)
  freeItem: { label: string; price: number; cost: number } | null; // most expensive level
  points: { value: number; cost: number }; // free food they can buy with the points from one card
  givePct: number; // everything they get back, at menu prices, as % of spend
  costPct: number; // what it really costs you, as % of spend
  profitPct: number; // profit left on that regular, as % of spend
}

export function worstCase(
  rules: { perCard: number; minSpend: number; comebackEnabled: boolean; comebackPercent: number; comebackMax: number; levels: { label: string; productId: string; variantId: string | null }[] },
  econ: Econ,
  billOverride?: number,
): WorstCase {
  const bill = Math.max(1, billOverride ?? (rules.minSpend || 1000));
  const n = Math.max(1, rules.perCard);
  const spend = n * bill;
  const perVisit = rules.comebackEnabled ? Math.min((bill * rules.comebackPercent) / 100, rules.comebackMax > 0 ? rules.comebackMax : Infinity) : 0;
  const discounts = n * perVisit;
  const items = rules.levels.map((l) => ({ label: l.label, ...(econ.levels[`${l.productId}:${l.variantId ?? ""}`] ?? econ.levels[`${l.productId}:`] ?? { price: 0, cost: 0 }) }));
  const freeItem = items.sort((a, b) => b.price - a.price)[0] ?? null;
  const paid = spend - discounts;
  const points = { value: paid * econ.pointsBackPct, cost: paid * econ.pointsBackCostPct };
  const give = discounts + (freeItem?.price ?? 0) + points.value;
  const cost = discounts + (freeItem?.cost ?? 0) + points.cost;
  const profit = spend - discounts - spend * econ.costPct - (freeItem?.cost ?? 0) - points.cost;
  const pct = (x: number) => Math.round((x / spend) * 1000) / 10;
  return { spendPerCard: spend, discounts, freeItem, points, givePct: pct(give), costPct: pct(cost), profitPct: pct(profit) };
}
