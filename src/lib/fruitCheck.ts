// Staff app → Fruit check: one photo of one fruit → "good for juice today / tomorrow?", from Google's free
// Gemini image AI (Google AI Studio key: Admin → Settings → Fruit check, or GEMINI_API_KEY on the hosting).
// Uses Gemini's own API (the key goes in x-goog-api-key, which works for both AIza… and AQ.… keys).
// When a model is busy or its free limit is used up it moves to the next one.
import { z } from "zod";
import { FRUITS, type Verdict } from "./fruits";
import { getSetting } from "./settings";

// FRUIT_AI_ENDPOINT is only for local tests against a stand-in AI
const API = process.env.FRUIT_AI_ENDPOINT || "https://generativelanguage.googleapis.com/v1beta";
/** Fast ones first (1-2 s on the free plan; the bigger Flash models took 10-15 s or were busy in Dec 2026). Each has its own
 * free limit, so a busy morning moves down the list. The "latest" names keep working when Google retires a version. */
export const FRUIT_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-flash-latest"];
const PER_MODEL_MS = 25_000;
const TOTAL_MS = 40_000;

interface GeminiReply {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  modelVersion?: string;
}

/** One request to Gemini's generateContent; returns the answer text, or the error status and body */
async function gemini(key: string, model: string, body: object, ms: number) {
  const res = await fetch(`${API}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
  if (!res.ok) return { ok: false as const, status: res.status, error: await res.text().catch(() => "") };
  const d = (await res.json().catch(() => null)) as GeminiReply | null;
  const text = (d?.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join("");
  return { ok: true as const, status: res.status, text, version: d?.modelVersion ?? model };
}
const badKey = (status: number, body: string) => status === 401 || status === 403 || (status === 400 && /api key/i.test(body));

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

First make sure the photo shows a REAL fruit in front of the camera. If it is a drawing, cartoon, toy or plastic fruit, or a photo of a screen, poster or printed picture, answer "fruit": "none" and "retake": "Show a real fruit".

Judge only what the photo shows: colour, ripeness, skin, bruises, soft or sunken spots, mould, cracks, wrinkling, the stem or crown. A warm colour alone does not mean ripe: look for dull, dark, bronze or brown skin, wrinkles, bruises and spots, which mean old or overripe. You can't see inside or taste, so never claim sweetness as fact. One side of the fruit is shown; mention when the other side should be checked.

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
  const parts = [{ text: ask }, { inline_data: { mime_type: "image/jpeg", data: image.slice(image.indexOf(",") + 1) } }];
  for (const model of modelsToTry()) {
    const left = TOTAL_MS - (Date.now() - t0);
    if (left < 4_000) break;
    for (const lowThinking of [true, false]) {
      let r: Awaited<ReturnType<typeof gemini>>;
      try {
        r = await gemini(
          k.key,
          model,
          {
            systemInstruction: { parts: [{ text: systemPrompt() }] },
            contents: [{ role: "user", parts }],
            generationConfig: { responseMimeType: "application/json", ...(lowThinking ? { thinkingConfig: { thinkingLevel: "low" } } : {}) },
          },
          Math.min(PER_MODEL_MS, left),
        );
      } catch (e) {
        lastError = `${model}: ${(e as Error).name === "TimeoutError" ? "took too long" : (e as Error).message}`;
        break; // try the next model
      }
      if (r.ok) {
        const json = r.text.slice(r.text.indexOf("{"), r.text.lastIndexOf("}") + 1);
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(json);
        } catch {
          lastError = `${model}: answer couldn't be read`;
          break;
        }
        const a = answerSchema.parse(parsed);
        const fruit = a.fruit === "none" || a.fruit === "other" || FRUITS.some((f) => f.id === a.fruit) ? a.fruit : "other";
        return { answer: { ...a, fruit, score: Math.round(a.score), retake: a.retake || null, ripeness: a.ripeness || null, tip: a.tip || null }, model: r.version, ms: Date.now() - t0 };
      }
      if (badKey(r.status, r.error)) throw new FruitAiError("Google refused the AI key. Check it in Admin → Settings → Fruit check.", "BAD_KEY");
      if (r.status === 400 && lowThinking && /thinking/i.test(r.error)) continue; // this model doesn't take the setting: ask again without it
      if (r.status === 429) limited = true;
      if (r.status === 429 || r.status === 503) resting.set(model, Date.now() + 60_000);
      lastError = `${model}: ${r.status} ${r.error.slice(0, 160)}`;
      break; // limit used up, busy or retired: try the next model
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
    const r = await gemini(k.key, model, { contents: [{ parts: [{ text: "Reply with the word OK." }] }] }, 12_000).catch(() => null);
    if (r?.ok) return r.version;
    if (r && badKey(r.status, r.error)) throw new FruitAiError("Google says this key isn't valid. Copy it again from Google AI Studio.", "BAD_KEY");
  }
  throw new FruitAiError("The key looks fine but Google's AI didn't answer. Try again in a minute.", "FAILED");
}
