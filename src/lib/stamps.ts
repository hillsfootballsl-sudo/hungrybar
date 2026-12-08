// Stamp card: one stamp per visit-day (any completed order, or a POS sale paid at the counter),
// `perCard` stamps fill a card, and each completed card gives a free item (a voucher) for its level.
// Customer.stampProgress / stampCards cache the card state; Stamp rows are the history.
import type { Prisma, PrismaClient } from "@prisma/client";
import { db } from "./db";
import { getStampSettings, type StampSettings } from "./settings";
import { addDays, colomboDateKey, startOfColomboDay } from "./time";

type Tx = PrismaClient | Prisma.TransactionClient;

/** Level (1-based) of the n-th card a customer fills */
export function levelForCard(card: number, cfg: Pick<StampSettings, "levels" | "afterLast">) {
  const n = cfg.levels.length;
  if (n === 0) return 1;
  return cfg.afterLast === "stay" ? Math.min(card, n) : ((card - 1) % n) + 1;
}

export interface StampOrder {
  id: string;
  customerId: string | null;
  channel: string;
  type: string;
  total: number;
  deliveryFee: number;
  createdAt: Date;
  stampAwarded: boolean;
  comebackDiscount?: number;
}

export interface StampEvent {
  customerId: string;
  stamped: boolean;
  progress: number;
  perCard: number;
  vouchers: { id: string; label: string }[];
}

export function earnsStamp(o: Omit<StampOrder, "id" | "createdAt" | "stampAwarded">, cfg: StampSettings) {
  if (!cfg.enabled || !o.customerId || cfg.levels.length === 0) return false;
  if (o.channel === "UBER" || o.channel === "PICKME") return false;
  if (!cfg.countDelivery && o.type === "DELIVERY") return false;
  // the comeback discount doesn't count against the minimum bill: the visit it rewards still earns its stamp
  return o.total - o.deliveryFee + (o.comebackDiscount ?? 0) >= cfg.minSpend;
}

export interface ComebackOffer {
  percent: number;
  max: number;
  minSpend: number;
  lastVisit: string; // YYYY-MM-DD of the last stamp
  until: string; // YYYY-MM-DD: last day the offer can be used
  availableNow: boolean; // false when already stamped today (it starts tomorrow) or a discounted order is already waiting today
}

/** "Come back within N days of your last stamp and get X% off the visit that earns your next stamp" */
export async function comebackOffer(customerId: string | null | undefined, cfg: StampSettings, now = new Date(), tx: Tx = db): Promise<ComebackOffer | null> {
  if (!customerId || !cfg.enabled || !cfg.comebackEnabled || cfg.comebackPercent <= 0 || cfg.levels.length === 0) return null;
  const last = await tx.stamp.findFirst({ where: { customerId }, orderBy: { createdAt: "desc" }, select: { day: true, createdAt: true } });
  if (!last) return null;
  const today = colomboDateKey(now);
  const lastVisit = last.day ?? colomboDateKey(last.createdAt);
  const until = addDays(lastVisit, cfg.comebackDays);
  if (today > until) return null;
  let availableNow = lastVisit < today;
  if (availableNow) {
    const waiting = await tx.order.count({ where: { customerId, comebackDiscount: { gt: 0 }, status: { not: "CANCELLED" }, createdAt: { gte: startOfColomboDay(today) } } });
    if (waiting) availableNow = false;
  }
  return { percent: cfg.comebackPercent, max: cfg.comebackMax, minSpend: cfg.minSpend, lastVisit, until, availableNow };
}

