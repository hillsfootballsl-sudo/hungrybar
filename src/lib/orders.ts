// Server-only order engine: quote → create → status transitions, with stock, sector allocation and Hungry Points.
import type { OrderStatus, Prisma } from "@prisma/client";
import { db } from "./db";
import { loadCatalog } from "./catalog";
import { kitchenSteps } from "./kitchenSteps";
import { addUsage, costLine, loadCostCtx, type Usage } from "./costing";
import { background } from "./background";
import { type CourierId, type CourierPay, type DeliveryOption, deliveryOptions, roadKm } from "./delivery";
import { balance, credit, debit, PointsError } from "./points";
import { atAppPrice, isFreeLine, pointsFor, priceLine, round2 } from "./pricing";
import { getSetting, getStampSettings } from "./settings";
import { sendSms } from "./sms";
import { awardStamp, comebackOffer, type ComebackOffer, reverseStamp, type StampEvent } from "./stamps";
import type { CartLine, ChannelT, OrderTypeT, PaymentMethodT, PricedLine } from "./types";

export class OrderError extends Error {}

export const orderCode = (n: number) => String(1000 + n);

export interface QuoteInput {
  channel: ChannelT;
  type: OrderTypeT;
  lines: CartLine[];
  customerId?: string | null;
  zoneId?: string | null;
  promoCode?: string | null;
  manualDiscount?: { amount: number; note?: string } | null;
  // website delivery by Uber / PickMe (booked by the restaurant)
  courier?: CourierId | null;
  courierPay?: CourierPay | null;
  lat?: number | null;
  lng?: number | null;
}

export interface Quote {
  priced: PricedLine[];
  subtotal: number;
  promoDiscount: number;
  promoError?: string;
  promoCode?: string;
  manualDiscount: number;
  discount: number;
  deliveryFee: number;
  total: number;
  discountNote: string;
  pointsNeeded: number;
  pointsBalance: number | null;
  pointsEarnable: number;
  comebackDiscount: number;
  /** the stamp card's comeback offer for this customer, and why it isn't on this order if it isn't */
  comeback: (ComebackOffer & { applied: boolean; why: "min" | "promo" | "later" | "channel" | null; needed: number }) | null;
  stampEarnable: boolean;
  /** Uber / PickMe tickets: the app's prices and what the app should pay us (before its promotions) */
  app: { markup: number; commission: number; payout: number } | null;
  delivery: {
    options: DeliveryOption[];
    courier: { id: CourierId; name: string; fee: number; km: number; pay: CourierPay } | null;
    needsChoice: boolean; // our riders are off and no Uber/PickMe was chosen yet
    couriersOn: boolean; // Uber/PickMe offered at all (prices need a pin or the area's distance)
    payRider: boolean;
    addToBill: boolean;
    cashOnDelivery: boolean;
  } | null;
}

/** Stamp-card free items: check each voucher belongs to the customer and is unused, and fix the line to its item */
async function resolveVouchers(input: QuoteInput, catalog: Awaited<ReturnType<typeof loadCatalog>>) {
  const ids = input.lines.filter((l) => l.voucherId).map((l) => l.voucherId!);
  if (!ids.length) return input.lines;
  if (!input.customerId) throw new OrderError("Sign in to use your free item");
  if (new Set(ids).size !== ids.length) throw new OrderError("Each free item can only be used once");
  const vs = await db.stampVoucher.findMany({ where: { id: { in: ids }, customerId: input.customerId } });
  const now = new Date();
  return input.lines.map((l) => {
    if (!l.voucherId) return l;
    const v = vs.find((x) => x.id === l.voucherId);
    if (!v || v.status !== "AVAILABLE") throw new OrderError("That free item has already been used");
    if (v.expiresAt && v.expiresAt < now) throw new OrderError(`Your ${v.label} has expired`);
    const kind = catalog.products.find((p) => p.id === v.productId)?.kind === "PIZZA" ? "PIZZA" : "ITEM";
    return { key: l.key, kind, voucherId: v.id, productId: v.productId, variantId: v.variantId ?? undefined, quantity: 1, note: l.note } as CartLine;
  });
}

