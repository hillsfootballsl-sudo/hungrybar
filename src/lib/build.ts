// Item builders: fresh juice, mini sub and sandwich. Pure functions shared by the shop, the POS,
// the kitchen screen and the server (prices are always worked out again on the server).
//
// How a build works
// - Every option belongs to a builder (JUICE, SUB, SANDWICH) and a group (Fruits, Sauces, Meats…).
// - "ADD" groups work like pizza toppings: each portion uses its stock amount and adds its price.
// - "ONE" groups are a single choice (sweetness, ice, toasted or soft bread).
// - "SHARE" groups fill one glass: up to three fruits share it in parts, so a mango + pineapple
//   juice is half a glass of each, and costs the average of the two full-glass prices.
// - An item on the menu (Mango Juice, Beef Mini Sub…) comes with what its recipe has in it; the rest
//   of its recipe (roll, wrap paper, cup) is its base. "Build your own" items have only the base.
// - Sizes: a Large juice has a build scale (1.3): its fruit and sugar amounts are the option amounts × 1.3.
//   Extras (mint, a whey scoop…) stay one portion each, and prices don't change with the scale.
import type { BuilderType, CartLine, Catalog, CatBuildOption, CatNut, CatProduct } from "./types";

export type GroupMode = "ADD" | "ONE" | "SHARE";
export interface BuildGroup {
  key: string;
  label: string;
  hint: string;
  mode: GroupMode;
  min?: number; // SHARE: fewest picks
  maxPick?: number; // SHARE: most picks
  /** kitchen label for this step */
  step: string;
}

const SUB_GROUPS: BuildGroup[] = [
  { key: "BREAD", label: "Bread", hint: "Toasted golden, or soft and fresh", mode: "ONE", step: "Bread" },
  { key: "SAUCE", label: "Sauces", hint: "Spread on the bread first", mode: "ADD", step: "Spread" },
  { key: "MEAT", label: "Meats", hint: "100% halal, cooked in-house", mode: "ADD", step: "Meat" },
  { key: "CHEESE", label: "Cheese", hint: "Melted over the filling", mode: "ADD", step: "Cheese" },
  { key: "VEG", label: "Veggies", hint: "A little crunch on top", mode: "ADD", step: "Veg" },
];

export const BUILD_GROUPS: Record<BuilderType, BuildGroup[]> = {
  JUICE: [
    { key: "FRUIT", label: "Fruits", hint: "Pick up to 3. They share the glass", mode: "SHARE", min: 1, maxPick: 3, step: "Blend" },
    { key: "SWEET", label: "Sweetness", hint: "How sweet do you like it?", mode: "ONE", step: "Sugar" },
    { key: "ICE", label: "Ice", hint: "Crushed ice in the glass", mode: "ONE", step: "Ice" },
    { key: "EXTRA", label: "Extras", hint: "A fresh twist, or a whey protein scoop", mode: "ADD", step: "Add" },
  ],
  SUB: SUB_GROUPS,
  SANDWICH: SUB_GROUPS,
};

export const BUILDER_NAME: Record<BuilderType, string> = { JUICE: "Juice", SUB: "Mini Sub", SANDWICH: "Sandwich" };
export const BUILDER_TYPES: BuilderType[] = ["JUICE", "SUB", "SANDWICH"];
/** Groups that count as a filling: a sub or sandwich needs at least one */
const FILLINGS = ["MEAT", "CHEESE", "VEG"];

export const isBuilderType = (v: unknown): v is BuilderType => v === "JUICE" || v === "SUB" || v === "SANDWICH";
export const groupsOf = (t: BuilderType) => BUILD_GROUPS[t];
export const groupOf = (t: BuilderType, key: string) => BUILD_GROUPS[t].find((g) => g.key === key);
export const optionsOf = (cat: Pick<Catalog, "buildOptions">, t: BuilderType) => (cat.buildOptions ?? []).filter((o) => o.builder === t);

// ───────── what a menu item comes with ─────────

interface MatchOption {
  id: string;
  group: string;
  ingredientId: string | null;
  quantity: number;
  maxPortions: number;
  isDefault: boolean;
}

/**
 * Split an item's recipe into the builder choices it comes with and its base (roll, cup, paper…).
 * Used by the catalog (for the shop) and by costing (for stock), so both always agree.
 */
