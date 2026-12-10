// Charity totals: every pizza size and menu item sets aside a fixed sum (deals: the sum of their picks), recorded on the order.
// Only completed orders count. Money actually given is what the owner records in Admin → Sectors & money → Charity.
import { db } from "./db";
import { memo } from "./memo";
import { getSetting } from "./settings";

export async function charityTotals() {
  // fresh within a minute (and never more than two minutes old)
  return memo("charity-totals", 30_000, async () => {
    const [raised, given, settings] = await Promise.all([
      db.order.aggregate({ where: { status: "COMPLETED", charity: { gt: 0 } }, _sum: { charity: true }, _count: { _all: true } }),
      db.sectorEntry.aggregate({ where: { sector: "CHARITY", amount: { gt: 0 } }, _sum: { amount: true }, _count: { _all: true } }),
      getSetting("charity"),
    ]);
    const donations = settings.showDonations
      ? await db.sectorEntry.findMany({ where: { sector: "CHARITY", amount: { gt: 0 } }, orderBy: { date: "desc" }, take: 12, select: { id: true, amount: true, note: true, date: true } })
      : [];
    return {
      raised: Math.round(raised._sum.charity ?? 0),
      orders: raised._count._all,
      given: Math.round(given._sum.amount ?? 0),
      donationsCount: given._count._all,
      donations: donations.map((d) => ({ id: d.id, amount: d.amount, note: d.note, date: d.date.toISOString() })),
    };
  }, 90_000);
}

/** What one customer's completed orders have set aside */
export async function customerCharity(customerId: string) {
  const r = await db.order.aggregate({ where: { customerId, status: "COMPLETED", charity: { gt: 0 } }, _sum: { charity: true }, _count: { _all: true } });
  return { total: Math.round(r._sum.charity ?? 0), orders: r._count._all };
}