export async function quoteOrder(input: QuoteInput): Promise<Quote> {
  const catalog = await loadCatalog();
  if (!input.lines?.length) throw new OrderError("Your order is empty");
  const lines = await resolveVouchers(input, catalog);
  // Uber / PickMe tickets are at the app's prices: the menu price plus the markup set in Settings
  const appChannel = input.channel === "UBER" || input.channel === "PICKME" ? input.channel : null;
  const appCfg = appChannel ? await getSetting("orders") : null;
  const markup = appChannel && appCfg ? appCfg.platformMarkup?.[appChannel] ?? 0 : 0;
  const priced = lines.map((l) => {
    const p = priceLine(catalog, l);
    return markup ? atAppPrice(p, markup, appCfg?.platformRoundTo ?? 10) : p;
  });
  const invalid = priced.find((p) => !p.valid);
  if (invalid) throw new OrderError(invalid.error || "An item is unavailable");
  const subtotal = round2(priced.reduce((s, p) => s + p.lineTotal, 0));
  const pointsNeeded = priced.reduce((s, p) => s + p.points, 0);
  const rewards = await getSetting("rewards");

  if (pointsNeeded > 0 && !input.customerId) throw new OrderError("Sign in to use your points");
  if (pointsNeeded > 0 && priced.every((p) => p.points > 0)) throw new OrderError("Add at least one paid item to use a reward");
  if (input.channel === "WEB" && priced.some((p) => p.line.voucherId) && priced.every((p) => isFreeLine(p.line))) throw new OrderError("Add at least one paid item to use your free item");

  let pointsBalance: number | null = null;
  if (input.customerId) {
    pointsBalance = await balance(db, input.customerId);
    if (pointsNeeded > pointsBalance) throw new OrderError(`You need ${pointsNeeded.toLocaleString()} points for these rewards but have ${pointsBalance.toLocaleString()}`);
  }

  // Promo
  let promoDiscount = 0;
  let promoError: string | undefined;
  let promoCode: string | undefined;
  if (input.promoCode?.trim()) {
    const code = input.promoCode.trim().toUpperCase();
    const promo = await db.promo.findUnique({ where: { code } });
    const now = new Date();
    if (!promo || !promo.active) promoError = "That code isn't valid";
    else if (promo.startsAt && promo.startsAt > now) promoError = "That code isn't active yet";
    else if (promo.endsAt && promo.endsAt < now) promoError = "That code has expired";
    else if (promo.maxUses != null && promo.uses >= promo.maxUses) promoError = "That code has been fully used";
    else if (promo.webOnly && !["WEB", "QR"].includes(input.channel)) promoError = "Online-only code";
    else if (subtotal < promo.minOrder) promoError = `Minimum order Rs. ${promo.minOrder} for this code`;
    else {
      promoDiscount = promo.type === "PERCENT" ? (subtotal * promo.value) / 100 : promo.value;
      if (promo.maxDiscount != null) promoDiscount = Math.min(promoDiscount, promo.maxDiscount);
      promoCode = code;
    }
  }

  const manualDiscount = Math.max(0, input.manualDiscount?.amount ?? 0);

  // Stamp card comeback offer: X% off the visit that earns the next stamp, if it's within N days of the last one.
  // Never on top of a promo code (the bigger one wins), and never below the profit floor.
  const stampCfg = await getStampSettings();
  const platform = input.channel === "UBER" || input.channel === "PICKME";
  const stampable = (amount: number) => stampCfg.enabled && stampCfg.levels.length > 0 && !!input.customerId && !platform && (stampCfg.countDelivery || input.type !== "DELIVERY") && amount >= stampCfg.minSpend;
  let comebackDiscount = 0;
  let comeback: Quote["comeback"] = null;
  const offer = platform ? null : await comebackOffer(input.customerId, stampCfg);
  if (offer) {
    let why: NonNullable<Quote["comeback"]>["why"] = null;
    const base = subtotal - manualDiscount;
    const raw = round2(Math.min((subtotal * offer.percent) / 100, offer.max > 0 ? offer.max : Infinity));
    if (!offer.availableNow) why = "later";
    else if (!stampable(base - promoDiscount) && !stampable(base)) why = input.type === "DELIVERY" && !stampCfg.countDelivery ? "channel" : "min";
    else if (promoDiscount >= raw) why = "promo";
    if (!why && raw > 0) {
      // profit floor: what the customer pays must still cover costs + profitFloor%
      const ctx = await loadCostCtx();
      const cost = priced.reduce((sum, p) => {
        const c = costLine(ctx, p.line);
        return sum + c.foodCost + c.packagingCost + c.royalty + c.charity;
      }, 0);
      const floor = Math.min(0.9, Math.max(0, stampCfg.profitFloor / 100));
      const room = Math.max(0, subtotal - manualDiscount - cost / (1 - floor));
      comebackDiscount = round2(Math.min(raw, Math.floor(room)));
      if (promoDiscount > 0 && comebackDiscount <= promoDiscount) {
        // the floor shrank it below the code: keep the code
        comebackDiscount = 0;
        why = "promo";
      } else if (comebackDiscount > 0 && promoDiscount > 0) {
        promoError = `Your ${offer.percent}% comeback offer is bigger, so we used that instead of the code`;
        promoDiscount = 0;
        promoCode = undefined;
      }
    }
    comeback = { ...offer, applied: comebackDiscount > 0, why, needed: why === "min" ? Math.max(0, round2(stampCfg.minSpend - (base - promoDiscount))) : 0 };
  }
  const discount = round2(Math.min(subtotal, promoDiscount + manualDiscount + comebackDiscount));

  let deliveryFee = 0;
  let delivery: Quote["delivery"] = null;
  if (input.type === "DELIVERY" && ["WEB", "QR", "POS"].includes(input.channel)) {
    if (!input.zoneId) throw new OrderError("Choose your delivery area");
    const zone = await db.deliveryZone.findUnique({ where: { id: input.zoneId } });
    if (!zone || !zone.active) throw new OrderError("We don't deliver to that area yet");
    deliveryFee = zone.fee;
    if (input.channel === "WEB") {
      const [dcfg, shop] = await Promise.all([getSetting("delivery"), getSetting("shop")]);
      const km = roadKm(shop, { lat: input.lat, lng: input.lng }, zone.km, dcfg);
      const options = deliveryOptions(dcfg, zone, km);
      let courier: NonNullable<Quote["delivery"]>["courier"] = null;
      if (input.courier) {
        const o = options.find((x) => x.id === input.courier);
        if (!o || o.km == null) throw new OrderError(km == null ? "Pin your location so we can price the Uber / PickMe ride" : `${input.courier === "UBER" ? "Uber" : "PickMe"} delivery isn't available for this address`);
        const pay: CourierPay = input.courierPay === "RIDER" && dcfg.payRider ? "RIDER" : dcfg.addToBill ? "BILL" : "RIDER";
        courier = { id: input.courier, name: o.name, fee: o.fee, km: o.km, pay };
        deliveryFee = pay === "BILL" ? o.fee : 0;
      } else if (!dcfg.ownRiders) deliveryFee = 0;
      delivery = { options, courier, needsChoice: !courier && !dcfg.ownRiders, couriersOn: dcfg.couriers.some((c) => c.enabled), payRider: dcfg.payRider, addToBill: dcfg.addToBill, cashOnDelivery: dcfg.cashOnDelivery };
    }
  }

  const notes: string[] = [];
  if (promoCode) notes.push(`Promo ${promoCode}`);
  if (comebackDiscount) notes.push(`Comeback ${comeback?.percent}%`);
  if (manualDiscount) notes.push(input.manualDiscount?.note || "Manual discount");
  const total = round2(subtotal - discount + deliveryFee);
  const earnable = platform ? 0 : pointsFor(total - deliveryFee, rewards);

  return {
    priced,
    subtotal,
    promoDiscount: round2(promoDiscount),
    promoError,
    promoCode,
    manualDiscount: round2(manualDiscount),
    discount,
    deliveryFee,
    total,
    discountNote: notes.join(" + "),
    pointsNeeded,
    pointsBalance,
    pointsEarnable: earnable,
    comebackDiscount,
    comeback,
    stampEarnable: stampable(total - deliveryFee + comebackDiscount),
    app: appChannel && appCfg ? { markup, commission: appCfg.platformCommission[appChannel] ?? 0, payout: round2(total * (1 - (appCfg.platformCommission[appChannel] ?? 0) / 100)) } : null,
    delivery,
  };
}

