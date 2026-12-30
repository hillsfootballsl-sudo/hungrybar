// Staff app → Fruit check: one photo of one fruit → "good for juice today / tomorrow?", from Google's free
// Gemini image AI (Google AI Studio key: Admin → Settings → Fruit check, or GEMINI_API_KEY on the hosting).
// Uses Gemini's OpenAI-style endpoint. When a model's free limit is used up it moves to the next one.
import { z } from "zod";
import { FRUITS, type Verdict } from "./fruits";
import { getSetting } from "./settings";

// FRUIT_AI_ENDPOINT is only for local tests against a stand-in AI
const ENDPOINT = process.env.FRUIT_AI_ENDPOINT || "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
/** Best eye first; each has its own free limit, so a busy morning moves down the list */
export const FRUIT_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"];

/** A model whose free limit ran out is skipped for a minute (per server), so the next check goes straight to one that works */
const resting = new Map<string, number>();
const modelsToTry = () => {
  const now = Date.now();
  const ready = FRUIT_MODELS.filter((m) => (resting.get(m) ?? 0) < now);
  return ready.length ? ready : FRUIT_MODELS;
};

export async function fruitAiKey(): Promise<{ key: string; source: "env" | "admin" } | null> {
  const env = process.env.GEMINI_API_KEY?.trim();
  if (env) return { key: env, source: "env" };
  const s = await getSetting("fruitAi");
  return s.apiKey ? { key: s.apiKey, source: "admin" } : null;
}

const verdict = z.preprocess((v) => String(v ?? "").toUpperCase(), z.enum(["YES", "MAYBE", "NO"]));
const list = z.preprocess((v) => (Array.isArray(v) ? v : typeof v === "string" && v ? [v] : []), z.array(z.string().trim().max(120)).max(4));
const answerSchema = z.object({
  fruit: z.string().trim().toLowerCase().max(40).catch("other"),
  fruitName: z.string().trim().max(60).catch(""),
  retake: z.string().trim().max(120).nullish().catch(null),
  today: verdict.catch("MAYBE"),
  tomorrow: verdict.catch("MAYBE"),
  score: z.coerce.number().min(0).max(10).catch(5),
  ripeness: z.string().trim().max(30).nullish().catch(null),
  good: list.catch([]),
  bad: list.catch([]),
  tip: z.string().trim().max(200).nullish().catch(null),
  confidence: z.preprocess((v) => String(v ?? "").toUpperCase(), z.enum(["HIGH", "MEDIUM", "LOW"])).catch("MEDIUM"),
});

