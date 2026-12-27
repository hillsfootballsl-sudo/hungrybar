"use server";
// Start fresh (Admin → Settings → Start fresh): owner only, and only with the words typed in.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "../auth";
import { db } from "../db";
import { CONFIRM_WORDS, FRESH_GROUPS, type FreshGroup } from "../freshGroups";
import { runFreshStart } from "../freshStart";
import { forgetMemo } from "../memo";

const ids = FRESH_GROUPS.map((g) => g.id) as [FreshGroup, ...FreshGroup[]];
const schema = z.object({
  groups: z.array(z.enum(ids)).min(1, "Tick at least one thing to clear"),
  confirm: z.string().refine((s) => s.trim().toUpperCase() === CONFIRM_WORDS, `Type ${CONFIRM_WORDS} to confirm`),
});

export async function startFresh(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const s = await requireStaff(["OWNER"]);
  const me = await db.staff.findUnique({ where: { id: s.sid }, select: { name: true, role: true, active: true } });
  if (!me?.active || me.role !== "OWNER") return { ok: false, error: "Only the owner can do this" };
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form" };
  try {
    await runFreshStart(v.data.groups);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Nothing was cleared: the database said no. Try again in a minute." };
  }
  // one line in the alerts list, so it's clear when the fresh start happened and who did it
  const names = FRESH_GROUPS.filter((g) => v.data.groups.includes(g.id)).map((g) => g.label.toLowerCase());
  await db.notification.create({ data: { type: "SYSTEM", title: "Fresh start", body: `${me.name} cleared ${names.join(", ")}.`, link: "/admin/start-fresh" } });
  forgetMemo();
  revalidatePath("/", "layout");
  return { ok: true };
}