export interface CreateOrderInput extends QuoteInput {
  customerName?: string | null;
  customerPhone?: string | null;
  address?: string | null;
  landmark?: string | null;
  lat?: number | null;
  lng?: number | null;
  tableId?: string | null;
  scheduledFor?: Date | null;
  paymentMethod: PaymentMethodT;
  paid?: boolean;
  amountTendered?: number | null;
  note?: string | null;
  staffId?: string | null;
  shiftId?: string | null;
  externalRef?: string | null;
  platformPayout?: number | null; // Uber / PickMe: what the app says we get for this order
  confirm?: boolean; // POS orders are confirmed (and stock deducted) immediately
}

export async function createOrder(input: CreateOrderInput) {
  const quote = await quoteOrder(input);
  if (quote.promoError && input.promoCode && !quote.comeback?.applied) throw new OrderError(quote.promoError);
  if (quote.delivery?.needsChoice) throw new OrderError("Choose Uber or PickMe for the delivery");
  if (quote.delivery?.courier && input.paymentMethod === "CASH" && !quote.delivery.cashOnDelivery) throw new OrderError("Please pay by card for Uber / PickMe delivery");
  const [ctx, catalog] = await Promise.all([loadCostCtx(), loadCatalog()]);
  const orderSettings = await getSetting("orders");
  const stampCfg = await getStampSettings();
  let stampEvent: StampEvent | null = null;

  const usage: Usage = {};
  let food = 0,
    pack = 0,
    royalty = 0,
    charity = 0;
  const items = quote.priced.map((p, i) => {
    const c = costLine(ctx, p.line);
    for (const [id, q] of Object.entries(c.usage)) addUsage(usage, id, q);
    food += c.foodCost;
    pack += c.packagingCost;
    royalty += c.royalty;
    charity += c.charity;
    return {
      kind: p.line.kind,
      productId: p.line.productId ?? null,
      variantId: p.line.variantId ?? null,
      name: isFreeLine(p.line) ? `🎁 ${p.name}` : p.name,
      sizeName: p.sizeName ?? null,
      crustName: p.crustName ?? null,
      quantity: Math.max(1, Math.floor(p.line.quantity)),
      unitPrice: p.unitPrice,
      lineTotal: p.lineTotal,
      // steps: how to make it, kept with the order so screens and tickets never disagree
      config: { line: p.line, usage: c.usage, points: p.points, steps: kitchenSteps(catalog, p.line) } as unknown as Prisma.InputJsonValue,
      summary: p.summary || null,
      note: p.line.note || null,
      foodCost: c.foodCost,
      packagingCost: c.packagingCost,
      royalty: c.royalty,
      charity: c.charity,
      sortOrder: i,
    };
  });

  if (input.type !== "DINE_IN" && orderSettings.bagIngredientId && orderSettings.bagsPerOrder > 0) {
    const bag = ctx.ingredients.get(orderSettings.bagIngredientId);
    if (bag) {
      addUsage(usage, bag.id, orderSettings.bagsPerOrder);
      pack += bag.cost * orderSettings.bagsPerOrder;
    }
  }

  const platformPct = input.channel === "UBER" ? orderSettings.platformCommission.UBER : input.channel === "PICKME" ? orderSettings.platformCommission.PICKME : 0;
  // what the app keeps: the real figure when staff typed the payout, else the usual commission %
  const payout = quote.app && input.platformPayout != null && input.platformPayout >= 0 ? round2(Math.min(input.platformPayout, quote.total)) : null;
  const platformFee = payout != null ? round2(quote.total - payout) : round2((quote.total * platformPct) / 100);
  const profit = round2(quote.total - quote.deliveryFee - food - pack - royalty - charity - platformFee);
  const paid = !!input.paid;
  const confirm = !!input.confirm;

  const order = await db.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        channel: input.channel,
        type: input.type,
        status: confirm ? "CONFIRMED" : "PENDING",
        customerId: input.customerId || null,
        customerName: input.customerName || null,
        customerPhone: input.customerPhone || null,
        address: input.address || null,
        landmark: input.landmark || null,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        zoneId: input.type === "DELIVERY" ? input.zoneId || null : null,
        tableId: input.tableId || null,
        scheduledFor: input.scheduledFor ?? null,
        externalRef: input.externalRef || null,
        subtotal: quote.subtotal,
        discount: quote.discount,
        discountNote: quote.discountNote || null,
        deliveryFee: quote.deliveryFee,
        total: quote.total,
        promoCode: quote.promoCode ?? null,
        comebackDiscount: quote.comebackDiscount,
        courier: quote.delivery?.courier?.id ?? null,
        courierPay: quote.delivery?.courier?.pay ?? null,
        courierFee: quote.delivery?.courier?.fee ?? 0,
        distanceKm: quote.delivery?.courier?.km ?? null,
        pointsRedeemed: quote.pointsNeeded,
        pointsEarned: quote.pointsEarnable,
        paymentMethod: input.paymentMethod,
        paymentStatus: paid ? "PAID" : "UNPAID",
        paidAt: paid ? new Date() : null,
        amountTendered: input.amountTendered ?? null,
        changeGiven: input.amountTendered != null ? round2(Math.max(0, input.amountTendered - quote.total)) : null,
        foodCost: round2(food),
        packagingCost: round2(pack),
        royalty: round2(royalty),
        charity: round2(charity),
        platformFee,
        platformPayout: payout,
        profit,
        usage: usage as Prisma.InputJsonValue,
        note: input.note || null,
        staffId: input.staffId || null,
        shiftId: input.shiftId || null,
        confirmedAt: confirm ? new Date() : null,
        items: { create: items },
      },
    });
    if (quote.promoCode) await tx.promo.update({ where: { code: quote.promoCode }, data: { uses: { increment: 1 } } });
    if (quote.pointsNeeded > 0 && input.customerId) {
      try {
        await debit(tx, input.customerId, quote.pointsNeeded, "REDEEM", { note: `Rewards on order #${orderCode(created.number)}`, orderId: created.id });
      } catch (e) {
        if (e instanceof PointsError) throw new OrderError(e.message);
        throw e;
      }
    }
    for (const p of quote.priced) {
      if (!p.line.voucherId) continue;
      const used = await tx.stampVoucher.updateMany({ where: { id: p.line.voucherId, customerId: input.customerId ?? "", status: "AVAILABLE" }, data: { status: "USED", orderId: created.id, usedAt: new Date() } });
      if (used.count !== 1) throw new OrderError("That free item has already been used");
    }
    if (confirm) await deductStock(tx, created.id, input.staffId ?? null);
    // Paid at the counter = a visit: stamp straight away (online orders get theirs when completed)
    if (paid && input.channel === "POS") stampEvent = await awardStamp(tx, created, stampCfg);
    return created;
  });
  if (stampEvent) background(import("./push").then((m) => m.notifyStamp(stampEvent!, stampCfg.cardName)));

  if (!confirm) {
    await db.notification.create({
      data: {
        type: "NEW_ORDER",
        title: `New ${input.channel === "QR" ? "table" : "online"} order #${orderCode(order.number)}`,
        body: `${input.customerName ?? "Guest"} · Rs. ${quote.total}`,
        link: `/admin/orders/${order.id}`,
      },
    });
    if (orderSettings.autoAcceptWeb && input.paymentMethod !== "PAYHERE") await setOrderStatus(order.id, "CONFIRMED", null);
  }
  await checkLowStock();
  return order;
}

