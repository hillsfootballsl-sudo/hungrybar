// Admin → Settings → Start fresh (owner only): clears sales, stock and other day-to-day records so the
// shop can start again from zero, keeping the set-up: menu, recipes, stock items, suppliers, staff,
// settings, delivery zones, tables, promo codes, banners and the monthly bill list.
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import type { FreshGroup } from "./freshGroups";

/** How many records each group would clear right now */
export async function freshCounts(): Promise<Record<FreshGroup, { n: number; detail: string }>> {
  const [orders, sectors, alerts, shifts, cash, movements, purchases, inStock, meals, expenses, points, stamps, vouchers, customers] = await Promise.all([
    db.order.count(),
    db.sectorEntry.count(),
    db.notification.count(),
    db.shift.count(),
    db.cashMovement.count(),
    db.stockMovement.count(),
    db.purchase.count(),
    db.ingredient.count({ where: { stock: { not: 0 } } }),
    db.staffMeal.count(),
    db.expense.count(),
    db.pointsTxn.count(),
    db.stamp.count(),
    db.stampVoucher.count(),
    db.customer.count(),
  ]);
  const n = (x: number, one: string, many = `${one}s`) => `${x.toLocaleString("en-US")} ${x === 1 ? one : many}`;
  return {
    SALES: { n: orders + sectors + alerts, detail: `${n(orders, "order")}, ${n(sectors, "sector entry", "sector entries")}, ${n(alerts, "alert")}` },
    TILL: { n: shifts + cash, detail: `${n(shifts, "shift")}, ${n(cash, "cash in/out")}` },
    STOCK: { n: movements + purchases + inStock, detail: `${n(inStock, "item")} with stock, ${n(movements, "stock change")}, ${n(purchases, "purchase")}` },
    MEALS: { n: meals, detail: n(meals, "staff meal") },
    EXPENSES: { n: expenses, detail: n(expenses, "expense") },
    REWARDS: { n: points + stamps + vouchers, detail: `${n(points, "points entry", "points entries")}, ${n(stamps, "stamp")}, ${n(vouchers, "voucher")}` },
    CUSTOMERS: { n: customers, detail: n(customers, "customer") },
  };
}

/** Everything Start fresh can clear, as one JSON file (downloaded before clearing). No PINs or login codes. */
export async function freshBackup() {
  const [orders, sectorEntries, notifications, shifts, stockItems, stockMovements, purchases, staffMeals, expenses, customers] = await Promise.all([
    db.order.findMany({ orderBy: { createdAt: "asc" }, include: { items: true, review: true } }),
    db.sectorEntry.findMany({ orderBy: { date: "asc" } }),
    db.notification.findMany({ orderBy: { createdAt: "asc" } }),
    db.shift.findMany({ orderBy: { openedAt: "asc" }, include: { movements: true, staff: { select: { name: true } } } }),
    db.ingredient.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, unit: true, category: true, stock: true, lowStock: true, costPerUnit: true } }),
    db.stockMovement.findMany({ orderBy: { createdAt: "asc" } }),
    db.purchase.findMany({ orderBy: { date: "asc" }, include: { items: true, supplier: { select: { name: true } } } }),
    db.staffMeal.findMany({ orderBy: { createdAt: "asc" } }),
    db.expense.findMany({ orderBy: { date: "asc" } }),
    db.customer.findMany({ orderBy: { createdAt: "asc" }, include: { pointsTxns: true, stamps: true, vouchers: true } }),
  ]);
  return { exportedAt: new Date().toISOString(), orders, sectorEntries, notifications, shifts, stockItems, stockMovements, purchases, staffMeals, expenses, customers };
}

/** Clears the chosen groups in one go: all of them or nothing */
export async function runFreshStart(groups: FreshGroup[]) {
  const on = new Set(groups);
  const ops: Prisma.PrismaPromise<unknown>[] = [];
  if (on.has("SALES")) {
    ops.push(
      db.review.deleteMany({}),
      db.orderItem.deleteMany({}),
      db.order.deleteMany({}),
      db.sectorEntry.deleteMany({}),
      db.notification.deleteMany({}),
      db.promo.updateMany({ data: { uses: 0 } }),
      db.customer.updateMany({ data: { totalOrders: 0, totalSpent: 0 } }),
      db.$executeRawUnsafe(`ALTER SEQUENCE "Order_number_seq" RESTART WITH 1`),
    );
  }
  if (on.has("TILL")) ops.push(db.cashMovement.deleteMany({}), db.shift.deleteMany({}));
  if (on.has("STOCK")) ops.push(db.purchaseItem.deleteMany({}), db.purchase.deleteMany({}), db.stockMovement.deleteMany({}), db.ingredient.updateMany({ data: { stock: 0 } }));
  if (on.has("MEALS")) ops.push(db.staffMeal.deleteMany({}), db.$executeRawUnsafe(`ALTER SEQUENCE "StaffMeal_number_seq" RESTART WITH 1`));
  if (on.has("EXPENSES")) ops.push(db.expense.deleteMany({}));
  if (on.has("REWARDS") || on.has("CUSTOMERS")) {
    ops.push(
      db.pointsTxn.deleteMany({}),
      db.stampVoucher.deleteMany({}),
      db.stamp.deleteMany({}),
      db.customer.updateMany({ data: { points: 0, stampProgress: 0, stampCards: 0, lastBirthdayBonusYear: null } }),
    );
  }
  if (on.has("CUSTOMERS")) ops.push(db.otpCode.deleteMany({}), db.customer.deleteMany({}));
  if (!ops.length) return;
  await db.$transaction(ops);
}