export function matchRecipe(type: BuilderType, recipe: { ingredientId: string; quantity: number }[], options: MatchOption[], scale = 1) {
  const mine = options.filter((o) => groupOf(type, o.group));
  const defaults: Record<string, number> = {};
  const base: { ingredientId: string; quantity: number }[] = [];
  for (const r of recipe) {
    const hits = mine.filter((o) => o.ingredientId && o.ingredientId === r.ingredientId && o.quantity > 0);
    if (!hits.length) {
      base.push(r);
      continue;
    }
    const g = groupOf(type, hits[0].group)!;
    if (g.mode === "ONE") {
      const q = r.quantity / (scale || 1);
      const best = hits.filter((o) => o.group === g.key).sort((a, b) => Math.abs(a.quantity - q) - Math.abs(b.quantity - q))[0];
      for (const o of mine) if (o.group === g.key) delete defaults[o.id];
      defaults[best.id] = 1;
    } else if (g.mode === "SHARE") {
      defaults[hits[0].id] = 1;
    } else {
      const o = hits[0];
      defaults[o.id] = Math.max(1, Math.min(o.maxPortions, Math.round(r.quantity / o.quantity)));
    }
  }
  const preset = Object.keys(defaults).length > 0;
  for (const g of BUILD_GROUPS[type]) {
    if (g.mode !== "ONE") continue;
    const opts = mine.filter((o) => o.group === g.key);
    if (!opts.length || opts.some((o) => defaults[o.id])) continue;
    // a menu item without this ingredient in its recipe gets the "none" choice (no sugar listed = no sugar)
    const def = opts.find((o) => o.isDefault) ?? opts[0];
    const none = opts.find((o) => !o.ingredientId || o.quantity === 0);
    defaults[(preset && def.ingredientId && def.quantity > 0 && none ? none : def).id] = 1;
  }
  return { defaults, base };
}

// ───────── choices, prices, words ─────────

type Opts = CatBuildOption[];
const sel = (build: Record<string, number>, o: { id: string }) => Math.max(0, Math.floor(build[o.id] ?? 0));

/** The build scale of a size of a builder item (1 for its first size and for items with one size) */
export const buildScale = (product: Pick<CatProduct, "build">, variantId?: string | null) => (variantId && product.build?.sizes?.[variantId]?.scale) || 1;

/** Price difference of the fruits in a glass: the average of their full-glass prices, by parts */
function sharePremium(opts: Opts, build: Record<string, number>, group: string) {
  const picks = opts.filter((o) => o.group === group && sel(build, o) > 0);
  const parts = picks.reduce((n, o) => n + sel(build, o), 0);
  return parts ? picks.reduce((s, o) => s + (o.price * sel(build, o)) / parts, 0) : 0;
}

export interface BuildCheck {
  ok: boolean;
  error?: string;
  /** add-on charges on top of the item's own price (can be below zero when fruits are swapped for cheaper ones) */
  delta: number;
}

/** Check a build and work out what it adds to the item's price */
export function checkBuild(cat: Catalog, product: CatProduct, build: Record<string, number>): BuildCheck {
  const b = product.build!;
  const opts = optionsOf(cat, b.type);
  for (const [id, n] of Object.entries(build)) {
    if (n <= 0) continue;
    const o = opts.find((x) => x.id === id);
    if (!o) return { ok: false, error: "Some of your choices aren't available any more", delta: 0 };
    if (n > o.maxPortions) return { ok: false, error: `${o.name}: up to ${o.maxPortions}`, delta: 0 };
  }
  let delta = 0;
  for (const g of BUILD_GROUPS[b.type]) {
    const gOpts = opts.filter((o) => o.group === g.key);
    if (!gOpts.length) continue;
    const picked = gOpts.filter((o) => sel(build, o) > 0);
    if (g.mode === "ONE") {
      if (picked.length > 1) return { ok: false, error: `Pick one ${g.label.toLowerCase()} option`, delta: 0 };
      if (picked.length === 0) return { ok: false, error: `Choose your ${g.label.toLowerCase()}`, delta: 0 };
    }
    if (g.mode === "SHARE") {
      if (picked.length < (g.min ?? 0)) return { ok: false, error: `Pick at least ${g.min === 1 ? "one" : g.min} ${g.label.toLowerCase().replace(/s$/, "")}`, delta: 0 };
      if (g.maxPick && picked.length > g.maxPick) return { ok: false, error: `Up to ${g.maxPick} ${g.label.toLowerCase()}`, delta: 0 };
      const d = sharePremium(gOpts, build, g.key) - sharePremium(gOpts, b.defaults, g.key);
      delta += Math.round(d / 10) * 10;
      continue;
    }
    for (const o of gOpts) {
      const extra = sel(build, o) - (b.defaults[o.id] ?? 0);
      if (extra > 0) delta += o.price * extra;
    }
  }
  if (b.type !== "JUICE" && !opts.some((o) => FILLINGS.includes(o.group) && sel(build, o) > 0)) return { ok: false, error: "Add at least one filling", delta: 0 };
  return { ok: true, delta };
}