/** Uber / PickMe: type (or clear) what the app really paid for an order. The app's cut and the profit follow it. */
export async function setPlatformPayout(orderId: string, payout: number | null) {
  const o = await db.order.findUnique({ where: { id: orderId } });
  if (!o) throw new OrderError("Order not found");
  if (o.channel !== "UBER" && o.channel !== "PICKME") throw new OrderError("Only Uber / PickMe orders have a payout");
  let fee: number;
  let paid: number | null = null;
  if (payout == null) {
    const cfg = await getSetting("orders");
    fee = round2((o.total * (cfg.platformCommission[o.channel] ?? 0)) / 100);
  } else {
    if (!(payout >= 0)) throw new OrderError("Type the amount the app paid");
    if (payout > o.total) throw new OrderError(`The payout can't be more than the order total (Rs. ${o.total})`);
    paid = round2(payout);
    fee = round2(o.total - paid);
  }
  return db.order.update({ where: { id: orderId }, data: { platformPayout: paid, platformFee: fee, profit: round2(o.profit + o.platformFee - fee) } });
}

type Tx = Prisma.TransactionClient;

export async function deductStock(tx: Tx, orderId: string, staffId: string | null) {
  const o = await tx.order.findUnique({ where: { id: orderId } });
  if (!o || o.stockDeducted) return;
  for (const [ingredientId, qty] of Object.entries((o.usage ?? {}) as Usage)) {
    if (!qty) continue;
    const ing = await tx.ingredient.update({ where: { id: ingredientId }, data: { stock: { decrement: qty } } }).catch(() => null);
    if (!ing) continue;
    await tx.stockMovement.create({ data: { ingredientId, change: -qty, balance: ing.stock, reason: "SALE", orderId, staffId, unitCost: ing.costPerUnit } });
  }
  await tx.order.update({ where: { id: orderId }, data: { stockDeducted: true } });
}

