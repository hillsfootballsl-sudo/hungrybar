import { fail, handle, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { celebrationBonuses, expireAll } from "@/lib/points";

// Called once a day by the Cloudflare scheduled trigger (wrangler.jsonc → worker.mjs). Expires old points, drops birthday bonuses, removes fruit check photos after 90 days.
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return fail("Unauthorized", 401);
  const [expired, bonuses, fruitPhotos] = await Promise.all([
    expireAll(),
    celebrationBonuses(),
    // Fruit check photos are kept 90 days (the verdicts stay)
    db.fruitCheck.updateMany({ where: { createdAt: { lt: new Date(Date.now() - 90 * 86_400_000) }, photo: { not: null } }, data: { photo: null } }).then((r) => r.count),
  ]);
  return ok({ expired, bonuses, fruitPhotos });
});
