// What the customer's order tracking page shows (server side). The page and its 6-second refresh use the same shape.
import { db } from "./db";
import { orderCode } from "./orders";

export async function loadTrack(id: string) {
  const o = await db.order.findUnique({
    where: { id },
    include: { items: { orderBy: { sortOrder: "asc" } }, zone: true, table: true, review: { select: { rating: true } } },
  });
  if (!o) return null;
  const iso = (d: Date | null) => d?.toISOString() ?? null;
  return {
    id: o.id,
    code: orderCode(o.number),
    status: o.status,
    type: o.type,
    channel: o.channel,
    hasCustomer: !!o.customerId,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod,
    createdAt: o.createdAt.toISOString(),
    confirmedAt: iso(o.confirmedAt),
    preparingAt: iso(o.preparingAt),
    readyAt: iso(o.readyAt),
    pickedUpAt: iso(o.pickedUpAt),
    completedAt: iso(o.completedAt),
    scheduledFor: iso(o.scheduledFor),
    eta: o.zone?.etaMinutes ?? 25,
    table: o.table?.label ?? null,
    subtotal: o.subtotal,
    discount: o.discount,
    discountNote: o.discountNote,
    deliveryFee: o.deliveryFee,
    total: o.total,
    courier: o.courier,
    courierPay: o.courierPay,
    courierFee: o.courierFee,
    // only real https links become a "Track your rider" button
    courierLink: o.courierLink && /^https:\/\/[^\s]+$/i.test(o.courierLink) ? o.courierLink : null,
    cancelReason: o.cancelReason,
    pointsEarned: o.pointsEarned,
    charity: o.charity,
    pointsRedeemed: o.pointsRedeemed,
    rating: o.review?.rating ?? null,
    items: o.items.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, sizeName: i.sizeName, summary: i.summary, lineTotal: i.lineTotal, kind: i.kind, line: (i.config as { line?: unknown }).line ?? null })),
  };
}
export type Track = NonNullable<Awaited<ReturnType<typeof loadTrack>>>;
