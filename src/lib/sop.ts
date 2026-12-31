// Kitchen recipe sheets (SOP): how to make every menu item, step by step, with the grams, times and
// temperatures. Browser-safe and pure: the recipe book, the kitchen screen popup and the admin preview
// all build the same sheet from the same data.
//
// Where the numbers come from (so the sheet always matches what stock is charged for):
// - pizzas: dough = size dough × crust thickness; toppings = grams per portion for that size × portions;
//   the box is the size's box
// - juice / mini sub / sandwich: the builder choices (lib/build.ts) and the rest of the recipe (roll, cup…)
// - everything else: the item's recipe lines
// Times, temperatures, stretch sizes and slices come from Admin → Kitchen recipes (SopSettings), and
// each item can change its own wording, add steps and checks (ProductSop).
import { BUILD_GROUPS, buildScale, optionsOf } from "./build";
import type { CartLine, Catalog, CatBuildOption, CatProduct, CatSize, CatTopping, ComboPick, ToppingGroup } from "./types";

// ───────── settings and per-item changes ─────────

export interface SopSizeRule {
  stretch: string; // "10 inch" or "Fill the pan"
  bakeMins: number;
  slices: number;
}
export interface SopSettings {
  ovenName: string; // what the staff call the oven: "pizza oven", "deck oven"
  pizzaTemp: number; // °C
  detroitTemp: number; // °C
  sidesTemp: number; // °C, for sides heated in the oven
  rim: string; // the edge left without sauce: "2 cm"
  toastSecs: number; // sandwich press
  blendSecs: number; // juices
  sizes: Record<string, Partial<SopSizeRule>>; // by pizza size id; blank = the default for its size
  hygiene: string[]; // "Before you start", shown on every sheet
}

export const SOP_DEFAULTS: SopSettings = {
  ovenName: "pizza oven",
  pizzaTemp: 250,
  detroitTemp: 260,
  sidesTemp: 220,
  rim: "2 cm",
  toastSecs: 90,
  blendSecs: 30,
  sizes: {},
  hygiene: ["Wash hands for 20 seconds", "Gloves and hair net on", "Wipe and sanitise your station", "Oldest stock first: check the date labels"],
};

