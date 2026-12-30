import { z } from "zod";
import { fail, handle, ok } from "@/lib/api";
import { staffOrNull } from "@/lib/auth";
import { db } from "@/lib/db";

/** Staff app → Fruit check: tick "Bought" on a check made in the last day */
export const PATCH = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const s = await staffOrNull();
  if (!s) return fail("Sign in to the staff app again", 401);
  const { id } = await params;
  const { bought } = z.object({ bought: z.boolean() }).parse(await req.json());
  const r = await db.fruitCheck.updateMany({ where: { id, createdAt: { gte: new Date(Date.now() - 86_400_000) } }, data: { bought } });
  return r.count ? ok({ ok: true }) : fail("That check is too old to change", 404);
});

/** The small photo kept with a check (the staff app's list and Admin → Fruit checks) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await staffOrNull())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const c = await db.fruitCheck.findUnique({ where: { id }, select: { photo: true } });
  if (!c?.photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(c.photo), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=604800, immutable" } });
}
