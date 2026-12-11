"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "../auth";
import { db } from "../db";
import { CAT_KEYS, catOf, PAID_KEYS } from "../expenseCats";
import { addExpense, ExpenseError, removeExpense, saveBill } from "../expenses";

type Result = { ok: true; note?: string } | { ok: false; error: string };

/** Accounts are the owner's: check the live staff record, not just the login token */
async function owner() {
  const s = await requireStaff(["OWNER"]);
  const me = await db.staff.findUnique({ where: { id: s.sid }, select: { role: true, active: true, name: true } });
  if (!me?.active || me.role !== "OWNER") throw new ExpenseError("Only the owner can change the accounts");
  return { id: s.sid, name: me.name };
}

async function run(fn: () => Promise<string | void>): Promise<Result> {
  try {
    const note = await fn();
    revalidatePath("/admin/expenses");
    revalidatePath("/admin/reports");
    revalidatePath("/admin");
    return { ok: true, ...(note ? { note } : {}) };
  } catch (e) {
    if (e instanceof ExpenseError || e instanceof z.ZodError) return { ok: false, error: e instanceof z.ZodError ? e.issues[0]?.message ?? "Check the form" : e.message };
    console.error(e);
    return { ok: false, error: "Couldn't save. Please try again." };
  }
}

const num = z.coerce.number().finite();
const expenseSchema = z.object({
  category: z.enum(CAT_KEYS),
  amount: num.positive("Type how much was paid").max(100_000_000),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  note: z.string().max(200).nullish(),
  paidFrom: z.enum(PAID_KEYS),
  payeeId: z.string().max(40).nullish(),
  billId: z.string().max(40).nullish(),
  month: z.string().max(7).nullish(),
  repeat: z.boolean().optional(),
  repeatName: z.string().max(60).nullish(),
});

export async function createExpense(v: unknown) {
  return run(async () => {
    const by = await owner();
    const d = expenseSchema.parse(v);
    const payeeId = d.category === "SALARY" ? d.payeeId ?? null : null;
    // "every month": keep it on the monthly bills list too, with this payment as this month's
    let newBill: string | null = null;
    if (d.repeat && !d.billId) {
      const payee = payeeId ? await db.staff.findUnique({ where: { id: payeeId }, select: { name: true } }) : null;
      const bill = await saveBill({
        name: d.repeatName?.trim() || (payee ? `Salary · ${payee.name}` : catOf(d.category).label),
        category: d.category,
        amount: d.amount,
        dueDay: Number(d.day.slice(8)),
        paidFrom: d.paidFrom,
        payeeId,
        active: true,
      });
      newBill = bill.id;
    }
    try {
      await addExpense({ ...d, payeeId, billId: newBill ?? d.billId, month: newBill ? d.day.slice(0, 7) : d.month }, by);
    } catch (e) {
      if (newBill) await db.monthlyBill.delete({ where: { id: newBill } }).catch(() => {});
      throw e;
    }
    if (newBill) return "Saved, and added to the monthly bills";
  });
}

export async function deleteExpense(id: string) {
  return run(async () => {
    await owner();
    const r = await removeExpense(z.string().max(40).parse(id));
    if (r.keptCash) return "Deleted. Its till pay-out is in a closed shift, so it stays there.";
  });
}

const billSchema = z.object({
  id: z.string().max(40).optional(),
  name: z.string().max(60),
  category: z.enum(CAT_KEYS),
  amount: num.min(0).max(100_000_000),
  dueDay: num.min(1).max(31),
  paidFrom: z.enum(PAID_KEYS),
  payeeId: z.string().max(40).nullish(),
  active: z.boolean(),
});

export async function upsertBill(v: unknown) {
  return run(async () => {
    await owner();
    await saveBill(billSchema.parse(v));
  });
}

export async function deleteBill(id: string) {
  return run(async () => {
    await owner();
    // payments already made stay in the accounts; they just stop pointing at the bill
    await db.monthlyBill.delete({ where: { id: z.string().max(40).parse(id) } });
  });
}