/** The default stretch size, bake time and slices for a pizza size (owner's numbers win) */
export function sizeRule(size: Pick<CatSize, "id" | "shape" | "persons"> & { name?: string }, s: SopSettings): SopSizeRule {
  // a size named in inches ("7 inch", "12\"") is stretched to that size
  const inch = Number(/(\d+(?:\.\d+)?)\s*(?:inch|in\b|"|”)/i.exec(size.name ?? "")?.[1]) || 0;
  const d: SopSizeRule =
    size.shape === "RECT"
      ? { stretch: "Fill the pan", bakeMins: 13, slices: 4 }
      : inch
        ? { stretch: `${inch} inch`, bakeMins: inch <= 8 ? 7 : inch <= 10 ? 8 : 9, slices: inch <= 8 ? 4 : inch <= 10 ? 6 : 8 }
        : size.persons <= 1
          ? { stretch: "8 inch", bakeMins: 7, slices: 4 }
          : size.persons <= 2
            ? { stretch: "10 inch", bakeMins: 8, slices: 6 }
            : { stretch: "12 inch", bakeMins: 9, slices: 8 };
  const o = s.sizes?.[size.id] ?? {};
  return {
    stretch: o.stretch?.trim() || d.stretch,
    bakeMins: o.bakeMins && o.bakeMins > 0 ? o.bakeMins : d.bakeMins,
    slices: o.slices && o.slices > 0 ? Math.round(o.slices) : d.slices,
  };
}

export interface SopExtraStep {
  after: string; // step key it comes after ("" = first)
  title: string;
  text: string;
  mins?: number | null;
}
/** One item's own changes to its sheet */
export interface ProductSop {
  mins?: number | null; // main cooking time: bake / heat (minutes)
  temp?: number | null; // °C
  note?: string; // shown at the top, e.g. "Contains nuts"
  edits?: Record<string, { text?: string; hide?: boolean }>; // change the wording of a step or hide it
  extra?: SopExtraStep[];
  checks?: string[]; // more quality checks
}

// ───────── data from the server ─────────

export interface SopIngredient {
  name: string;
  unit: string; // g, ml, pcs
  category: string; // DOUGH, SAUCE, CHEESE, MEAT, VEG, FRUIT, BAKERY, BEVERAGE, PACKAGING, OTHER
  packaging: boolean;
}
export interface SopBook {
  settings: SopSettings;
  ingredients: Record<string, SopIngredient>;
  /** variantId → recipe lines (builder items: only the base, without the choices) */
  recipes: Record<string, { ingredientId: string; quantity: number }[]>;
  crusts: Record<string, { doughFactor: number; doughId: string | null }>;
  /** pizza size id → box ingredient id */
  boxes: Record<string, string | null>;
  /** productId → its own changes, kitchen section and menu category */
  products: Record<string, { sop: ProductSop | null; section: string; category: string }>;
  sections: { id: string; name: string }[];
  /** where a build-your-own pizza is made */
  customPizzaSection: string;
}

// ───────── the sheet ─────────

export type SopKind = "PIZZA" | "DETROIT" | "SIDE" | "SUB" | "SANDWICH" | "JUICE" | "MOJITO" | "DRINK" | "COMBO" | "ITEM";
export type SopFlag = "extra" | "less" | "no" | "swap" | null;

/** A big "how much" chip on a step: Mozzarella · 70 g */
export interface SopAmount {
  name: string;
  qty: number;
  unit: string;
  /** what to draw: a pizza topping, a builder option, or a plain ingredient */
  art?: { kind: "topping" | "option"; visual: string };
  flag?: SopFlag;
  /** "per portion" when the ticket says how many (build-your-own) */
  note?: string;
}

/** Picture for a step: the pizza / build so far, or one of the drawn step icons */
export type SopPic =
  | { kind: "pizza"; sizeId: string; crustId: string | null; toppings: Record<string, number>; sliced?: boolean; base?: boolean }
  | { kind: "build"; productId: string; build: Record<string, number> };

export interface SopStep {
  key: string;
  icon: string; // SopIcon key
  title: string;
  text: string;
  amounts: SopAmount[];
  mins?: number; // a timer button
  secs?: number;
  temp?: number;
  pic?: SopPic;
  /** this step only matters for some orders: "Only if the ticket says…" */
  when?: string;
  flag?: SopFlag;
  custom?: boolean; // added by the owner
}

export interface SopSheet {
  productId: string | null; // null: a build-your-own pizza
  name: string;
  kind: SopKind;
  section: string;
  /** "2 Person · Thin & Crispy" */
  variant: string;
  /** choices for the size / crust buttons */
  sizes: { id: string; label: string }[];
  crusts: { id: string; label: string }[];
  sizeId: string | null;
  crustId: string | null;
  variantId: string | null;
  stats: { handsOn: number; cookMins: number | null; temp: number | null; makes: string | null };
  hero: SopPic | null;
  /** everything to have ready before starting, with amounts */
  need: SopAmount[];
  packaging: SopAmount[];
  steps: SopStep[];
  checks: string[];
  hygiene: string[];
  note: string | null;
  /** deals: the items inside */
  parts: { label: string; productId: string; sizeId?: string | null; variantId?: string | null }[];
  /** build-your-own: one portion of each choice (pizzas: for every size), for the portion chart */
  chart: SopChart[];
  /** the order this sheet was opened from changed something */
  changed: boolean;
}

/** What to build the sheet for: a menu item (and its size / crust), or one order line */
export interface SopChoice {
  productId?: string | null;
  variantId?: string | null;
  sizeId?: string | null;
  crustId?: string | null;
  toppings?: Record<string, number>;
  build?: Record<string, number>;
  addons?: Record<string, number>;
}

export interface SopChart {
  group: string;
  cols: string[]; // "1P", "2P"… or "1 portion"
  rows: { name: string; qty: number[]; unit: string; art?: SopAmount["art"] }[];
}

// ───────── helpers ─────────

const HANDS_ON: Record<SopKind, number> = { PIZZA: 3, DETROIT: 4, SIDE: 1, SUB: 3, SANDWICH: 3, JUICE: 3, MOJITO: 2, DRINK: 0, COMBO: 0, ITEM: 2 };

const CHECKS: Record<SopKind, string[]> = {
  PIZZA: ["Rim golden brown, no black spots", "Cheese melted and bubbling all over", "Toppings on every slice, right to the edge", "Base crisp underneath: lift with the peel to check", "Right size box, lid closed, label on"],
  DETROIT: ["Crispy, caramelised cheese edge on all 4 sides", "Base golden and crisp, not pale", "Sauce stripes even", "4 clean squares, label on the box"],
  SIDE: ["Hot all the way through: 75 °C in the middle", "Golden on top, no burnt edges", "Lid on, label on"],
  SUB: ["Filling reaches both ends", "Bread golden (toasted) or fresh and soft", "Wrapped tight, label on"],
  SANDWICH: ["Filling right to the corners", "Bread golden (toasted) or fresh and soft", "Wrapped tight, label on"],
  JUICE: ["Smooth, no lumps", "Filled to 1 cm below the rim", "Lid on tight, straw in, label on", "Out within 5 minutes, before it separates"],
  MOJITO: ["Mint bruised, not shredded", "Cup full of crushed ice", "Still fizzy: soda went in last", "Lid, straw and label on"],
  DRINK: ["Cold from the fridge", "Seal not broken"],
  COMBO: ["Every part of the deal is on the ticket", "All parts ready together"],
  ITEM: ["Looks like the photo", "Label on"],
};

export function fmtQty(q: number, unit: string) {
  if (!q) return unit === "pcs" ? "0" : `0 ${unit}`;
  const r = q >= 20 ? Math.round(q / 5) * 5 : Math.round(q * 10) / 10;
  if (unit === "pcs") return `${r} pc${r === 1 ? "" : "s"}`;
  return `${r} ${unit}`;
}

const lc = (s: string) => s.toLowerCase();

/** A drawing for a plain ingredient, matched by its name (same pictures as the builders) */
export function ingredientArt(name: string, category = ""): SopAmount["art"] {
  const n = lc(name);
  const option = (visual: string) => ({ kind: "option" as const, visual });
  const piece = (visual: string) => ({ kind: "topping" as const, visual });
  if (/mint/.test(n)) return option("mint");
  if (/lime|lemon/.test(n)) return option("lime");
  if (/soda|sprite|7 ?up|tonic/.test(n)) return option("soda");
  if (/sugar|syrup/.test(n) && !/curacao|blue/.test(n)) return option("sugar2");
  for (const f of ["watermelon", "papaya", "pineapple", "mango", "avocado", "strawberry"]) if (n.includes(f)) return option(f);
  if (/passion/.test(n)) return option("passion");
  if (/mayo/.test(n)) return option("mayo");
  if (/tomato sauce|ketchup|pizza sauce/.test(n)) return piece("sauce");
  if (/mozzarella|cheese|cheddar/.test(n)) return piece("cheese");
  if (/chicken/.test(n)) return piece("chicken");
  if (/beef/.test(n)) return piece("beef");
  if (/pepperoni/.test(n)) return piece("pepperoni");
  if (/onion/.test(n)) return piece("onion");
  if (/capsicum/.test(n)) return piece("capsicum");
  if (/red .*pepper/.test(n)) return piece("pepper_red");
  if (/pepper/.test(n)) return piece("pepper_green");
  if (/mushroom/.test(n)) return piece("mushroom");
  if (/olive/.test(n)) return piece("olive");
  if (/sub roll|bun|bread|roll/.test(n)) return option("toasted");
  if (category === "SAUCE") return option("sauce");
  return undefined;
}

function sectionOf(book: SopBook, productId: string | null) {
  if (!productId) return book.customPizzaSection;
  return book.products[productId]?.section ?? book.sections[book.sections.length - 1]?.id ?? "main";
}

function categoryOf(book: SopBook, productId: string | null) {
  return (productId && book.products[productId]?.category) || "";
}

/** Which kind of sheet an item gets */
export function sopKind(cat: Catalog, book: SopBook, product: CatProduct | undefined, sizeId?: string | null): SopKind {
  if (!product) return cat.sizes.find((s) => s.id === sizeId)?.shape === "RECT" ? "DETROIT" : "PIZZA";
  if (product.kind === "COMBO") return "COMBO";
  if (product.kind === "PIZZA") {
    const sid = sizeId ?? product.variants[0]?.sizeId;
    return cat.sizes.find((s) => s.id === sid)?.shape === "RECT" ? "DETROIT" : "PIZZA";
  }
  if (product.build) return product.build.type;
  const slug = categoryOf(book, product.id);
  const name = lc(product.name);
  if (/mojito/.test(name) || /mojito/.test(slug)) return "MOJITO";
  const recipe = book.recipes[product.variants[0]?.id ?? ""] ?? [];
  const ings = recipe.map((r) => book.ingredients[r.ingredientId]).filter(Boolean);
  if (/juice|smoothie|shake|coffee|falooda|kuwwath/.test(slug) || /juice|kuwwath|milo/.test(name) || (ings.some((i) => i.category === "FRUIT") && ings.some((i) => i.packaging && /cup/i.test(i.name)))) return "JUICE";
  if (/drink|beverage|water/.test(slug) || (ings.length > 0 && ings.every((i) => i.unit === "pcs") && ings.some((i) => /bottle|can\b/i.test(i.name)))) return "DRINK";
  if (/side|starter|snack/.test(slug)) return "SIDE";
  if (/\bsub\b/.test(name)) return "SUB";
  if (/sandwich|panini/.test(name)) return "SANDWICH";
  return "ITEM";
}

// ───────── pizzas ─────────

const PIZZA_GROUPS: ToppingGroup[] = ["SAUCE", "CHEESE", "MEAT", "VEG", "EXTRA"];

function pizzaFlag(own: boolean, n: number, d: number): SopFlag {
  if (own) return n > 1 ? "extra" : null;
  if (!n && d) return "no";
  return n > d ? "extra" : n < d ? "less" : null;
}

function toppingAmounts(cat: Catalog, group: ToppingGroup, sizeId: string, toppings: Record<string, number>, preset: Record<string, number>, own: boolean): SopAmount[] {
  const out: SopAmount[] = [];
  for (const t of cat.toppings.filter((x) => x.group === group)) {
    const n = toppings[t.id] ?? 0;
    const d = own ? 0 : preset[t.id] ?? 0;
    if (!n && !d) continue;
    const per = t.sizes[sizeId]?.grams ?? 0;
    const portions = n > 1 ? ` · ${n} ${t.unitLabel === "scoop" ? "scoops" : "portions"}` : "";
    out.push({ name: t.name, qty: per * n, unit: "g", art: { kind: "topping", visual: t.visual }, flag: pizzaFlag(own, n, d), note: portions ? portions.slice(3) : undefined });
  }
  return out;
}

const upTo = (toppings: Record<string, number>, cat: Catalog, groups: ToppingGroup[]) =>
  Object.fromEntries(Object.entries(toppings).filter(([id]) => groups.includes(cat.toppings.find((t) => t.id === id)?.group as ToppingGroup)));

function pizzaSteps(cat: Catalog, book: SopBook, sheet: SopSheet, size: CatSize, toppings: Record<string, number>, preset: Record<string, number>, own: boolean, fromOrder: boolean): void {
  const s = book.settings;
  const rule = sizeRule(size, s);
  const rect = size.shape === "RECT";
  const crust = rect ? null : cat.crusts.find((c) => c.id === sheet.crustId) ?? cat.crusts[0] ?? null;
  // Detroit uses the house dough (the first crust's), the same as stock does (lib/costing.ts)
  const doughCrust = crust ?? cat.crusts[0] ?? null;
  const cr = doughCrust ? book.crusts[doughCrust.id] : undefined;
  const dough = Math.round(size.doughGrams * (cr?.doughFactor ?? 1));
  const doughName = (cr?.doughId && book.ingredients[cr.doughId]?.name) || "Pizza dough";
  const thin = !!crust && /thin/i.test(crust.name);
  const pic = (groups: ToppingGroup[], extra: Partial<Extract<SopPic, { kind: "pizza" }>> = {}): SopPic => ({ kind: "pizza", sizeId: size.id, crustId: crust?.id ?? null, toppings: upTo(toppings, cat, groups), ...extra });
  const am = (g: ToppingGroup) => toppingAmounts(cat, g, size.id, toppings, preset, own);
  const flagOf = (a: SopAmount[]): SopFlag => (a.some((x) => x.flag === "no") ? "no" : a.some((x) => x.flag) ? "extra" : null);
  const mins = sheet.stats.cookMins ?? rule.bakeMins;
  const temp = sheet.stats.temp ?? (rect ? s.detroitTemp : s.pizzaTemp);
  const boxId = book.boxes[size.id];
  const box = boxId ? book.ingredients[boxId] : undefined;
  const boxAmount: SopAmount[] = box ? [{ name: box.name, qty: 1, unit: "pcs" }] : [];
  const steps: SopStep[] = [];
  const sauce = am("SAUCE"), cheese = am("CHEESE"), meat = am("MEAT"), veg = am("VEG"), finish = am("EXTRA");
  const doughAmt: SopAmount = { name: doughName, qty: dough, unit: "g", art: undefined };

  if (rect) {
    steps.push({ key: "pan", icon: "pan", title: "Oil the pan", text: "Brush the Detroit pan with oil, corners and sides too, so the crust fries crisp and comes out clean.", amounts: [] });
    steps.push({ key: "dough", icon: "dough", title: "Press the dough", text: `Weigh ${fmtQty(dough, "g")}. Press it into the pan with your fingertips, right into the corners. If it springs back, wait 5 minutes and press again.`, amounts: [doughAmt], pic: pic([], { base: true }) });
    if (meat.length || veg.length)
      steps.push({ key: "toppings", icon: meat.length ? "meat" : "veg", title: "Toppings on the dough", text: "Spread the toppings straight onto the dough, evenly, so every square gets some.", amounts: [...meat, ...veg], pic: pic(["MEAT", "VEG"]), flag: flagOf([...meat, ...veg]) });
    if (cheese.length)
      steps.push({ key: "cheese", icon: "cheese", title: "Cheese to the edges", text: "Cover everything, right up to the pan walls. The cheese that touches the pan turns into the crispy, caramelised edge.", amounts: cheese, pic: pic(["MEAT", "VEG", "CHEESE"]), flag: flagOf(cheese) });
    if (sauce.length)
      steps.push({ key: "sauce", icon: "stripes", title: "Sauce stripes", text: "Spoon the sauce on top in 2 thick stripes along the length: the Detroit \"racing stripes\".", amounts: sauce, pic: pic(["MEAT", "VEG", "CHEESE", "SAUCE"]), flag: flagOf(sauce) });
    if (finish.length) steps.push({ key: "extra", icon: "sprinkle", title: "Finish", text: "Add just before it goes in the oven.", amounts: finish, pic: pic(PIZZA_GROUPS), flag: flagOf(finish) });
    steps.push({ key: "bake", icon: "oven", title: `Bake ${mins} min`, text: `Into the ${s.ovenName} at ${temp} °C. Turn the pan half way (after ${Math.ceil(mins / 2)} min). Out when the edges are dark golden and crisp.`, amounts: [], mins, temp, pic: pic(PIZZA_GROUPS) });
    steps.push({ key: "cut", icon: "spatula", title: `Loosen & cut ${rule.slices} squares`, text: `Run a spatula round the edge, lift it out onto the board and cut into ${rule.slices} squares.`, amounts: [], pic: pic(PIZZA_GROUPS, { sliced: true }) });
  } else {
    steps.push({ key: "dough", icon: "dough", title: "Weigh the dough", text: `One dough ball of ${fmtQty(dough, "g")}. Use dough that has rested at room temperature for at least 30 minutes, so it stretches without tearing.`, amounts: [doughAmt] });
    steps.push({
      key: "stretch",
      icon: thin ? "roll" : "stretch",
      title: `Stretch to ${rule.stretch}`,
      text: thin
        ? `Dust with flour and roll out thin and even to ${rule.stretch}. Prick it all over with a fork so it doesn't puff up. Move it onto the floured peel.`
        : `Dust with flour. Press from the middle outwards with your fingertips, keeping a ${s.rim} rim for the crust. Turn and stretch until it's ${rule.stretch} across. No rolling pin: it squeezes the air out. Move it onto the floured peel.`,
      amounts: [],
      pic: pic([], { base: true }),
      flag: fromOrder && crust && cat.crusts[0] && crust.id !== cat.crusts[0].id ? "swap" : null,
    });
    if (sauce.length) steps.push({ key: "sauce", icon: "sauce", title: "Sauce", text: `Pour it in the middle and spread in a spiral with the back of the ladle, out to ${s.rim} from the edge. A thin, even layer.`, amounts: sauce, pic: pic(["SAUCE"]), flag: flagOf(sauce) });
    if (cheese.length) steps.push({ key: "cheese", icon: "cheese", title: "Cheese", text: "Spread evenly over the sauce, right to the sauce edge. Break up any clumps.", amounts: cheese, pic: pic(["SAUCE", "CHEESE"]), flag: flagOf(cheese) });
    if (meat.length) steps.push({ key: "meat", icon: "meat", title: "Meat", text: "Spread evenly so every slice gets some. Nothing piled in the middle: it won't cook through.", amounts: meat, pic: pic(["SAUCE", "CHEESE", "MEAT"]), flag: flagOf(meat) });
    if (veg.length) steps.push({ key: "veg", icon: "veg", title: "Veggies", text: "Scatter evenly on top. Pat wet veg dry first, or the pizza goes soggy.", amounts: veg, pic: pic(["SAUCE", "CHEESE", "MEAT", "VEG"]), flag: flagOf(veg) });
    if (finish.length) steps.push({ key: "extra", icon: "sprinkle", title: "Finish", text: "Add just before it goes in the oven.", amounts: finish, pic: pic(PIZZA_GROUPS), flag: flagOf(finish) });
    steps.push({ key: "bake", icon: "oven", title: `Bake ${mins} min`, text: `Slide it into the ${s.ovenName} at ${temp} °C. Turn it half way (after ${Math.ceil(mins / 2)} min) for an even colour. Out when the rim is golden and the cheese bubbles.`, amounts: [], mins, temp, pic: pic(PIZZA_GROUPS) });
    steps.push({ key: "cut", icon: "cutter", title: `Cut ${rule.slices} slices`, text: `Rest 30 seconds on the board. ${rule.slices / 2} cuts through the middle with the cutter make ${rule.slices} even slices.`, amounts: [], pic: pic(PIZZA_GROUPS, { sliced: true }) });
  }
  steps.push({ key: "box", icon: "box", title: "Box & send", text: "Into the box, lid closed, order label on top. Send it to the counter straight away.", amounts: boxAmount });

  sheet.steps = steps;
  sheet.stats.cookMins = mins;
  sheet.stats.temp = temp;
  sheet.stats.makes = rect ? `${rule.slices} squares` : `${rule.slices} slices · ${rule.stretch}`;
  sheet.need = [doughAmt, ...sauce, ...cheese, ...meat, ...veg, ...finish].filter((a) => a.flag !== "no");
  sheet.packaging = boxAmount;
  sheet.hero = pic(PIZZA_GROUPS, { sliced: false });
}

// ───────── juice / sub / sandwich builders ─────────

const optAmount = (o: CatBuildOption, qty: number, flag: SopFlag = null, note?: string): SopAmount => ({ name: o.name, qty, unit: o.unit, art: { kind: "option", visual: o.visual }, flag, note });
const sel = (build: Record<string, number>, id: string) => Math.max(0, Math.floor(build[id] ?? 0));

function ingAmounts(book: SopBook, lines: { ingredientId: string; quantity: number }[], filter: (i: SopIngredient) => boolean): SopAmount[] {
  return lines
    .map((l) => ({ l, i: book.ingredients[l.ingredientId] }))
    .filter((x) => x.i && filter(x.i))
    .map(({ l, i }) => ({ name: i.name, qty: l.quantity, unit: i.unit, art: ingredientArt(i.name, i.category) }));
}

/** The part of a builder item's recipe that isn't a choice: the roll, the bread, the cup, the paper.
 *  The server already split it (lib/build.ts matchRecipe), so for builder items `recipes` holds only this. */
const builderBase = (book: SopBook, product: CatProduct, variantId: string | null) => book.recipes[variantId ?? product.variants[0]?.id ?? ""] ?? [];

function builderSteps(cat: Catalog, book: SopBook, sheet: SopSheet, product: CatProduct, build: Record<string, number>, own: boolean, fromOrder: boolean): void {
  const b = product.build!;
  const type = b.type;
  const s = book.settings;
  const opts = optionsOf(cat, type);
  const byGroup = (g: string) => opts.filter((o) => o.group === g);
  const base = builderBase(book, product, sheet.variantId);
  // a Large juice: more fruit and sugar (extras stay one portion)
  const scale = buildScale(product, sheet.variantId);
  const food = ingAmounts(book, base, (i) => !i.packaging);
  const pack = ingAmounts(book, base, (i) => i.packaging);
  const showAll = own && !fromOrder; // the recipe book page of a build-your-own item: every choice, per portion
  const steps: SopStep[] = [];
  const amountsOf = (g: string): SopAmount[] => {
    const group = BUILD_GROUPS[type].find((x) => x.key === g)!;
    const gOpts = byGroup(g);
    const f = group.mode === "ADD" ? 1 : scale;
    if (showAll) return gOpts.filter((o) => o.quantity > 0).map((o) => optAmount(o, o.quantity * f, null, group.mode === "SHARE" ? "full glass" : "1 portion"));
    if (group.mode === "SHARE") {
      const parts = gOpts.reduce((n, o) => n + sel(build, o.id), 0);
      const changed = gOpts.some((o) => sel(build, o.id) !== (b.defaults[o.id] ?? 0));
      return gOpts
        .filter((o) => sel(build, o.id) > 0)
        .map((o) => optAmount(o, ((o.quantity * sel(build, o.id)) / (parts || 1)) * f, !own && changed ? "swap" : null, parts > 1 ? `${sel(build, o.id)}/${parts} of the glass` : undefined));
    }
    const out: SopAmount[] = [];
    for (const o of gOpts) {
      const n = sel(build, o.id);
      const d = own ? 0 : b.defaults[o.id] ?? 0;
      if (!n && !d) continue;
      if (group.mode === "ONE") {
        if (n) out.push(optAmount(o, o.quantity * f, !own && !d ? "swap" : null));
        continue;
      }
      out.push(optAmount(o, o.quantity * n, pizzaFlag(own, n, d), n > 1 ? `${n} portions` : undefined));
    }
    return out;
  };
  const flagOf = (a: SopAmount[]): SopFlag => (a.some((x) => x.flag === "no") ? "no" : a.some((x) => x.flag) ? "extra" : null);
  const partial = (groups: string[]): SopPic => ({ kind: "build", productId: product.id, build: Object.fromEntries(Object.entries(build).filter(([id]) => groups.includes(opts.find((o) => o.id === id)?.group ?? ""))) });
  const when = showAll ? "Only what the ticket says" : undefined;

  if (type === "JUICE") {
    const fruit = amountsOf("FRUIT");
    // sweetness: the amount of sugar syrup, named by the customer's choice
    const sweet = amountsOf("SWEET").map((a) => ({ ...a, name: a.qty ? "Sugar syrup" : a.name, note: a.qty ? a.name : a.note }));
    const ice = amountsOf("ICE");
    const extra = amountsOf("EXTRA");
    const tips = [...new Set((showAll ? byGroup("FRUIT") : byGroup("FRUIT").filter((o) => sel(build, o.id))).map((o) => FRUIT_TIP[o.visual]).filter(Boolean))];
    const mixed = !showAll && fruit.length > 1;
    steps.push({
      key: "fruit",
      icon: "fruit",
      title: showAll ? "Prepare the fruit" : fruit.length > 1 ? "Prepare the fruits" : `Prepare the ${lc(fruit[0]?.name ?? "fruit")}`,
      text: `Wash, peel and cut into chunks, then weigh it.${tips.length ? ` ${tips.join(" ")}` : ""}${showAll || mixed ? " Two fruits = half a glass of each; three = a third of each." : ""}`,
      amounts: fruit,
      when,
      flag: flagOf(fruit),
    });
    const noSugar = !showAll && sweet.every((a) => !a.qty);
    steps.push({
      key: "blend",
      icon: "blend",
      title: `Blend ${s.blendSecs} sec`,
      text: noSugar ? `No sugar for this one. Blend the fruit ${s.blendSecs} seconds until smooth, no lumps.` : `Fruit and sugar syrup into the blender. Blend ${s.blendSecs} seconds until smooth, no lumps.`,
      amounts: sweet.filter((a) => a.qty > 0 || a.flag),
      secs: s.blendSecs,
      when,
      flag: flagOf(sweet),
    });
    const iceOpt = byGroup("ICE").find((o) => sel(build, o.id));
    const iceWord = iceOpt ? (/^no\b/i.test(iceOpt.name) || iceOpt.visual === "ice0" ? "none" : /less/i.test(iceOpt.name) || iceOpt.visual === "ice1" ? "less" : "normal") : "normal";
    steps.push({
      key: "ice",
      icon: "ice",
      title: showAll ? "Ice in the cup" : iceWord === "none" ? "No ice" : iceWord === "less" ? "A little ice" : "Ice in the cup",
      text: showAll ? "Normal: fill a third of the cup with crushed ice. Less: one small scoop. No ice: none." : iceWord === "none" ? "No ice in this one." : iceWord === "less" ? "One small scoop of crushed ice." : "Fill a third of the cup with crushed ice.",
      amounts: ice.filter((a) => a.flag).map((a) => ({ ...a, qty: 0, unit: "" })),
      flag: flagOf(ice),
    });
    steps.push({ key: "pour", icon: "pour", title: "Pour", text: "Pour over the ice, up to 1 cm below the rim.", amounts: [], pic: showAll ? undefined : { kind: "build", productId: product.id, build } });
    if (extra.length || showAll) steps.push({ key: "extra", icon: "garnish", title: "Extras on top", text: "Mint and lime go on top. Soda last, poured slowly so it stays fizzy.", amounts: extra, when, flag: flagOf(extra) });
    steps.push({ key: "lid", icon: "lid", title: "Lid, straw, label", text: "Lid on firmly, straw in, order label on. Hand it over straight away.", amounts: pack });
    sheet.stats.cookMins = null;
    sheet.stats.makes = "1 cup";
  } else {
    const sub = type === "SUB";
    const breadOpt = byGroup("BREAD").find((o) => sel(build, o.id));
    const toasted = showAll ? true : !breadOpt || (breadOpt.visual !== "soft" && !/soft|not toasted/i.test(breadOpt.name));
    const breadChanged = !own && !!breadOpt && !b.defaults[breadOpt.id];
    steps.push({
      key: "bread",
      icon: "bread",
      title: sub ? "Open the roll" : "Two slices",
      text: sub ? "Slice the roll along its length, not all the way through, so it opens like a book." : "Lay 2 slices of bread side by side.",
      amounts: food,
      pic: partial([]),
    });
    const groups: { key: string; icon: string; title: string; text: string }[] = [
      { key: "SAUCE", icon: "spread", title: "Spread the sauce", text: "Spread it edge to edge on both sides, so every bite has sauce." },
      { key: "MEAT", icon: "meat", title: "Meat", text: "Lay it evenly along the whole length, end to end." },
      { key: "CHEESE", icon: "cheese", title: "Cheese", text: "Over the meat, all the way along." },
      { key: "VEG", icon: "veg", title: "Veggies", text: "On top, spread evenly." },
    ];
    const done: string[] = [];
    for (const g of groups) {
      const a = amountsOf(g.key);
      done.push(g.key);
      if (!a.length) continue;
      steps.push({ key: lc(g.key), icon: g.icon, title: g.title, text: g.text, amounts: a, when, pic: showAll ? undefined : partial(done), flag: flagOf(a) });
    }
    if (toasted)
      steps.push({
        key: "toast",
        icon: "press",
        title: `Toast ${s.toastSecs} sec`,
        text: showAll ? `Toasted (most orders): close it and toast in the sandwich press for ${s.toastSecs} seconds, until golden and the cheese melts. Soft: skip the press.` : `Close it and toast in the sandwich press for ${s.toastSecs} seconds, until golden and the cheese melts.`,
        amounts: [],
        secs: s.toastSecs,
        flag: breadChanged ? "swap" : null,
      });
    else steps.push({ key: "toast", icon: "press", title: "Soft: don't toast", text: "The customer wants soft bread. Skip the sandwich press.", amounts: [], flag: breadChanged ? "swap" : null });
    steps.push({ key: "cut", icon: "knife", title: "Close & cut", text: sub ? "Close it, press gently and cut in half on a slant." : "Close it and cut corner to corner into 2 triangles.", amounts: [], pic: showAll ? undefined : { kind: "build", productId: product.id, build } });
    steps.push({ key: "wrap", icon: "wrap", title: "Wrap & label", text: "Wrap it tight in the paper, order label on, send it to the counter.", amounts: pack });
    sheet.stats.cookMins = null;
    sheet.stats.makes = sub ? "1 mini sub" : "1 sandwich";
    if (toasted) sheet.stats.makes += ` · toasted ${s.toastSecs}s`;
  }
  sheet.steps = steps;
  sheet.packaging = pack;
  sheet.need = showAll ? food : [...food, ...steps.flatMap((x) => (["bread", "lid", "wrap"].includes(x.key) ? [] : x.amounts))].filter((a) => a.flag !== "no" && a.qty > 0);
  sheet.hero = { kind: "build", productId: product.id, build };
  if (own)
    sheet.chart = BUILD_GROUPS[type]
      .map((g) => ({
        group: g.label,
        cols: [g.mode === "SHARE" ? "Full glass" : "1 portion"],
        rows: byGroup(g.key).filter((o) => o.quantity > 0).map((o) => ({ name: o.name, qty: [o.quantity], unit: o.unit, art: { kind: "option" as const, visual: o.visual } })),
      }))
      .filter((g) => g.rows.length);
}

const FRUIT_TIP: Record<string, string> = {
  watermelon: "Watermelon: take out the seeds.",
  papaya: "Papaya: scoop out the seeds.",
  pineapple: "Pineapple: cut off the skin and the hard core.",
  mango: "Mango: cut the cheeks off the stone.",
  avocado: "Avocado: scoop the flesh, no skin or stone.",
  passion: "Passion fruit: scoop out the pulp.",
  strawberry: "Strawberry: cut off the green tops.",
};

// ───────── everything else (recipe lines) ─────────

function recipeSteps(book: SopBook, sheet: SopSheet, product: CatProduct, kind: SopKind): void {
  const s = book.settings;
  const recipe = book.recipes[sheet.variantId ?? product.variants[0]?.id ?? ""] ?? [];
  const food = ingAmounts(book, recipe, (i) => !i.packaging);
  const pack = ingAmounts(book, recipe, (i) => i.packaging);
  const name = lc(product.name);
  const steps: SopStep[] = [];
  const own = book.products[product.id]?.sop;
  const has = (re: RegExp) => food.filter((a) => re.test(lc(a.name)));
  if (kind === "MOJITO") {
    const soda = has(/soda|sprite|7 ?up|tonic|\bwater\b/);
    const muddle = food.filter((a) => !soda.includes(a));
    const fruit = muddle.filter((a) => !/lime|lemon|mint|syrup|sugar/.test(lc(a.name)));
    steps.push({
      key: "muddle",
      icon: "muddle",
      title: "Muddle",
      text: `Lime wedges, mint${fruit.length ? `, ${fruit.map((a) => lc(a.name)).join(", ")}` : ""} and syrup into the cup. Press 5 or 6 times with the muddler to squeeze the lime and wake up the mint. Don't shred the mint: it goes bitter.`,
      amounts: muddle,
    });
    steps.push({ key: "ice", icon: "ice", title: "Crushed ice", text: "Fill the cup to the top with crushed ice.", amounts: [] });
    if (soda.length) steps.push({ key: "soda", icon: "soda", title: "Top with soda", text: "Pour slowly down the side so it stays fizzy.", amounts: soda });
    steps.push({ key: "stir", icon: "stir", title: "Lift & stir", text: "Stir from the bottom up 3 times, so the colour and the mint rise through the ice.", amounts: [] });
    steps.push({ key: "garnish", icon: "garnish", title: "Garnish", text: "A mint sprig and a lime wheel on top.", amounts: [] });
    steps.push({ key: "lid", icon: "lid", title: "Lid, straw, label", text: "Lid on firmly, straw in, order label on. Hand it over straight away.", amounts: pack });
    sheet.stats.makes = "1 cup";
  } else if (kind === "JUICE") {
    // fresh juices, Kuwwath and the drinks bar (shakes, iced coffee, Ice Milo, falooda, protein shakes)
    const catOf = new Map(recipe.map((r) => book.ingredients[r.ingredientId]).filter(Boolean).map((i) => [i.name, i.category]));
    const where = `${categoryOf(book, product.id)} ${name}`;
    const pick = (xs: SopAmount[], re: RegExp) => xs.filter((a) => re.test(lc(a.name)));
    const minus = (xs: SopAmount[], ...out: SopAmount[][]) => xs.filter((a) => !out.some((o) => o.includes(a)));
    const lid = () => steps.push({ key: "lid", icon: "lid", title: "Lid, straw, label", text: "Lid on firmly, straw in, order label on. Hand it over straight away.", amounts: pack });
    const notFruit = /syrup|sugar|\bwater\b|soda|mint|salt/;
    const squeeze = food.length > 0 && food.filter((a) => !notFruit.test(lc(a.name))).every((a) => /lime|lemon|orange/.test(lc(a.name)));
    const coffee = pick(food, /cold brew|coffee|espresso/);
    const iceCream = pick(food, /ice cream/);
    const milo = pick(food, /\bmilo\b/);
    if (/falooda/.test(where)) {
      const seeds = pick(food, /basil|sabja/);
      const layers = pick(food, /rose|sev|jelly/);
      const milk = pick(food, /milk|syrup|sugar/).filter((a) => !layers.includes(a));
      const top = minus(food, seeds, layers, milk, iceCream);
      steps.push({ key: "seeds", icon: "ice", title: "Soaked basil seeds", text: "Basil seeds soak in cold water for 15 minutes until they swell: keep a soaked tub ready in the chiller.", amounts: seeds });
      steps.push({ key: "layers", icon: "pour", title: "Layer the cup", text: "Rose syrup in the bottom, then the soaked seeds, the falooda noodles and the jelly.", amounts: layers });
      steps.push({ key: "milk", icon: "pour", title: "Chilled milk", text: "Stir the syrup into the cold milk and pour it slowly over the layers, up to two thirds of the cup.", amounts: milk });
      steps.push({ key: "icecream", icon: "garnish", title: "Ice cream on top", text: "A scoop of vanilla ice cream on top.", amounts: iceCream });
      if (top.length) steps.push({ key: "garnish", icon: "sprinkle", title: "Garnish", text: "Nuts, fruit and the cherry over the ice cream.", amounts: top });
      steps.push({ key: "lid", icon: "lid", title: "Lid, spoon, straw, label", text: "Dome lid on, falooda spoon and straw in, order label on. Hand it over straight away.", amounts: pack });
      sheet.checks = ["Clear layers: rose syrup at the bottom, ice cream on top", "Seeds soaked and swollen, not crunchy", "Lid, spoon, straw and label on"];
    } else if (milo.length) {
      const milk = minus(food, milo);
      steps.push({ key: "milo", icon: "stir", title: "Mix the Milo", text: "Milo into the cup with 2 tablespoons of hot water. Stir to a smooth paste, no lumps. Keep a spoonful of Milo back for the top.", amounts: milo });
      steps.push({ key: "milk", icon: "pour", title: "Milk in & stir", text: "Pour in the cold milk and stir until it's all one colour.", amounts: milk });
      steps.push({ key: "ice", icon: "ice", title: "Ice to the top", text: "Fill the cup to the top with ice cubes.", amounts: [] });
      steps.push({ key: "garnish", icon: "sprinkle", title: "Milo on top", text: "The spoonful of Milo powder over the ice: customers love the crunch.", amounts: [] });
      lid();
      sheet.checks = ["No lumps of Milo at the bottom", "Cup full of ice, Milo powder on top", "Lid, straw and label on"];
    } else if (coffee.length && !iceCream.length) {
      const milk = minus(food, coffee);
      steps.push({ key: "ice", icon: "ice", title: "Ice in the cup", text: "Fill the cup to the top with coffee ice (or ice cubes).", amounts: [] });
      steps.push({ key: "milk", icon: "pour", title: "Milk & syrup", text: "Stir the sweet part (syrup, condensed milk or chocolate) into the cold milk, then pour it over the ice up to two thirds.", amounts: milk });
      steps.push({ key: "coffee", icon: "pour", title: "Coffee on top", text: "Pour the cold brew slowly over the back of a spoon so it floats on the milk in a dark layer.", amounts: coffee });
      lid();
      sheet.checks = ["Two layers: milk below, coffee on top", "Cup full of ice", "Lid, straw and label on"];
    } else {
      if (squeeze) {
        const fruit = food.filter((a) => !notFruit.test(lc(a.name)));
        steps.push({ key: "fruit", icon: "squeeze", title: "Squeeze", text: "Roll each fruit on the board, cut in half and squeeze. Catch the pips.", amounts: fruit });
        steps.push({ key: "ice", icon: "ice", title: "Ice in the cup", text: "Fill a third of the cup with crushed ice.", amounts: [] });
        steps.push({ key: "blend", icon: "stir", title: "Mix", text: "The juice over the ice with the rest, then cold water up to 1 cm below the rim. Stir well (sugar only if the ticket says so).", amounts: minus(food, fruit) });
      } else {
        const fruit = food.filter((a) => catOf.get(a.name) === "FRUIT");
        const top = pick(food, /whipped cream|cherr/);
        const rest = minus(food, fruit, top);
        const tips = [fruit.some((a) => /date/.test(lc(a.name))) && "Take the stones out of the dates.", fruit.some((a) => /banana/.test(lc(a.name))) && "Peel the banana."].filter(Boolean);
        if (fruit.length) steps.push({ key: "fruit", icon: "fruit", title: fruit.length > 1 ? "Prepare the fruits" : `Prepare the ${lc(fruit[0].name)}`, text: `Wash, peel and cut into chunks, then weigh it.${tips.length ? ` ${tips.join(" ")}` : ""}`, amounts: fruit });
        steps.push({ key: "blend", icon: "blend", title: `Blend ${s.blendSecs} sec`, text: `${fruit.length ? "Into the blender with the rest" : "Everything into the blender"}. Blend ${s.blendSecs} seconds until smooth, no lumps.`, amounts: rest, secs: s.blendSecs });
        if (!iceCream.length) steps.push({ key: "ice", icon: "ice", title: "Ice in the cup", text: "Fill a third of the cup with crushed ice.", amounts: [] });
        steps.push({ key: "pour", icon: "pour", title: "Pour", text: iceCream.length ? "Pour into the cup, up to 1 cm below the rim." : "Pour over the ice, up to 1 cm below the rim.", amounts: [] });
        if (top.length) steps.push({ key: "garnish", icon: "garnish", title: "Top it", text: "Whipped cream swirl on top, cherry on the cream.", amounts: top });
      }
      lid();
    }
    sheet.stats.makes = "1 cup";
  } else if (kind === "DRINK") {
    steps.push({ key: "fridge", icon: "fridge", title: "From the fridge", text: "Take a cold one from the fridge. Check the seal isn't broken.", amounts: [...food, ...pack] });
    steps.push({ key: "hand", icon: "check", title: "Wipe & hand over", text: "Wipe the bottle and send it with the order.", amounts: [] });
    sheet.stats.makes = "1";
  } else if (kind === "SIDE") {
    const lasagna = /lasagn/.test(name);
    const garlic = /garlic/.test(name);
    const mins = own?.mins && own.mins > 0 ? own.mins : lasagna ? 12 : garlic ? 5 : 6;
    const temp = own?.temp && own.temp > 0 ? own.temp : lasagna ? 200 : s.sidesTemp;
    steps.push({ key: "take", icon: "tray", title: "Take out", text: "Take it from the chiller and check the date label. Onto a baking tray.", amounts: food });
    steps.push({
      key: "heat",
      icon: "oven",
      title: `Heat ${mins} min`,
      text: lasagna
        ? `Into the oven at ${temp} °C. Cover with foil for the first half so the top doesn't burn. It must be hot in the middle: 75 °C.`
        : garlic
          ? `Into the oven at ${temp} °C until golden and crisp at the edges.`
          : `Into the oven at ${temp} °C until hot all the way through.`,
      amounts: [],
      mins,
      temp,
    });
    steps.push({ key: "pack", icon: "box", title: "Pack & label", text: "Into the box or tray, lid on, order label on. Send it to the counter.", amounts: pack });
    sheet.stats.cookMins = mins;
    sheet.stats.temp = temp;
    sheet.stats.makes = "1 portion";
  } else {
    const sub = kind === "SUB" || kind === "SANDWICH";
    steps.push({ key: "take", icon: "tray", title: "Get ready", text: "Have everything ready on the board, weighed.", amounts: food });
    if (sub) steps.push({ key: "fill", icon: "bread", title: "Fill", text: "Sauce edge to edge, then meat, cheese and veggies, evenly from end to end.", amounts: [] });
    else steps.push({ key: "make", icon: "check", title: "Make it", text: "Make it as you were shown, so it looks like the photo.", amounts: [] });
    steps.push({ key: "pack", icon: sub ? "wrap" : "box", title: "Pack & label", text: "Pack it, order label on, send it to the counter.", amounts: pack });
  }
  sheet.steps = steps;
  sheet.need = food;
  sheet.packaging = pack;
  sheet.hero = null;
}

// ───────── putting it together ─────────

function applyOwn(sheet: SopSheet, own: ProductSop | null | undefined) {
  if (!own) return;
  const edits = own.edits ?? {};
  // the owner's steps go in first (so "after a hidden step" still lands in the right place), then hidden ones go
  let steps = [...sheet.steps];
  for (const [i, x] of (own.extra ?? []).entries()) {
    if (!x.title?.trim()) continue;
    const step: SopStep = { key: `own${i}`, icon: "note", title: x.title.trim(), text: (x.text ?? "").trim(), amounts: [], custom: true, ...(x.mins && x.mins > 0 ? { mins: x.mins } : {}) };
    if (!x.after) {
      const firstOwn = steps.findIndex((st) => !st.custom);
      steps.splice(Math.max(0, firstOwn), 0, step);
      continue;
    }
    let at = steps.findIndex((st) => st.key === x.after);
    if (at < 0) at = steps.length - 1;
    while (steps[at + 1]?.custom) at++; // after any steps already added there
    steps.splice(at + 1, 0, step);
  }
  steps = steps
    .map((st) => {
      const e = edits[st.key];
      if (e?.hide) return null;
      return e?.text?.trim() ? { ...st, text: e.text.trim() } : st;
    })
    .filter((x): x is SopStep => !!x);
  sheet.steps = steps;
  sheet.checks = [...sheet.checks, ...(own.checks ?? []).map((c) => c.trim()).filter(Boolean)];
  if (own.note?.trim()) sheet.note = own.note.trim();
}

/** The recipe sheet for one menu item (or one order line) */
export function sopSheet(cat: Catalog, book: SopBook, choice: SopChoice, opts: { fromOrder?: boolean } = {}): SopSheet | null {
  const product = choice.productId ? cat.products.find((p) => p.id === choice.productId) : undefined;
  if (choice.productId && !product) return null;
  const own = product ? book.products[product.id]?.sop ?? null : null;
  const pizzaSizes = product?.kind === "PIZZA" ? product.variants.filter((v) => v.sizeId).map((v) => ({ id: v.sizeId!, variantId: v.id, label: v.name })) : [];
  // other items with sizes (a Regular 350 ml / Large 450 ml juice): the book's size switch picks the variant
  const itemSizes = product && product.kind === "ITEM" && product.variants.length > 1 ? product.variants : [];
  const pickedSize = itemSizes.find((v) => v.id === choice.sizeId);
  const sizeId = pickedSize ? null : choice.sizeId ?? (product?.kind === "PIZZA" ? pizzaSizes.find((x) => x.variantId === choice.variantId)?.id ?? pizzaSizes[0]?.id : null) ?? (product ? null : cat.sizes.find((s) => s.inBuilder)?.id ?? null);
  const kind = sopKind(cat, book, product, sizeId);
  const variant = product?.kind === "PIZZA" ? product.variants.find((v) => v.sizeId === sizeId) : pickedSize ?? product?.variants.find((v) => v.id === choice.variantId) ?? product?.variants[0];
  const isPizza = kind === "PIZZA" || kind === "DETROIT";
  const crustId = isPizza && kind === "PIZZA" ? choice.crustId ?? cat.crusts[0]?.id ?? null : null;
  const sheet: SopSheet = {
    productId: product?.id ?? null,
    name: product?.name ?? (kind === "DETROIT" ? "Your own Detroit" : "Your own pizza"),
    kind,
    section: sectionOf(book, product?.id ?? null),
    variant: "",
    sizes: isPizza ? (product ? pizzaSizes.map((x) => ({ id: x.id, label: x.label })) : cat.sizes.filter((s) => s.inBuilder).map((s) => ({ id: s.id, label: s.name }))) : itemSizes.map((v) => ({ id: v.id, label: v.name })),
    crusts: kind === "PIZZA" ? cat.crusts.map((c) => ({ id: c.id, label: c.name })) : [],
    sizeId: isPizza ? sizeId : itemSizes.length ? variant?.id ?? null : null,
    crustId,
    variantId: variant?.id ?? null,
    stats: { handsOn: HANDS_ON[kind], cookMins: own?.mins && own.mins > 0 ? own.mins : null, temp: own?.temp && own.temp > 0 ? own.temp : null, makes: null },
    hero: null,
    need: [],
    packaging: [],
    steps: [],
    checks: [...CHECKS[kind]],
    hygiene: book.settings.hygiene ?? [],
    note: null,
    parts: [],
    chart: [],
    changed: false,
  };

  if (isPizza) {
    const size = cat.sizes.find((s) => s.id === sizeId);
    if (!size) return null;
    const preset = product?.toppings ?? {};
    const toppings = choice.toppings ?? preset;
    pizzaSteps(cat, book, sheet, size, toppings, preset, !product, !!opts.fromOrder);
    const crust = cat.crusts.find((c) => c.id === crustId);
    sheet.variant = [size.name, kind === "PIZZA" ? crust?.name : null].filter(Boolean).join(" · ");
    if (!product) sheet.chart = pizzaChart(cat, book);
  } else if (kind === "COMBO" && product) {
    sheet.parts = product.slots.map((s) => {
      const o = s.options[0];
      return { label: `${s.quantity > 1 ? `${s.quantity}× ` : ""}${s.label}`, productId: o?.productId ?? "", sizeId: o?.sizeId ?? null, variantId: o?.variantId ?? null };
    }).filter((x) => x.productId);
    sheet.variant = "Deal";
  } else if (product?.build) {
    const build = choice.build ?? product.build.defaults;
    builderSteps(cat, book, sheet, product, build, product.build.own, !!opts.fromOrder);
    sheet.variant = variant?.name ?? "";
  } else if (product) {
    recipeSteps(book, sheet, product, kind);
    sheet.variant = variant?.name ?? "";
  }

  if (choice.addons && Object.keys(choice.addons).length) {
    const adds = Object.entries(choice.addons)
      .filter(([, n]) => n > 0)
      .map(([id, n]) => ({ name: cat.addons.find((a) => a.id === id)?.name ?? "Add-on", qty: n, unit: "pcs", flag: "extra" as SopFlag }));
    if (adds.length) sheet.steps.push({ key: "addons", icon: "box", title: "Add-ons", text: "Send these with it.", amounts: adds, flag: "extra" });
  }
  sheet.changed = !!opts.fromOrder && sheet.steps.some((s) => s.flag || s.amounts.some((a) => a.flag));
  applyOwn(sheet, own);
  return sheet;
}

/** Grams for one portion of every pizza topping on every size, plus the dough */
function pizzaChart(cat: Catalog, book: SopBook): SopChart[] {
  const sizes = cat.sizes.filter((s) => s.inBuilder);
  const cols = sizes.map((s) => s.short);
  const house = book.crusts[cat.crusts[0]?.id ?? ""];
  return [
    { group: "Dough", cols, rows: [{ name: (house?.doughId && book.ingredients[house.doughId]?.name) || "Pizza dough", qty: sizes.map((s) => Math.round(s.doughGrams * (house?.doughFactor ?? 1))), unit: "g" }] },
    ...PIZZA_GROUPS.map((g) => ({
      group: g === "EXTRA" ? "Finish" : g[0] + lc(g.slice(1)),
      cols,
      rows: cat.toppings.filter((t) => t.group === g).map((t: CatTopping) => ({ name: t.name, qty: sizes.map((s) => t.sizes[s.id]?.grams ?? 0), unit: "g", art: { kind: "topping" as const, visual: t.visual } })),
    })).filter((x) => x.rows.length),
  ];
}

/** A sheet for one order line from the kitchen screen. Deals give one sheet per item inside. */
export function sopForLine(cat: Catalog, book: SopBook, line: Partial<CartLine> | null, rewardProduct?: string | null): { label: string; sheet: SopSheet }[] {
  if (!line) return [];
  if (line.kind === "COMBO" && Array.isArray(line.picks)) {
    return line.picks
      .map((p: ComboPick) => {
        const prod = cat.products.find((x) => x.id === p.productId);
        const sheet = sopSheet(cat, book, { productId: p.productId, sizeId: p.sizeId, variantId: p.variantId, crustId: p.crustId, toppings: p.toppings }, { fromOrder: true });
        return sheet ? { label: prod?.name ?? sheet.name, sheet } : null;
      })
      .filter((x): x is { label: string; sheet: SopSheet } => !!x);
  }
  const productId = rewardProduct ?? line.productId ?? null;
  const sheet = sopSheet(cat, book, { productId, variantId: line.variantId, sizeId: line.sizeId, crustId: line.crustId, toppings: line.toppings, build: line.build, addons: line.addons }, { fromOrder: true });
  return sheet ? [{ label: sheet.name, sheet }] : [];
}

/** Every menu item's sheet in the book, by kitchen section, in menu order */
export function sopIndex(cat: Catalog, book: SopBook) {
  const out: { id: string; name: string; items: { productId: string | null; name: string; kind: SopKind; sizeId?: string | null; art: string | null; image: string | null }[] }[] = book.sections.map((s) => ({ id: s.id, name: s.name, items: [] }));
  const push = (sec: string, item: (typeof out)[number]["items"][number]) => (out.find((x) => x.id === sec) ?? out[out.length - 1])?.items.push(item);
  const catOrder = new Map(cat.categories.map((c, i) => [c.id, i]));
  const products = cat.products.map((p, i) => ({ p, i })).sort((a, b) => (catOrder.get(a.p.categoryId) ?? 99) - (catOrder.get(b.p.categoryId) ?? 99) || a.i - b.i).map((x) => x.p);
  for (const p of products) {
    if (p.kind === "COMBO") continue;
    push(sectionOf(book, p.id), { productId: p.id, name: p.name, kind: sopKind(cat, book, p), art: p.art, image: p.image });
  }
  const custom = cat.sizes.find((s) => s.inBuilder);
  if (custom && cat.products.some((p) => p.kind === "PIZZA")) push(book.customPizzaSection, { productId: null, name: "Build your own pizza", kind: "PIZZA", sizeId: custom.id, art: null, image: null });
  const deals = cat.products.filter((p) => p.kind === "COMBO");
  return { sections: out.filter((s) => s.items.length), deals: deals.map((d) => ({ productId: d.id, name: d.name })) };
}
