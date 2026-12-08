// The POS claims an accepted online order for printing. Only one device gets it, so it prints once.
import { fail, handle, ok } from "@/lib/api";
import { staffOrNull } from "@/lib/auth";
import { db } from "@/lib/db";

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const s = await staffOrNull();
  if (!s) return fail("Please log in", 401);
  if (!["OWNER", "MANAGER", "CASHIER"].includes(s.role)) return fail("Not allowed", 403);
  const { id } = await ctx.params;
  const r = await db.order.updateMany({ where: { id, printedAt: null, status: { notIn: ["PENDING", "CANCELLED"] } }, data: { printedAt: new Date() } });
  return ok({ claimed: r.count === 1 });
});