/** Create a LOW_STOCK notification (and owner SMS) for ingredients at/below their alert level, once per dip. */
export async function checkLowStock() {
  const low = await db.$queryRaw<{ id: string; name: string; stock: number; lowStock: number; unit: string }[]>`
    SELECT id, name, stock, "lowStock", unit FROM "Ingredient" WHERE active = true AND "lowStock" > 0 AND stock <= "lowStock"`;
  if (!low.length) return;
  const since = new Date(Date.now() - 12 * 3600 * 1000);
  const recent = await db.notification.findMany({ where: { type: "LOW_STOCK", createdAt: { gte: since } }, select: { link: true } });
  const already = new Set(recent.map((r) => r.link));
  const fresh = low.filter((i) => !already.has(`/admin/inventory#${i.id}`));
  if (!fresh.length) return;
  await db.notification.createMany({
    data: fresh.map((i) => ({ type: "LOW_STOCK", title: `Low stock: ${i.name}`, body: `${Math.max(0, Math.round(i.stock))} ${i.unit} left (alert at ${i.lowStock} ${i.unit})`, link: `/admin/inventory#${i.id}` })),
  });
  const s = await getSetting("orders");
  if (s.ownerAlertPhone) void sendSms(s.ownerAlertPhone, `Hungry Bar low stock: ${fresh.map((i) => `${i.name} ${Math.max(0, Math.round(i.stock))}${i.unit}`).join(", ")}`);
}

const FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "READY", "COMPLETED", "CANCELLED"],
  PREPARING: ["READY", "COMPLETED", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "CANCELLED"],
  COMPLETED: ["CANCELLED"],
  CANCELLED: [],
};

export async function setOrderStatus(orderId: string, to: OrderStatus, staffId: string | null, extra: { reason?: string; riderId?: string | null; markPaid?: boolean } = {}) {
  const rewards = await getSetting("rewards");
  const stampCfg = await getStampSettings();
  let stampEvent: StampEvent | null = null;
  const result = await db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id: orderId } });
    if (!o) throw new OrderError("Order not found");
    if (o.status === to) return o;
    if (!FLOW[o.status].includes(to)) throw new OrderError(`Can't move an order from ${o.status} to ${to}`);
    const now = new Date();
    const data: Prisma.OrderUpdateInput = { status: to };

    if (to !== "CANCELLED" && !o.stockDeducted) await deductStock(tx, o.id, staffId);
    if (to !== "CANCELLED" && !o.confirmedAt) data.confirmedAt = now;
    if (to === "PREPARING") data.preparingAt = now;
    if (to === "READY") data.readyAt = now;
    if (to === "OUT_FOR_DELIVERY") data.pickedUpAt = now;
    if (to === "OUT_FOR_DELIVERY" && extra.riderId) data.rider = { connect: { id: extra.riderId } };
    if (to === "COMPLETED") {
      data.completedAt = now;
      if (o.paymentStatus === "UNPAID" && (extra.markPaid || ["CASH", "CARD", "UBER", "PICKME"].includes(o.paymentMethod))) {
        data.paymentStatus = "PAID";
        data.paidAt = now;
      }
      if (o.customerId && !o.pointsAwarded) {
        const c = await tx.customer.findUniqueOrThrow({ where: { id: o.customerId } });
        await tx.customer.update({ where: { id: o.customerId }, data: { totalOrders: { increment: 1 }, totalSpent: { increment: o.total } } });
        if (rewards.enabled && o.pointsEarned > 0) await credit(tx, o.customerId, o.pointsEarned, "EARN", { note: `Order #${orderCode(o.number)}`, orderId: o.id });
        if (rewards.enabled && c.totalOrders === 0 && rewards.welcomeBonus > 0) await credit(tx, o.customerId, rewards.welcomeBonus, "WELCOME", { note: "Welcome bonus for your first order", orderId: o.id });
        data.pointsAwarded = true;
      }
      if (o.customerId) stampEvent = await awardStamp(tx, o, stampCfg);
    }
    if (to === "CANCELLED") {
      data.cancelledAt = now;
      data.cancelReason = extra.reason || null;
      await undoOrderEffects(tx, o, staffId, stampCfg, "cancelled");
      data.stockDeducted = false;
      data.pointsAwarded = false;
      data.stampAwarded = false;
      if (o.paymentStatus === "PAID") data.paymentStatus = "REFUNDED";
    }
    return tx.order.update({ where: { id: orderId }, data });
  });
  if (to === "CONFIRMED" || to === "PREPARING") await checkLowStock();
  // push to the customer's phone, after the response
  background(import("./push").then((m) => m.notifyOrder(orderId)));
  if (stampEvent) background(import("./push").then((m) => m.notifyStamp(stampEvent!, stampCfg.cardName)));
  return result;
}