const times = (n: number) => (n > 1 ? `${n}× ` : "");

/** "Mango + Pineapple (2:1)" */
function fruitWords(opts: Opts, build: Record<string, number>, group: string) {
  const picks = opts.filter((o) => o.group === group && sel(build, o) > 0);
  const parts = picks.map((o) => sel(build, o));
  const ratio = parts.length > 1 && parts.some((p) => p !== parts[0]) ? ` (${parts.join(":")})` : "";
  return picks.map((o) => o.name).join(" + ") + ratio;
}

/** Short words for receipts and the cart: what's in it, or what changed from the menu item */
export function describeBuild(cat: Catalog, product: CatProduct, build: Record<string, number>): string {
  const b = product.build!;
  const opts = optionsOf(cat, b.type);
  const out: string[] = [];
  // customers read fillings first; the kitchen steps keep the making order
  const rank = (k: string) => ["FRUIT", "MEAT", "CHEESE", "VEG", "SAUCE", "BREAD", "SWEET", "ICE", "EXTRA"].indexOf(k);
  for (const g of [...BUILD_GROUPS[b.type]].sort((x, y) => rank(x.key) - rank(y.key))) {
    const gOpts = opts.filter((o) => o.group === g.key);
    if (g.mode === "SHARE") {
      const changed = gOpts.some((o) => sel(build, o) !== (b.defaults[o.id] ?? 0));
      if (b.own || changed) {
        const w = fruitWords(gOpts, build, g.key);
        if (w) out.push(w);
      }
    } else if (g.mode === "ONE") {
      const o = gOpts.find((x) => sel(build, x) > 0);
      if (o && !b.defaults[o.id]) out.push(o.name);
    } else {
      for (const o of gOpts) {
        const n = sel(build, o);
        const d = b.defaults[o.id] ?? 0;
        if (b.own) {
          if (n > 0) out.push(`${times(n)}${o.name}`);
        } else if (n === 0 && d > 0) out.push(`No ${o.name}`);
        else if (n > d) out.push(`+${times(n - d)}${o.name}`);
        else if (n < d) out.push(`Less ${o.name}`);
      }
    }
  }
  return out.join(" · ");
}

/** Stock one item uses: option ingredient amounts (fruits by their share of the glass) */
export function buildUsage(type: BuilderType, options: { id: string; group: string; ingredientId: string | null; quantity: number }[], build: Record<string, number>, scale = 1) {
  const usage: { ingredientId: string; quantity: number }[] = [];
  for (const g of BUILD_GROUPS[type]) {
    const gOpts = options.filter((o) => o.group === g.key);
    const parts = g.mode === "SHARE" ? gOpts.reduce((n, o) => n + sel(build, o), 0) : 0;
    const f = g.mode === "ADD" ? 1 : scale;
    for (const o of gOpts) {
      const n = sel(build, o);
      if (!n || !o.ingredientId || !o.quantity) continue;
      usage.push({ ingredientId: o.ingredientId, quantity: (g.mode === "SHARE" ? (o.quantity * n) / (parts || 1) : o.quantity * n) * f });
    }
  }
  return usage;
}