export interface FruitAnswer {
  fruit: string; // a FRUITS id, "other", or "none" when no single fruit is in the photo
  fruitName: string;
  retake: string | null; // why the photo can't be judged (blurry, dark, two fruits…)
  today: Verdict;
  tomorrow: Verdict;
  score: number;
  ripeness: string | null;
  good: string[];
  bad: string[];
  tip: string | null;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

function systemPrompt() {
  const guide = FRUITS.map(
    (f) => `### ${f.name} (id "${f.id}")\nPerfect for juice TODAY: ${f.today}\nGood for juice TOMORROW: ${f.tomorrow}\nReject: ${f.reject}\nHand check: ${f.hand}`,
  ).join("\n\n");
  return `You check fruit for the fresh juice and mojito bar of Hungry Bar, a restaurant in Dehiwala, Sri Lanka. A staff member at the market points a phone camera at ONE fruit (or one bunch of mint) and needs a fast, honest answer: is it good to buy for juice today, and is it good to buy for juice tomorrow? The owner wants only the best fruit, so be strict: a fruit with a clear fault is NO, and when you can't be sure from the photo, say MAYBE and give the hand check.

Judge only what the photo shows: colour, ripeness, skin, bruises, soft or sunken spots, mould, cracks, wrinkling, the stem or crown. You can't see inside or taste, so never claim sweetness as fact. One side of the fruit is shown; mention when the other side should be checked.

Fruits we buy, and what we want:

${guide}

Answer with JSON only, no other text:
{
  "fruit": one of ${FRUITS.map((f) => `"${f.id}"`).join(", ")}, "other" (another fruit), or "none" (no fruit in the photo),
  "fruitName": short name with the variety if you can tell, e.g. "Mango (TJC)",
  "retake": null, or a short instruction when the photo can't be judged, e.g. "Too dark: move to the light", "Blurry: hold still", "Two fruits: show one", "Too far: bring it closer", "No fruit seen",
  "today": "YES" | "MAYBE" | "NO",
  "tomorrow": "YES" | "MAYBE" | "NO",
  "score": quality 1-10 (10 = perfect juice fruit),
  "ripeness": "unripe" | "almost ripe" | "ripe" | "very ripe" | "overripe",
  "good": up to 3 short plain-English reasons it's good (few words each),
  "bad": up to 3 short plain-English faults you can see (few words each, empty if none),
  "tip": the one hand check that would confirm it, in a short sentence,
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}
"today" YES means ready to juice today. "tomorrow" YES means it will be at its best for juice tomorrow (for fruit that ripens after picking, slightly under-ripe today is often YES for tomorrow and NO for today; an overripe fruit is NO for tomorrow). Use simple English a market buyer understands.`;
}

export class FruitAiError extends Error {
  constructor(
    message: string,
    readonly code: "NO_KEY" | "BAD_KEY" | "LIMIT" | "FAILED",
  ) {
    super(message);
  }
}

/** Judge one photo (a JPEG data URL). `hint` = the fruit the staff picked, if any. */
export async function checkFruit(image: string, hint?: string | null): Promise<{ answer: FruitAnswer; model: string; ms: number }> {
  const k = await fruitAiKey();
  if (!k) throw new FruitAiError("Fruit check isn't switched on yet: the owner adds the free Google AI key in Admin → Settings → Fruit check.", "NO_KEY");
  const hinted = FRUITS.find((f) => f.id === hint);
  const ask = hinted ? `The staff member says this is a ${hinted.name}. Check it.` : "What fruit is this, and is it good for juice?";
  const t0 = Date.now();
  let limited = false;
  let lastError = "";
  for (const model of modelsToTry()) {
    for (const lowThinking of [true, false]) {
      let res: Response;
      try {
        res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${k.key}` },
          body: JSON.stringify({
            model,
            ...(lowThinking ? { reasoning_effort: "low" } : {}),
            temperature: 0.2,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt() },
              { role: "user", content: [{ type: "text", text: ask }, { type: "image_url", image_url: { url: image } }] },
            ],
          }),
          signal: AbortSignal.timeout(25_000),
        });
      } catch (e) {
        lastError = (e as Error).name === "TimeoutError" ? "The AI took too long" : (e as Error).message;
        break; // try the next model
      }
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
        const text = data?.choices?.[0]?.message?.content ?? "";
        const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(json);
        } catch {
          lastError = "The AI's answer couldn't be read";
          break;
        }
        const a = answerSchema.parse(parsed);
        const fruit = a.fruit === "none" || a.fruit === "other" || FRUITS.some((f) => f.id === a.fruit) ? a.fruit : "other";
        return { answer: { ...a, fruit, score: Math.round(a.score), retake: a.retake || null, ripeness: a.ripeness || null, tip: a.tip || null }, model, ms: Date.now() - t0 };
      }
      const body = await res.text().catch(() => "");
      if (res.status === 400 && /api key/i.test(body)) throw new FruitAiError("The Google AI key isn't valid. Check it in Admin → Settings → Fruit check.", "BAD_KEY");
      if (res.status === 401 || res.status === 403) throw new FruitAiError("Google refused the AI key. Check it in Admin → Settings → Fruit check.", "BAD_KEY");
      if (res.status === 400 && lowThinking && /reasoning|thinking/i.test(body)) continue; // this model doesn't take the setting: ask again without it
      if (res.status === 429) {
        limited = true;
        resting.set(model, Date.now() + 60_000);
      }
      lastError = `${res.status} ${body.slice(0, 160)}`;
      break; // limit used up, model not found or busy: try the next model
    }
  }
  if (limited) throw new FruitAiError("Free checks are used up for now. Try again in a minute; if it keeps saying this, today's free allowance is used up.", "LIMIT");
  console.error("fruit check failed:", lastError);
  throw new FruitAiError("The fruit check didn't work this time. Try again.", "FAILED");
}

/** Admin → Settings → Fruit check: a tiny text-only request to see that a key works (the saved one, or a new one before saving) */
export async function testFruitAi(newKey?: string): Promise<string> {
  const k = newKey ? { key: newKey } : await fruitAiKey();
  if (!k) throw new FruitAiError("No key saved yet.", "NO_KEY");
  for (const model of FRUIT_MODELS) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${k.key}` },
      body: JSON.stringify({ model, messages: [{ role: "user", content: "Reply with the word OK." }] }),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return model;
    const body = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403 || (res.status === 400 && /api key/i.test(body))) throw new FruitAiError("Google says this key isn't valid. Copy it again from Google AI Studio.", "BAD_KEY");
  }
  throw new FruitAiError("The key looks fine but Google's AI didn't answer. Try again in a minute.", "FAILED");
}
