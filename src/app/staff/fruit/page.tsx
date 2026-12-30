import { redirect } from "next/navigation";
import { FruitCheckClient, type FruitCheckRow } from "@/components/staff/FruitCheckClient";
import { getStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { fruitAiKey } from "@/lib/fruitCheck";
import type { Verdict } from "@/lib/fruits";
import { colomboDateKey, startOfColomboDay } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fruit check" };

/** Staff app → Fruit check: point the phone at a fruit at the market, see if it's good for juice */
export default async function FruitCheckPage() {
  const s = await getStaff();
  const me = s ? await db.staff.findUnique({ where: { id: s.sid }, select: { active: true } }) : null;
  if (!s || !me?.active) redirect("/staff/login?next=/staff/fruit");
  const [key, suppliers, recent] = await Promise.all([
    fruitAiKey(),
    db.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.fruitCheck.findMany({
      where: { staffId: s.sid, createdAt: { gte: startOfColomboDay(colomboDateKey()) } },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { id: true, fruit: true, fruitName: true, today: true, tomorrow: true, score: true, ripeness: true, good: true, bad: true, tip: true, confidence: true, bought: true, createdAt: true },
    }),
  ]);
  const withPhoto = new Set((await db.fruitCheck.findMany({ where: { id: { in: recent.map((r) => r.id) }, photo: { not: null } }, select: { id: true } })).map((r) => r.id));
  const rows: FruitCheckRow[] = recent.map((r) => ({
    id: r.id,
    answer: {
      fruit: r.fruit,
      fruitName: r.fruitName,
      retake: null,
      today: r.today as Verdict,
      tomorrow: r.tomorrow as Verdict,
      score: r.score,
      ripeness: r.ripeness,
      good: r.good,
      bad: r.bad,
      tip: r.tip,
      confidence: (r.confidence as "HIGH" | "MEDIUM" | "LOW") ?? "MEDIUM",
    },
    thumb: withPhoto.has(r.id) ? `/api/staff/fruit-check/${r.id}` : null,
    bought: r.bought,
    at: r.createdAt.toISOString(),
  }));
  return <FruitCheckClient ready={!!key} suppliers={suppliers} recent={rows} />;
}
