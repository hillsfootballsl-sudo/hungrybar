// Staff meals: food eaten by the team. Stock comes off exactly like a sale (same recipes and grams);
// no money comes in, so the cost (food + packaging, at cost price) is an expense: "Staff food".
// Kept apart from orders, so sales, order counts and customer numbers are not affected.
import type { Prisma, StaffMeal } from "@prisma/client";
import { loadCatalog } from "./catalog";
import { addUsage, costLine, loadCostCtx, type Usage } from "./costing";
import { db } from "./db";
import { kitchenSteps, type KitchenStep } from "./kitchenSteps";
import { checkLowStock, OrderError } from "./orders";
import type { Ticket } from "./orderView";
import { priceLine, round2 } from "./pricing";
import type { CartLine } from "./types";

export interface MealItem {
  name: string;
  sizeName: string | null;
  crustName: string | null;
  quantity: number;
  summary: string | null;
  note: string | null;
  line: CartLine;
  usage: Usage;
  steps: KitchenStep[] | null;
  menuPrice: number;
  foodCost: number;
  packagingCost: number;
}

export async function recordStaffMeal(input: { lines: CartLine[]; eaterId: string; note?: string | null; by: { id: string; name: string }; shiftId?: string | null }) {
  if (!input.lines.length) throw new OrderError("Add what they're eating first");
  if (input.lines.some((l) => l.voucherId || l.rewardId)) throw new OrderError("Free rewards can't go on a staff meal. Take them off the ticket first.");
  const eater = await db.staff.findUnique({ where: { id: input.eaterId }, select: { id: true, name: true, active: true } });
  if (!eater?.active) throw new OrderError("Pick who is eating");
  const [ctx, catalog] = await Promise.all([loadCostCtx(), loadCatalog()]);
  const priced = input.lines.map((l) => priceLine(catalog, l));
  const bad = priced.find((p) => !p.valid);
  if (bad) throw new OrderError(bad.error || "An item is unavailable");

  const usage: Usage = {};
  let food = 0,
    pack = 0,
    value = 0;
  const items: MealItem[] = priced.map((p) => {
    const c = costLine(ctx, p.line);
    for (const [id, q] of Object.entries(c.usage)) addUsage(usage, id, q);
    food += c.foodCost;
    pack += c.packagingCost;
    value += p.lineTotal;
    return {
      name: p.name,
      sizeName: p.sizeName ?? null,
      crustName: p.crustName ?? null,
      quantity: Math.max(1, Math.floor(p.line.quantity)),
      summary: p.summary || null,
      note: p.line.note || null,
      line: p.line,
      usage: c.usage,
      steps: kitchenSteps(catalog, p.line),
      menuPrice: p.lineTotal,
      foodCost: round2(c.foodCost),
      packagingCost: round2(c.packagingCost),
    };
  });

  const meal = await db.$transaction(async (tx) => {
    const m = await tx.staffMeal.create({
      data: {
        staffId: eater.id,
        staffName: eater.name,
        byId: input.by.id,
        byName: input.by.name,
        shiftId: input.shiftId ?? null,
        items: items as unknown as Prisma.InputJsonValue,
        menuValue: round2(value),
        foodCost: round2(food),
        packagingCost: round2(pack),
        cost: round2(food + pack),
        usage: usage as Prisma.InputJsonValue,
        note: input.note?.trim() || null,
      },
    });
    for (const [ingredientId, qty] of Object.entries(usage)) {
      if (!qty) continue;
      const ing = await tx.ingredient.update({ where: { id: ingredientId }, data: { stock: { decrement: qty } } }).catch(() => null);
      if (!ing) continue;
      await tx.stockMovement.create({
        data: { ingredientId, change: -qty, balance: ing.stock, reason: "STAFF_MEAL", mealId: m.id, staffId: input.by.id, unitCost: ing.costPerUnit, note: `Staff meal #${m.number} · ${eater.name}` },
      });
    }
    return m;
  });
  await checkLowStock();
  return meal;
}

