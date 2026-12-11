// Running costs: rent, bills, salaries, marketing, the website… Everything the shop spends that isn't stock.
// Stock bought is in Purchases, food thrown away in Wastage and food the team eats in Staff meals; these are the rest.
import { db } from "./db";
import { CAT_KEYS, catOf, EXPENSE_CATS as EXPENSE_CATS_LIST, type ExpenseCat, PAID_KEYS, type PaidFrom } from "./expenseCats";
import { round2 } from "./pricing";
import { currentShift } from "./shift";
import { addDays, colomboDateKey, startOfColomboDay } from "./time";

export * from "./expenseCats";

export const isMonth = (m: string | undefined | null): m is string => !!m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export function shiftMonth(m: string, by: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
export const monthName = (m: string, short = false) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString("en-GB", { month: short ? "short" : "long", year: "numeric", timeZone: "UTC" });
/** noon in Colombo on that day: safely inside the day whatever the time zone maths */
const noonOf = (day: string) => new Date(startOfColomboDay(day).getTime() + 12 * 3600_000);
const monthStart = (m: string) => startOfColomboDay(`${m}-01`);
/** the day of month `m` a bill falls on (31 in February → the last day) */
export function dueDate(m: string, day: number) {
  const last = Number(addDays(`${shiftMonth(m, 1)}-01`, -1).slice(8));
  return `${m}-${String(Math.min(Math.max(1, day), last)).padStart(2, "0")}`;
}

export class ExpenseError extends Error {}

export interface ExpenseInput {
  category: string;
  amount: number;
  day: string; // YYYY-MM-DD it counts on
  note?: string | null;
  paidFrom: string;
  payeeId?: string | null;
  billId?: string | null;
  month?: string | null;
}

export async function addExpense(input: ExpenseInput, by: { id: string; name: string }) {
  const amount = round2(input.amount);
  if (!(amount > 0)) throw new ExpenseError("Type how much was paid");
  if (!CAT_KEYS.includes(input.category as ExpenseCat)) throw new ExpenseError("Choose what it was for");
  if (!PAID_KEYS.includes(input.paidFrom as PaidFrom)) throw new ExpenseError("Choose how it was paid");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day) || input.day > addDays(colomboDateKey(), 31)) throw new ExpenseError("Check the date");
  const payee = input.payeeId ? await db.staff.findUnique({ where: { id: input.payeeId }, select: { id: true, name: true } }) : null;
  const bill = input.billId ? await db.monthlyBill.findUnique({ where: { id: input.billId } }) : null;
  const month = bill ? (isMonth(input.month) ? input.month : input.day.slice(0, 7)) : isMonth(input.month) ? input.month : null;
  if (bill && month) {
    const already = await db.expense.findFirst({ where: { billId: bill.id, month } });
    if (already) throw new ExpenseError(`${bill.name} for ${monthName(month)} is already marked paid`);
  }
  const label = catOf(input.category).label;
  const what = [bill?.name ?? label, payee ? payee.name : null].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ");
  return db.$transaction(async (tx) => {
    let cashMoveId: string | null = null;
    if (input.paidFrom === "DRAWER") {
      // taken from the till: it must show in the open shift's cash count
      const shift = await currentShift();
      if (!shift) throw new ExpenseError("No shift is open on the POS, so it can't come out of the till. Choose “Cash (not from the till)”.");
      const mv = await tx.cashMovement.create({ data: { shiftId: shift.id, type: "OUT", amount, reason: `Expense: ${what}`.slice(0, 120), staffId: by.id } });
      cashMoveId = mv.id;
    }
    return tx.expense.create({
      data: {
        category: input.category,
        amount,
        date: noonOf(input.day),
        month,
        note: input.note?.trim() || null,
        paidFrom: input.paidFrom,
        payeeId: payee?.id ?? null,
        payeeName: payee?.name ?? null,
        billId: bill?.id ?? null,
        cashMoveId,
        byId: by.id,
        byName: by.name,
      },
    });
  });
}