type OrderRow = NonNullable<Awaited<ReturnType<typeof db.order.findUnique>>>;

/** Put everything an order changed back: stock, promo uses, points (spent and earned), stamp, free items used */
async function undoOrderEffects(tx: Tx, o: OrderRow, staffId: string | null, stampCfg: Awaited<ReturnType<typeof getStampSettings>>, why: "cancelled" | "deleted") {
  if (o.stockDeducted) {
    for (const [ingredientId, qty] of Object.entries((o.usage ?? {}) as Usage)) {
      const ing = await tx.ingredient.update({ where: { id: ingredientId }, data: { stock: { increment: qty } } }).catch(() => null);
      if (ing) await tx.stockMovement.create({ data: { ingredientId, change: qty, balance: ing.stock, reason: "VOID", orderId: o.id, staffId, note: `Order #${orderCode(o.number)} ${why}` } });
    }
  }
  if (o.promoCode) await tx.promo.update({ where: { code: o.promoCode }, data: { uses: { decrement: 1 } } }).catch(() => null);
  if (o.customerId) {
    if (o.pointsRedeemed > 0) await credit(tx, o.customerId, o.pointsRedeemed, "REVERSAL", { note: `Refund for ${why} order #${orderCode(o.number)}`, orderId: o.id });
    if (o.pointsAwarded) {
      const earned = await tx.pointsTxn.aggregate({ where: { orderId: o.id, reason: { in: ["EARN", "WELCOME"] } }, _sum: { change: true } });
      const take = earned._sum.change ?? 0;
      if (take > 0) await debit(tx, o.customerId, take, "REVERSAL", { note: `Points removed: order #${orderCode(o.number)} ${why}`, orderId: o.id, partial: true });
      await tx.customer.update({ where: { id: o.customerId }, data: { totalOrders: { decrement: 1 }, totalSpent: { decrement: o.total } } });
    }
    await reverseStamp(tx, o, stampCfg);
    await tx.stampVoucher.updateMany({ where: { orderId: o.id, status: "USED" }, data: { status: "AVAILABLE", orderId: null, usedAt: null } });
  }
}

