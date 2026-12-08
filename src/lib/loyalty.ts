// Server side of "rewards that never lose money": what the free items really cost, what the schemes gave away
// last month, and the inputs for the worst-case calculator (see loyaltyCalc.ts).
import { db } from "./db";
import { costLine, loadCostCtx } from "./costing";
import type { Econ } from "./loyaltyCalc";
import type { RewardsSettings, StampSettings } from "./settings";
import type { CartLine } from "./types";

/** Menu price and food cost of a free item (a stamp level or a points reward) */
export async function freeItemEconomics(items: { productId: string; variantId: string | null }[]) {
  if (!items.length) return {};
  const ctx = await loadCostCtx();
  const products = await db.product.findMany({ where: { id: { in: items.map((i) => i.productId) } }, select: { id: true, kind: true, variants: { where: { active: true }, orderBy: { price: "asc" }, select: { id: true, price: true } } } });
  const out: Econ["levels"] = {};
  for (const it of items) {
    const p = products.find((x) => x.id === it.productId);
    if (!p) continue;
    const v = p.variants.find((x) => x.id === it.variantId) ?? p.variants[0];
    const line = { key: "calc", kind: p.kind === "PIZZA" ? "PIZZA" : "ITEM", voucherId: "calc", productId: p.id, variantId: v?.id, quantity: 1 } as CartLine;
    const c = costLine(ctx, line);
    out[`${it.productId}:${it.variantId ?? ""}`] = { price: v?.price ?? 0, cost: Math.round(c.foodCost + c.packagingCost + c.royalty + c.charity) };
  }
  return out;
}

export async function loyaltyEcon(stamps: StampSettings, rewards: RewardsSettings): Promise<Econ> {
  const since = new Date(Date.now() - 30 * 86400000);
  const [rewardItems, agg] = await Promise.all([
    db.rewardItem.findMany({ where: { active: true }, select: { productId: true, variantId: true, points: true } }),
    db.order.aggregate({ where: { status: { not: "CANCELLED" }, createdAt: { gte: since }, subtotal: { gt: 0 } }, _sum: { subtotal: true, foodCost: true, packagingCost: true, royalty: true, charity: true } }),
  ]);
  const levels = await freeItemEconomics([...stamps.levels, ...rewardItems.map((r) => ({ productId: r.productId, variantId: r.variantId }))]);
  const s = agg._sum;
  const costPct = s.subtotal ? ((s.foodCost ?? 0) + (s.packagingCost ?? 0) + (s.royalty ?? 0) + (s.charity ?? 0)) / s.subtotal : 0.45;
  // the most generous reward on the points menu: menu value back for every rupee spent
  let pointsBackPct = 0;
  let pointsBackCostPct = 0;
  if (rewards.enabled)
    for (const r of rewardItems) {
      const e = levels[`${r.productId}:${r.variantId ?? ""}`];
      if (!e || r.points <= 0) continue;
      const spend = r.points * rewards.rupeesPerPoint;
      if (e.price / spend > pointsBackPct) {
        pointsBackPct = e.price / spend;
        pointsBackCostPct = e.cost / spend;
      }
    }
  return { levels, costPct: Math.min(0.95, costPct), pointsBackPct, pointsBackCostPct };
}

/** What the rewards schemes actually gave away in the last `days`, against what members spent */
export async function loyaltyHealth(days = 30) {
  const since = new Date(Date.now() - days * 86400000);
  const [members, comeback, free] = await Promise.all([
    db.order.aggregate({ where: { status: { not: "CANCELLED" }, createdAt: { gte: since }, customerId: { not: null } }, _sum: { total: true, deliveryFee: true, profit: true }, _count: true }),
    db.order.aggregate({ where: { status: { not: "CANCELLED" }, createdAt: { gte: since } }, _sum: { comebackDiscount: true } }),
    db.$queryRaw<{ kind: string; n: bigint; cost: number | null }[]>`
      SELECT CASE WHEN i.config->'line'->>'voucherId' IS NOT NULL THEN 'stamp' ELSE 'points' END AS kind,
             SUM(i.quantity) AS n, SUM(i."foodCost" + i."packagingCost" + i.royalty + i.charity) AS cost
      FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      WHERE o.status <> 'CANCELLED' AND o."createdAt" >= ${since}
        AND (i.config->'line'->>'voucherId' IS NOT NULL OR i.config->'line'->>'rewardId' IS NOT NULL)
      GROUP BY 1`,
  ]);
  const sales = (members._sum.total ?? 0) - (members._sum.deliveryFee ?? 0);
  const stamp = free.find((f) => f.kind === "stamp");
  const points = free.find((f) => f.kind === "points");
  const given = {
    comeback: comeback._sum.comebackDiscount ?? 0,
    stampItems: { n: Number(stamp?.n ?? 0), cost: Number(stamp?.cost ?? 0) },
    pointsItems: { n: Number(points?.n ?? 0), cost: Number(points?.cost ?? 0) },
  };
  const total = given.comeback + given.stampItems.cost + given.pointsItems.cost;
  return { memberOrders: members._count, memberSales: sales, memberProfit: members._sum.profit ?? 0, given, total, pct: sales > 0 ? (total / sales) * 100 : 0 };
}