async function addOne(tx: Tx, customerId: string, cfg: StampSettings, sourceOrderId: string | null): Promise<StampEvent> {
  const c = await tx.customer.update({ where: { id: customerId }, data: { stampProgress: { increment: 1 } }, select: { stampProgress: true, stampCards: true } });
  let progress = c.stampProgress;
  let cards = c.stampCards;
  const vouchers: { id: string; label: string }[] = [];
  const perCard = Math.max(1, cfg.perCard);
  while (progress >= perCard) {
    progress -= perCard;
    cards += 1;
    const level = levelForCard(cards, cfg);
    const lv = cfg.levels[level - 1];
    if (!lv) break;
    const v = await tx.stampVoucher.create({
      data: { customerId, card: cards, level, label: lv.label, productId: lv.productId, variantId: lv.variantId, sourceOrderId, expiresAt: cfg.validDays > 0 ? new Date(Date.now() + cfg.validDays * 86400000) : null },
    });
    vouchers.push({ id: v.id, label: v.label });
  }
  if (vouchers.length) await tx.customer.update({ where: { id: customerId }, data: { stampProgress: progress, stampCards: cards } });
  return { customerId, stamped: true, progress, perCard, vouchers };
}

/** Take one stamp off the card. If that un-completes the last card and its free item is unused, the free item goes too. */
async function removeOne(tx: Tx, customerId: string, cfg: StampSettings) {
  const c = await tx.customer.findUniqueOrThrow({ where: { id: customerId }, select: { stampProgress: true, stampCards: true } });
  if (c.stampProgress > 0) {
    await tx.customer.update({ where: { id: customerId }, data: { stampProgress: c.stampProgress - 1 } });
    return;
  }
  if (c.stampCards === 0) return;
  const v = await tx.stampVoucher.findFirst({ where: { customerId, card: c.stampCards, status: "AVAILABLE" } });
  if (!v) return; // already used: they keep it, the card just doesn't go negative
  await tx.stampVoucher.delete({ where: { id: v.id } });
  await tx.customer.update({ where: { id: customerId }, data: { stampCards: c.stampCards - 1, stampProgress: Math.max(0, cfg.perCard - 1) } });
}

/** Stamp the order's customer for that day (at most once a day). Null when nothing happened. */
export async function awardStamp(tx: Tx, o: StampOrder, cfg: StampSettings): Promise<StampEvent | null> {
  if (o.stampAwarded || !earnsStamp(o, cfg)) return null;
  const day = colomboDateKey(o.createdAt);
  const r = await tx.stamp.createMany({ data: [{ customerId: o.customerId!, day, orderId: o.id }], skipDuplicates: true });
  if (r.count === 0) return null; // already stamped today
  await tx.order.update({ where: { id: o.id }, data: { stampAwarded: true } });
  return addOne(tx, o.customerId!, cfg, o.id);
}

/** Order cancelled: remove its stamp and hand the day's stamp to another visit that day, if there is one */
export async function reverseStamp(tx: Tx, o: { id: string; customerId: string | null; createdAt: Date }, cfg: StampSettings) {
  if (!o.customerId) return;
  const stamp = await tx.stamp.findFirst({ where: { orderId: o.id } });
  if (!stamp) return;
  await tx.stamp.delete({ where: { id: stamp.id } });
  await tx.order.update({ where: { id: o.id }, data: { stampAwarded: false } });
  await removeOne(tx, o.customerId, cfg);
  const day = colomboDateKey(o.createdAt);
  const other = await tx.order.findFirst({
    where: {
      customerId: o.customerId,
      id: { not: o.id },
      stampAwarded: false,
      status: { not: "CANCELLED" },
      createdAt: { gte: startOfColomboDay(day), lt: startOfColomboDay(addDays(day, 1)) },
      OR: [{ status: "COMPLETED" }, { channel: "POS", paymentStatus: "PAID" }],
    },
  });
  if (other) await awardStamp(tx, other, cfg);
}

/** Add or take away stamps by hand (admin) */
export async function adjustStamps(customerId: string, delta: number, note: string) {
  const cfg = await getStampSettings();
  return db.$transaction(async (tx) => {
    for (let i = 0; i < delta; i++) {
      await tx.stamp.create({ data: { customerId, day: null, note } });
      await addOne(tx, customerId, cfg, null);
    }
    for (let i = 0; i < -delta; i++) {
      const last = await tx.stamp.findFirst({ where: { customerId }, orderBy: { createdAt: "desc" } });
      if (last) await tx.stamp.delete({ where: { id: last.id } });
      await removeOne(tx, customerId, cfg);
    }
  });
}

