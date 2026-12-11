"use server";
// Kitchen recipe sheets: the kitchen-wide numbers (oven, times, sizes) and each item's own changes.
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MANAGERS, requireStaff } from "../auth";
import { db } from "../db";
import { setSetting } from "../settings";
import { SOP_DEFAULTS } from "../sop";

type Res = { ok: true } | { ok: false; error: string };

async function run(fn: () => Promise<void>): Promise<Res> {
  await requireStaff(MANAGERS);
  try {
    await fn();
    for (const p of ["/admin/sop", "/kitchen", "/kitchen/sop"]) revalidatePath(p);
    return { ok: true };
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Check the form" };
    console.error(e);
    return { ok: false, error: (e as Error).message || "Couldn't save. Please try again." };
  }
}

const text = (max: number) => z.string().trim().max(max);
const optNum = (min: number, max: number) =>
  z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => (v === "" || v === null || v === undefined ? null : Number(v)))
    .refine((v) => v === null || (Number.isFinite(v) && v >= min && v <= max), `Use a number from ${min} to ${max}`);

const settingsSchema = z.object({
  ovenName: text(40).min(1, "Name the oven, e.g. pizza oven"),
  pizzaTemp: z.coerce.number().min(100, "Pizza oven: 100 to 500 °C").max(500, "Pizza oven: 100 to 500 °C"),
  detroitTemp: z.coerce.number().min(100, "Detroit: 100 to 500 °C").max(500, "Detroit: 100 to 500 °C"),
  sidesTemp: z.coerce.number().min(80, "Sides: 80 to 400 °C").max(400, "Sides: 80 to 400 °C"),
  rim: text(20).min(1, "How wide is the edge without sauce? e.g. 2 cm"),
  toastSecs: z.coerce.number().int().min(10).max(900),
  blendSecs: z.coerce.number().int().min(5).max(300),
  sizes: z.record(
    z.string().max(40),
    z.object({ stretch: text(30).optional(), bakeMins: optNum(1, 60), slices: optNum(1, 24) }).transform((x) => ({
      ...(x.stretch ? { stretch: x.stretch } : {}),
      ...(x.bakeMins ? { bakeMins: x.bakeMins } : {}),
      ...(x.slices ? { slices: Math.round(x.slices) } : {}),
    })),
  ),
  hygiene: z.array(text(80)).max(8).transform((a) => a.filter(Boolean)),
});

export async function saveSopSettings(input: unknown) {
  return run(async () => {
    const v = settingsSchema.parse(input);
    await setSetting("sop", { ...SOP_DEFAULTS, ...v });
  });
}

const productSopSchema = z.object({
  mins: optNum(1, 120),
  temp: optNum(50, 500),
  note: text(200).optional().default(""),
  edits: z.record(z.string().max(20), z.object({ text: text(400).optional(), hide: z.boolean().optional() })).default({}),
  extra: z.array(z.object({ after: z.string().max(20), title: text(40), text: text(400).default(""), mins: optNum(1, 120) })).max(8).default([]),
  checks: z.array(text(120)).max(8).default([]),
});

/** Save one item's changes to its sheet; null puts it back to the standard sheet */
export async function saveProductSop(productId: string, input: unknown | null) {
  return run(async () => {
    const id = z.string().min(1).max(40).parse(productId);
    if (input === null) {
      await db.product.update({ where: { id }, data: { sop: Prisma.DbNull } });
      return;
    }
    const v = productSopSchema.parse(input);
    const edits = Object.fromEntries(Object.entries(v.edits).map(([k, e]) => [k, { ...(e.text ? { text: e.text } : {}), ...(e.hide ? { hide: true } : {}) }]).filter(([, e]) => Object.keys(e as object).length));
    const extra = v.extra.filter((x) => x.title);
    for (const x of v.extra) if (!x.title && x.text) throw new Error("Give each added step a short title");
    const checks = v.checks.filter(Boolean);
    const clean = { ...(v.mins ? { mins: v.mins } : {}), ...(v.temp ? { temp: v.temp } : {}), ...(v.note ? { note: v.note } : {}), ...(Object.keys(edits).length ? { edits } : {}), ...(extra.length ? { extra } : {}), ...(checks.length ? { checks } : {}) };
    await db.product.update({ where: { id }, data: { sop: Object.keys(clean).length ? clean : Prisma.DbNull } });
  });
}
