import type { Prisma } from "@prisma/client";
import type { KitchenStep } from "./build";
import type { ReceiptStamps } from "./stamps";

export const orderInclude = {
  items: { orderBy: { sortOrder: "asc" } },
  zone: { select: { name: true } },
  table: { select: { label: true } },
  staff: { select: { name: true } },
  rider: { select: { id: true, name: true } },
  customer: { select: { points: true, name: true } },
} satisfies Prisma.OrderInclude;

export type OrderFull = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

/** Lightweight shape used by POS, kitchen, rider screens and printers */
export function toTicket(o: OrderFull) {
  return {
    id: o.id,
    number: o.number,
    channel: o.channel,
    type: o.type,
    status: o.status,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    address: o.address,
    landmark: o.landmark,
    lat: o.lat,
    lng: o.lng,
    zone: o.zone?.name ?? null,
    table: o.table?.label ?? null,
    scheduledFor: o.scheduledFor?.toISOString() ?? null,
    externalRef: o.externalRef,
    subtotal: o.subtotal,
    discount: o.discount,
    discountNote: o.discountNote,
    deliveryFee: o.deliveryFee,
    total: o.total,
    comebackDiscount: o.comebackDiscount,
    courier: o.courier as "PICKME" | "UBER" | null,
    courierPay: o.courierPay as "RIDER" | "BILL" | null,
    courierFee: o.courierFee,
    courierCost: o.courierCost,
    courierLink: o.courierLink,
    distanceKm: o.distanceKm,
    platformFee: o.platformFee,
    platformPayout: o.platformPayout,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    amountTendered: o.amountTendered,
    changeGiven: o.changeGiven,
    note: o.note,
    staff: o.staff?.name ?? null,
    rider: o.rider?.name ?? null,
    riderId: o.rider?.id ?? null,
    pointsBalance: o.customer?.points ?? null,
    pointsEarned: o.pointsEarned,
    pointsRedeemed: o.pointsRedeemed,
    charity: o.charity,
    /** each kitchen section's own progress: { pizza: { start, ready }, bar: { start } } */
    kitchen: (o.kitchen ?? {}) as Record<string, { start?: string; ready?: string }>,
    stamps: null as ReceiptStamps | null, // filled in where the receipt needs it (POS sale, admin reprint)
    createdAt: o.createdAt.toISOString(),
    confirmedAt: o.confirmedAt?.toISOString() ?? null,
    printedAt: o.printedAt?.toISOString() ?? null,
    readyAt: o.readyAt?.toISOString() ?? null,
    pickedUpAt: o.pickedUpAt?.toISOString() ?? null,
    items: o.items.map((i) => ({
      id: i.id,
      name: i.name,
      kind: i.kind,
      sizeName: i.sizeName,
      crustName: i.crustName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      summary: i.summary,
      note: i.note,
      line: (i.config as { line?: unknown })?.line ?? null,
      steps: ((i.config as { steps?: KitchenStep[] | null })?.steps ?? null) as KitchenStep[] | null,
    })),
  };
}
export type Ticket = ReturnType<typeof toTicket>;