/** Recorded by mistake: put the stock back and leave it out of the totals (the record stays, marked removed). */
export async function removeStaffMeal(id: string, by: { id: string; name: string }, reason: string) {
  await db.$transaction(async (tx) => {
    const m = await tx.staffMeal.findUnique({ where: { id } });
    if (!m) throw new OrderError("Staff meal not found");
    if (m.removedAt) throw new OrderError("Already removed");
    for (const [ingredientId, qty] of Object.entries((m.usage ?? {}) as Usage)) {
      if (!qty) continue;
      const ing = await tx.ingredient.update({ where: { id: ingredientId }, data: { stock: { increment: qty } } }).catch(() => null);
      if (!ing) continue;
      await tx.stockMovement.create({ data: { ingredientId, change: qty, balance: ing.stock, reason: "VOID", mealId: m.id, staffId: by.id, unitCost: ing.costPerUnit, note: `Staff meal #${m.number} removed: ${reason}` } });
    }
    await tx.staffMeal.update({ where: { id }, data: { removedAt: new Date(), removedBy: by.name, removeReason: reason } });
  });
}

/** A kitchen ticket for the meal (printed like an order's KOT, marked STAFF MEAL) */
export function mealTicket(m: StaffMeal): Ticket {
  const at = m.createdAt.toISOString();
  const items = (m.items ?? []) as unknown as MealItem[];
  return {
    id: m.id,
    number: m.number,
    channel: "POS",
    type: "STAFF_MEAL" as unknown as Ticket["type"],
    status: "CONFIRMED",
    customerName: m.staffName,
    customerPhone: null,
    address: null,
    landmark: null,
    lat: null,
    lng: null,
    zone: null,
    table: null,
    scheduledFor: null,
    externalRef: null,
    subtotal: m.menuValue,
    discount: m.menuValue,
    discountNote: "Staff meal",
    deliveryFee: 0,
    total: 0,
    comebackDiscount: 0,
    courier: null,
    courierPay: null,
    courierFee: 0,
    courierCost: null,
    platformFee: 0,
    platformPayout: null,
    courierLink: null,
    distanceKm: null,
    paymentMethod: "CASH",
    paymentStatus: "PAID",
    amountTendered: null,
    changeGiven: null,
    note: m.note,
    staff: m.byName,
    rider: null,
    riderId: null,
    pointsBalance: null,
    pointsEarned: 0,
    pointsRedeemed: 0,
    charity: 0,
    kitchen: {},
    stamps: null,
    createdAt: at,
    confirmedAt: at,
    printedAt: null,
    readyAt: null,
    pickedUpAt: null,
    items: items.map((i, n) => ({
      id: `${m.id}-${n}`,
      name: i.name,
      kind: i.line.kind,
      sizeName: i.sizeName,
      crustName: i.crustName,
      quantity: i.quantity,
      unitPrice: i.quantity ? round2(i.menuPrice / i.quantity) : i.menuPrice,
      lineTotal: i.menuPrice,
      summary: i.summary,
      note: i.note,
      line: i.line,
      steps: i.steps,
    })),
  };
}

/** Staff meals in a date range, with totals per person (admin page) */
export async function mealsBetween(start: Date, end: Date) {
  const meals = await db.staffMeal.findMany({ where: { createdAt: { gte: start, lt: end } }, orderBy: { createdAt: "desc" }, take: 1000 });
  const live = meals.filter((m) => !m.removedAt);
  const people = new Map<string, { name: string; meals: number; items: number; cost: number; value: number }>();
  for (const m of live) {
    const k = m.staffId ?? m.staffName;
    const p = people.get(k) ?? { name: m.staffName, meals: 0, items: 0, cost: 0, value: 0 };
    p.meals += 1;
    p.items += ((m.items ?? []) as unknown as MealItem[]).reduce((s, i) => s + i.quantity, 0);
    p.cost += m.cost;
    p.value += m.menuValue;
    people.set(k, p);
  }
  return {
    meals,
    totals: { meals: live.length, cost: round2(live.reduce((s, m) => s + m.cost, 0)), food: round2(live.reduce((s, m) => s + m.foodCost, 0)), packaging: round2(live.reduce((s, m) => s + m.packagingCost, 0)), value: round2(live.reduce((s, m) => s + m.menuValue, 0)) },
    people: [...people.values()].sort((a, b) => b.cost - a.cost),
  };
}