/** Delete an expense typed by mistake. A till pay-out it made goes too while that shift is still open. */
export async function removeExpense(id: string) {
  const e = await db.expense.findUnique({ where: { id } });
  if (!e) throw new ExpenseError("Already deleted");
  let keptCash = false;
  await db.$transaction(async (tx) => {
    if (e.cashMoveId) {
      const mv = await tx.cashMovement.findUnique({ where: { id: e.cashMoveId }, include: { shift: { select: { closedAt: true } } } });
      if (mv && !mv.shift.closedAt) await tx.cashMovement.delete({ where: { id: mv.id } });
      else if (mv) keptCash = true;
    }
    await tx.expense.delete({ where: { id } });
  });
  return { keptCash };
}

export interface BillInput {
  id?: string;
  name: string;
  category: string;
  amount: number;
  dueDay: number;
  paidFrom: string;
  payeeId?: string | null;
  active: boolean;
}

export async function saveBill(b: BillInput) {
  const name = b.name.trim();
  if (!name) throw new ExpenseError("Give the bill a name, e.g. Shop rent");
  if (!CAT_KEYS.includes(b.category as ExpenseCat)) throw new ExpenseError("Choose what it is for");
  if (!PAID_KEYS.includes(b.paidFrom as PaidFrom)) throw new ExpenseError("Choose how it's usually paid");
  const data = {
    name: name.slice(0, 60),
    category: b.category,
    amount: Math.max(0, round2(b.amount || 0)),
    dueDay: Math.min(31, Math.max(1, Math.round(b.dueDay || 1))),
    paidFrom: b.paidFrom,
    payeeId: b.category === "SALARY" ? b.payeeId || null : null,
    active: b.active,
  };
  return b.id ? db.monthlyBill.update({ where: { id: b.id }, data }) : db.monthlyBill.create({ data: { ...data, sortOrder: await db.monthlyBill.count() } });
}

/** Everything Admin → Expenses shows for one month */
export async function expensesMonth(m: string) {
  const start = monthStart(m);
  const end = monthStart(shiftMonth(m, 1));
  const [list, bills, prevTotal, staff] = await Promise.all([
    db.expense.findMany({ where: { date: { gte: start, lt: end } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    db.monthlyBill.findMany({ orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }], include: { payee: { select: { name: true } }, expenses: { where: { month: m }, select: { id: true, amount: true, date: true, paidFrom: true } } } }),
    db.expense.aggregate({ where: { date: { gte: monthStart(shiftMonth(m, -1)), lt: start } }, _sum: { amount: true } }),
    db.staff.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, role: true } }),
  ]);
  const byCat = EXPENSE_CATS_LIST.map((c) => ({ ...c, amount: list.filter((e) => e.category === c.key).reduce((a, e) => a + e.amount, 0), count: list.filter((e) => e.category === c.key).length })).filter((c) => c.count > 0);
  const total = list.reduce((a, e) => a + e.amount, 0);
  const active = bills.filter((b) => b.active);
  const due = active.filter((b) => b.expenses.length === 0);
  return {
    list,
    bills,
    staff,
    byCat,
    total,
    prevTotal: prevTotal._sum.amount ?? 0,
    billsPaid: active.length - due.length,
    billsDue: due.length,
    dueAmount: due.reduce((a, b) => a + b.amount, 0),
  };
}

/** Monthly bills not paid yet this month that are due within `days` days (or late): the owner's dashboard reminder */
export async function billsDueSoon(days = 3) {
  const today = colomboDateKey();
  const m = today.slice(0, 7);
  const bills = await db.monthlyBill.findMany({ where: { active: true, expenses: { none: { month: m } } }, orderBy: { dueDay: "asc" }, select: { id: true, name: true, dueDay: true, amount: true } });
  const soon = addDays(today, days);
  return bills.map((b) => ({ ...b, due: dueDate(m, b.dueDay) })).filter((b) => b.due <= soon).map((b) => ({ ...b, late: b.due < today }));
}