/** Nutrition of one built item: its base plus every choice */
export function buildNutrition(cat: Catalog, product: CatProduct, build: Record<string, number>, variantId?: string | null): { total: CatNut; complete: boolean } | null {
  const b = product.build;
  const size = variantId ? b?.sizes?.[variantId] : undefined;
  const baseNut = size ? size.baseNut : b?.baseNut;
  if (!b || !baseNut) return null;
  const scale = size?.scale || 1;
  const add = (a: CatNut, x: CatNut, f: number): CatNut => ({ kcal: a.kcal + x.kcal * f, protein: a.protein + x.protein * f, carbs: a.carbs + x.carbs * f, fat: a.fat + x.fat * f, fibre: a.fibre + x.fibre * f, sugar: a.sugar + x.sugar * f, sodium: a.sodium + x.sodium * f });
  let total = baseNut;
  let complete = true;
  const opts = optionsOf(cat, b.type);
  for (const g of BUILD_GROUPS[b.type]) {
    const gOpts = opts.filter((o) => o.group === g.key);
    const parts = g.mode === "SHARE" ? gOpts.reduce((n, o) => n + sel(build, o), 0) : 0;
    const f = g.mode === "ADD" ? 1 : scale;
    for (const o of gOpts) {
      const n = sel(build, o);
      if (!n) continue;
      if (!o.nut) {
        complete = false;
        continue;
      }
      total = add(total, o.nut, (g.mode === "SHARE" ? n / (parts || 1) : n) * f);
    }
  }
  return { total, complete };
}

/** The build to use for a cart line: its own choices, or what the item comes with */
export const lineBuild = (product: CatProduct, line: Pick<CartLine, "build">) => line.build ?? product.build?.defaults ?? {};

// ───────── kitchen steps ─────────

export type StepFlag = "extra" | "no" | "less" | "swap" | null;
export interface KitchenStep {
  step: string; // "Blend", "Meat", "Sauce"…
  text: string; // "Mango 125 g"
  flag: StepFlag;
}

const amount = (q: number, unit: string) => {
  if (!q || !unit) return "";
  const r = q >= 20 ? Math.round(q / 5) * 5 : Math.round(q * 10) / 10;
  return unit === "pcs" ? `${r} pc${r === 1 ? "" : "s"}` : `${r} ${unit}`;
};

/** Step-by-step making instructions for one built item, in the order the kitchen makes it */
export function buildSteps(cat: Catalog, product: CatProduct, build: Record<string, number>, variantId?: string | null): KitchenStep[] {
  const b = product.build!;
  const opts = optionsOf(cat, b.type);
  const scale = buildScale(product, variantId);
  const steps: KitchenStep[] = [];
  for (const g of BUILD_GROUPS[b.type]) {
    const gOpts = opts.filter((o) => o.group === g.key);
    if (g.mode === "SHARE") {
      const parts = gOpts.reduce((n, o) => n + sel(build, o), 0);
      const changed = gOpts.some((o) => sel(build, o) !== (b.defaults[o.id] ?? 0));
      for (const o of gOpts) {
        const n = sel(build, o);
        if (!n) continue;
        const share = parts > 1 ? ` (${n}/${parts} glass)` : "";
        steps.push({ step: g.step, text: `${o.name} ${amount(((o.quantity * n) / (parts || 1)) * scale, o.unit)}${share}`.trim(), flag: !b.own && changed ? "swap" : null });
      }
    } else if (g.mode === "ONE") {
      const o = gOpts.find((x) => sel(build, x) > 0);
      if (!o) continue;
      const q = amount(o.quantity * scale, o.unit);
      steps.push({ step: g.step, text: `${o.name}${q ? ` · ${q}` : ""}`, flag: b.defaults[o.id] ? null : "swap" });
    } else {
      for (const o of gOpts) {
        const n = sel(build, o);
        const d = b.own ? 0 : b.defaults[o.id] ?? 0;
        if (n === 0 && d > 0) {
          steps.push({ step: g.step, text: `NO ${o.name}`, flag: "no" });
          continue;
        }
        if (!n) continue;
        const q = amount(o.quantity * n, o.unit);
        const flag: StepFlag = b.own ? (n > 1 ? "extra" : null) : n > d ? "extra" : n < d ? "less" : null;
        steps.push({ step: g.step, text: `${times(n)}${o.name}${q ? ` · ${q}` : ""}`, flag });
      }
    }
  }
  return steps;
}

