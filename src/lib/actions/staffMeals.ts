"use server";
import { revalidatePath } from "next/cache";
import { MANAGERS, requireStaff } from "../auth";
import { removeStaffMeal } from "../staffMeals";

/** Managers: undo a staff meal recorded by mistake (stock goes back) */
export async function removeMeal(id: string) {
  const s = await requireStaff(MANAGERS);
  try {
    await removeStaffMeal(id, { id: s.sid, name: s.name }, "Recorded by mistake");
    revalidatePath("/admin/staff-meals");
    revalidatePath("/admin/inventory");
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: (e as Error).message || "Failed" };
  }
}
