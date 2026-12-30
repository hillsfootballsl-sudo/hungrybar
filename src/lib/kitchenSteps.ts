// Step-by-step making instructions for the kitchen: what goes on, how much, and what the customer
// changed (EXTRA / NO / LESS / SWAP). Worked out once when the order is placed and saved with it, so
// the kitchen screen and every printed ticket say exactly the same thing.
import { buildSteps, lineBuild, sameBuild, type KitchenStep, type StepFlag } from "./build";
import type { CartLine, Catalog, ToppingGroup } from "./types";

export type { KitchenStep, StepFlag };

const WORD = ["None", "Regular", "Extra", "Triple", "Quad", "Max"];
const PIZZA_STEP: Record<ToppingGroup, string> = { SAUCE: "Sauce", CHEESE: "Cheese", MEAT: "Meat", VEG: "Veg", EXTRA: "Finish" };
const ORDER: ToppingGroup[] = ["SAUCE", "CHEESE", "MEAT", "VEG", "EXTRA"];

const grams = (g: number) => (g >= 20 ? `${Math.round(g / 5) * 5} g` : `${Math.round(g * 10) / 10} g`);

/** Pizza: base, then sauce, cheese, meat, veg, finish, with the amount for this size */
export function pizzaSteps(cat: Catalog, line: Pick<CartLine, "productId" | "sizeId" | "crustId" | "toppings">): KitchenStep[] {
  const size = cat.sizes.find((s) => s.id === line.sizeId);
  if (!size) return [];
  const rect = size.shape === "RECT";
  const crust = rect ? null : cat.crusts.find((c) => c.id === line.crustId) ?? cat.crusts[0];
  const product = line.productId ? cat.products.find((p) => p.id === line.productId) : undefined;
  const own = !product;
  const preset = product?.toppings ?? {};
  const steps: KitchenStep[] = [{ step: "Base", text: [size.name, crust?.name].filter(Boolean).join(" · "), flag: crust && cat.crusts[0] && crust.id !== cat.crusts[0].id ? "swap" : null }];
  for (const g of ORDER)
    for (const t of cat.toppings.filter((x) => x.group === g)) {
      const n = line.toppings?.[t.id] ?? 0;
      const d = own ? 0 : preset[t.id] ?? 0;
      if (!n && !d) continue;
      if (!n) {
        steps.push({ step: PIZZA_STEP[g], text: `NO ${t.name}`, flag: "no" });
        continue;
      }
      const word = t.unitLabel === "scoop" ? `${n} scoop${n > 1 ? "s" : ""}` : WORD[n] ?? `${n}×`;
      const g2 = (t.sizes[size.id]?.grams ?? 0) * n;
      const flag: StepFlag = own ? (n > 1 ? "extra" : null) : n > d ? "extra" : n < d ? "less" : null;
      steps.push({ step: PIZZA_STEP[g], text: `${t.name} · ${word}${g2 ? ` · ${grams(g2)}` : ""}`, flag });
    }
  return steps;
}

/**
 * Making steps for one order line, or null when it's a menu item exactly as on the menu (the
 * kitchen knows those by heart). Build-your-own and changed items always get them.
 */
export function kitchenSteps(cat: Catalog, line: CartLine): KitchenStep[] | null {
  if (line.kind === "COMBO" || line.rewardId || line.voucherId) return null;
  if (line.kind === "PIZZA") {
    const product = line.productId ? cat.products.find((p) => p.id === line.productId) : undefined;
    if (product) {
      const changed = !sameBuild(line.toppings ?? {}, product.toppings) || (!!line.crustId && !!cat.crusts[0] && line.crustId !== cat.crusts[0].id);
      if (!changed) return null;
    }
    const s = pizzaSteps(cat, line);
    return s.length ? s : null;
  }
  const product = line.productId ? cat.products.find((p) => p.id === line.productId) : undefined;
  if (!product?.build) return null;
  const build = lineBuild(product, line);
  if (!product.build.own && sameBuild(build, product.build.defaults)) return null;
  return buildSteps(cat, product, build, line.variantId);
}

const MARK: Record<string, string> = { extra: "++", no: "XX", less: "--", swap: ">>" };
/** One line for a printed ticket: "Meat    ++ 2x Beef · 140 g" */
export const stepLine = (s: KitchenStep) => `${s.step.padEnd(7)}${s.flag ? `${MARK[s.flag]} ` : ""}${s.text}`;