export interface VoucherView {
  id: string;
  label: string;
  level: number;
  productId: string;
  variantId: string | null;
  kind: "PIZZA" | "ITEM";
  expiresAt: string | null;
}

export interface StampState {
  enabled: boolean;
  cardName: string;
  perCard: number;
  minSpend: number;
  levels: { level: number; label: string }[];
  restart: boolean;
  progress: number; // stamps on the current card
  cards: number; // cards completed
  level: number; // level of the current card
  nextReward: string | null;
  stampedToday: boolean;
  dates: string[]; // when each stamp on the current card was given (ISO)
  vouchers: VoucherView[];
  comeback: ComebackOffer | null;
  comebackRule: { percent: number; days: number; max: number } | null; // the rule, for "how it works"
}

/** Everything a customer's stamp card screen needs */
export async function stampState(customerId: string | null, cfgIn?: StampSettings): Promise<StampState> {
  const cfg = cfgIn ?? (await getStampSettings());
  const base = {
    enabled: cfg.enabled && cfg.levels.length > 0,
    cardName: cfg.cardName,
    perCard: cfg.perCard,
    minSpend: cfg.minSpend,
    levels: cfg.levels.map((l, i) => ({ level: i + 1, label: l.label })),
    restart: cfg.afterLast === "restart",
    comebackRule: cfg.comebackEnabled && cfg.comebackPercent > 0 ? { percent: cfg.comebackPercent, days: cfg.comebackDays, max: cfg.comebackMax } : null,
  };
  if (!customerId) return { ...base, progress: 0, cards: 0, level: 1, nextReward: cfg.levels[0]?.label ?? null, stampedToday: false, dates: [], vouchers: [], comeback: null };
  const now = new Date();
  const [c, today, vouchers] = await Promise.all([
    db.customer.findUnique({ where: { id: customerId }, select: { stampProgress: true, stampCards: true } }),
    db.stamp.findFirst({ where: { customerId, day: colomboDateKey(now) }, select: { id: true } }),
    db.stampVoucher.findMany({ where: { customerId, status: "AVAILABLE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, orderBy: { createdAt: "asc" } }),
  ]);
  const progress = Math.min(c?.stampProgress ?? 0, cfg.perCard);
  const cards = c?.stampCards ?? 0;
  const level = levelForCard(cards + 1, cfg);
  const [recent, products, comeback] = await Promise.all([
    progress > 0 ? db.stamp.findMany({ where: { customerId }, orderBy: { createdAt: "desc" }, take: progress, select: { day: true, createdAt: true } }) : Promise.resolve([]),
    vouchers.length ? db.product.findMany({ where: { id: { in: vouchers.map((v) => v.productId) } }, select: { id: true, kind: true } }) : Promise.resolve([]),
    comebackOffer(customerId, cfg, now),
  ]);
  return {
    ...base,
    progress,
    cards,
    level,
    nextReward: cfg.levels[level - 1]?.label ?? null,
    stampedToday: !!today,
    // the visit day (Colombo date) of each stamp; hand-added stamps use the day they were added
    dates: recent.map((s) => (s.day ? `${s.day}T12:00:00+05:30` : s.createdAt.toISOString())).reverse(),
    vouchers: vouchers.map((v) => ({
      id: v.id,
      label: v.label,
      level: v.level,
      productId: v.productId,
      variantId: v.variantId,
      kind: products.find((p) => p.id === v.productId)?.kind === "PIZZA" ? "PIZZA" : "ITEM",
      expiresAt: v.expiresAt?.toISOString() ?? null,
    })),
    comeback,
  };
}

/** Short version for the printed receipt */
export interface ReceiptStamps {
  name: string;
  have: number;
  of: number;
  next: string | null;
  earned: string[]; // free items this order unlocked
}

export async function receiptStamps(customerId: string | null, orderId: string): Promise<ReceiptStamps | null> {
  if (!customerId) return null;
  const s = await stampState(customerId);
  if (!s.enabled) return null;
  const earned = await db.stampVoucher.findMany({ where: { sourceOrderId: orderId }, select: { label: true } });
  return { name: s.cardName, have: s.progress, of: s.perCard, next: s.nextReward, earned: earned.map((e) => e.label) };
}
