import { z } from "zod";
import { fail, handle, ok } from "@/lib/api";
import { FRONT, staffOrNull } from "@/lib/auth";
import { OrderError } from "@/lib/orders";
import { linesSchema } from "@/lib/schemas";
import { currentShift } from "@/lib/shift";
import { mealTicket, recordStaffMeal } from "@/lib/staffMeals";

const schema = z.object({
  lines: linesSchema,
  staffId: z.string().min(1, "Pick who is eating").max(40),
  note: z.string().max(200).nullish(),
});

/** POS: record a staff meal (stock comes off, the cost is kept as staff food) */
export const POST = handle(async (req: Request) => {
  const s = await staffOrNull(FRONT);
  if (!s) return fail("Unauthorized", 401);
  const body = schema.parse(await req.json());
  const shift = await currentShift();
  try {
    const meal = await recordStaffMeal({ lines: body.lines, eaterId: body.staffId, note: body.note ?? null, by: { id: s.sid, name: s.name }, shiftId: shift?.id ?? null });
    return ok({ id: meal.id, number: meal.number, staffName: meal.staffName, cost: meal.cost, menuValue: meal.menuValue, ticket: mealTicket(meal) });
  } catch (e) {
    if (e instanceof OrderError) return fail(e.message);
    throw e;
  }
});