/** Lowest price a builder item can be ordered at, for "from Rs …" on menu cards */
export function buildFromPrice(cat: Catalog, product: CatProduct) {
  const v = Math.min(...product.variants.map((x) => x.price));
  const b = product.build;
  if (!b || !b.own) return v;
  const opts = optionsOf(cat, b.type);
  let add = 0;
  for (const g of BUILD_GROUPS[b.type]) {
    const gOpts = opts.filter((o) => o.group === g.key);
    if (g.mode === "SHARE" && gOpts.length) add += Math.min(...gOpts.map((o) => o.price));
  }
  if (b.type !== "JUICE") {
    const fill = opts.filter((o) => FILLINGS.includes(o.group));
    if (fill.length) add += Math.min(...fill.map((o) => o.price));
  }
  return v + add;
}

/** A tasty starting point for a "Build your own" item: the first fruit, or the first meat + sauces */
export function starterBuild(cat: Catalog, product: CatProduct): Record<string, number> {
  const b = product.build!;
  const out: Record<string, number> = { ...b.defaults };
  if (!b.own) return out;
  const opts = optionsOf(cat, b.type);
  if (b.type === "JUICE") {
    const fruit = opts.find((o) => o.group === "FRUIT" && o.isDefault) ?? opts.find((o) => o.group === "FRUIT");
    if (fruit && !opts.some((o) => o.group === "FRUIT" && out[o.id])) out[fruit.id] = 1;
  }
  return out;
}

// ───────── builder screens (shop and till) ─────────

export const ADD_WORD = ["None", "Regular", "Extra", "Triple", "Quad"];
const FRACTION: Record<string, string> = { "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾" };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** "½", "⅔", "3/5" */
export function glassShare(n: number, parts: number) {
  if (!n || parts <= 1) return "";
  const d = gcd(n, parts);
  const k = `${n / d}/${parts / d}`;
  return FRACTION[k] ?? k;
}

/** Only the choices that are on, so a build equal to the menu item matches it in the cart */
export const cleanBuild = (b: Record<string, number>) => Object.fromEntries(Object.entries(b).filter(([, n]) => n > 0));
export const sameBuild = (a: Record<string, number>, b: Record<string, number>) => {
  const x = cleanBuild(a), y = cleanBuild(b);
  const k = Object.keys(x);
  return k.length === Object.keys(y).length && k.every((id) => x[id] === y[id]);
};

export function builderVeg(product: CatProduct, opts: Opts, build: Record<string, number>) {
  const b = product.build!;
  // an item is non-veg only because of its meat; take that out and it's veg
  const baseVeg = product.isVeg || b.own || opts.some((o) => !o.isVeg && (b.defaults[o.id] ?? 0) > 0);
  return baseVeg && !opts.some((o) => !o.isVeg && (build[o.id] ?? 0) > 0);
}

export function builderAllergens(product: CatProduct, opts: Opts, build: Record<string, number>) {
  if (product.build?.type === "JUICE") return [];
  const out = ["Wheat"];
  const on = (re: RegExp) => opts.some((o) => (build[o.id] ?? 0) > 0 && re.test(`${o.visual} ${o.name}`));
  if (on(/cheese|mozzarella/i)) out.push("Milk");
  if (on(/mayo/i)) out.push("Egg");
  return out;
}

/**
 * How a tap changes a build. ONE: pick it. SHARE (fruits): add a part, up to `maxPick` fruits.
 * ADD: like pizza toppings, first tap adds a portion, the next ones add more.
 */
export function tapOption(g: BuildGroup, opts: Opts, build: Record<string, number>, o: CatBuildOption, focused: boolean, defaults: Record<string, number>): { build: Record<string, number>; error?: string } {
  const n = build[o.id] ?? 0;
  if (g.mode === "ONE") {
    const next = { ...build };
    for (const x of opts) if (x.group === g.key) delete next[x.id];
    next[o.id] = 1;
    return { build: next };
  }
  if (n === 0) {
    if (g.mode === "SHARE" && g.maxPick && opts.filter((x) => x.group === g.key && (build[x.id] ?? 0) > 0).length >= g.maxPick) return { build, error: `Up to ${g.maxPick} fruits in one glass. Take one out first` };
    return { build: { ...build, [o.id]: g.mode === "SHARE" ? 1 : Math.max(1, defaults[o.id] ?? 0) } };
  }
  if (focused && n < o.maxPortions) return { build: { ...build, [o.id]: n + 1 } };
  return { build };
}
