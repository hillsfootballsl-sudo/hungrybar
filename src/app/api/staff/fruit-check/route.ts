import { z } from "zod";
import { fail, handle, ok } from "@/lib/api";
import { staffOrNull } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkFruit, FruitAiError } from "@/lib/fruitCheck";
import { FRUITS } from "@/lib/fruits";

const jpeg = (max: number) =>
  z
    .string()
    .max(max, "Photo too large")
    .refine((s) => s.startsWith("data:image/jpeg;base64,"), "Send a JPEG photo");

const schema = z.object({
  image: jpeg(1_600_000), // ~1.1 MB photo for the AI
  thumb: jpeg(160_000).nullish(), // small copy kept with the record
  fruit: z.enum(FRUITS.map((f) => f.id) as [string, ...string[]]).nullish(),
  place: z.string().trim().max(80).nullish(),
  supplierId: z.string().max(40).nullish(),
});

/** Staff app → Fruit check: judge one photo; saved when it shows a fruit that could be judged */
export const POST = handle(async (req: Request) => {
  const s = await staffOrNull();
  if (!s) return fail("Sign in to the staff app again", 401);
  const body = schema.parse(await req.json());
  let r;
  try {
    r = await checkFruit(body.image, body.fruit);
  } catch (e) {
    if (e instanceof FruitAiError) return fail(e.message, e.code === "LIMIT" ? 429 : e.code === "FAILED" ? 502 : 503);
    throw e;
  }
  const a = r.answer;
  if (a.fruit === "none" || a.retake) return ok({ id: null, answer: a, ms: r.ms });
  const supplier = body.supplierId ? await db.supplier.findUnique({ where: { id: body.supplierId }, select: { id: true } }) : null;
  const saved = await db.fruitCheck.create({
    data: {
      staffId: s.sid,
      staffName: s.name,
      fruit: a.fruit,
      fruitName: a.fruitName || FRUITS.find((f) => f.id === a.fruit)?.name || "Fruit",
      today: a.today,
      tomorrow: a.tomorrow,
      score: a.score,
      ripeness: a.ripeness,
      good: a.good,
      bad: a.bad,
      tip: a.tip,
      confidence: a.confidence,
      place: body.place || null,
      supplierId: supplier?.id ?? null,
      photo: body.thumb ? Buffer.from(body.thumb.split(",")[1], "base64") : null,
      model: r.model,
      ms: r.ms,
    },
    select: { id: true },
  });
  return ok({ id: saved.id, answer: a, ms: r.ms });
});