/** Delete an order placed by mistake: undo its stock, points, stamps and free items, then remove it from sales.
 *  A note is left in the admin notifications so the owner can see what was deleted, by whom and why. */
export async function deleteOrder(orderId: string, by: { id: string; name: string }, reason: string) {
  const stampCfg = await getStampSettings();
  const o = await db.order.findUnique({ where: { id: orderId } });
  if (!o) throw new OrderError("Order not found");
  await db.$transaction(async (tx) => {
    const fresh = await tx.order.findUnique({ where: { id: orderId } });
    if (!fresh) throw new OrderError("Order not found");
    // a cancelled order was already undone when it was cancelled
    if (fresh.status !== "CANCELLED") await undoOrderEffects(tx, fresh, by.id, stampCfg, "deleted");
    // a stamp handed over from this order when it was cancelled may still point at it
    await tx.stamp.updateMany({ where: { orderId }, data: { orderId: null } });
    await tx.sectorEntry.deleteMany({ where: { orderId } });
    await tx.notification.deleteMany({ where: { link: `/admin/orders/${orderId}` } });
    await tx.order.delete({ where: { id: orderId } });
    await tx.notification.create({
      data: {
        type: "ORDER_DELETED",
        title: `Order #${orderCode(o.number)} deleted by ${by.name}`,
        body: `${o.channel} · ${o.customerName ?? "Walk-in"} · Rs. ${o.total.toLocaleString()} · ${o.status.toLowerCase()} · Reason: ${reason}`,
        read: false,
      },
    });
  });
  await checkLowStock();
}

/** A POS order paid later (pay-later tab) is a visit too: stamp it once it's paid */
export async function stampPaidVisit(orderId: string) {
  const cfg = await getStampSettings();
  const ev = await db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id: orderId } });
    if (!o || o.channel !== "POS" || o.paymentStatus !== "PAID" || o.status === "CANCELLED") return null;
    return awardStamp(tx, o, cfg);
  });
  if (ev) background(import("./push").then((m) => m.notifyStamp(ev, cfg.cardName)));
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Waiting for confirmation",
  CONFIRMED: "Order confirmed",
  PREPARING: "In the oven",
  READY: "Ready",
  OUT_FOR_DELIVERY: "On the way",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
