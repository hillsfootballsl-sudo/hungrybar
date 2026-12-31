// Nutrition facts. Runs in the browser (live numbers in the builder, menu and cart) and on the server.
// Values are worked out from our recipe grams × standard food-table values per ingredient
// (per 100 g / 100 ml, or per piece). The owner can override any ingredient in Admin → Stock → Nutrition.
import { buildNutrition, lineBuild } from "./build";
import type { CartLine, Catalog, CatProduct, CatTopping } from "./types";

export interface Nut {
  kcal: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
  fibre: number; // g
  sugar: number; // g
  sodium: number; // mg
}
export const NUT_KEYS = ["kcal", "protein", "carbs", "fat", "fibre", "sugar", "sodium"] as const;
export const ZERO: Nut = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0, sodium: 0 };

/** Reference intakes for an average adult (2,000 kcal), used for the "% of your day" figures */
export const DAILY: Nut = { kcal: 2000, protein: 50, carbs: 260, fat: 70, fibre: 30, sugar: 90, sodium: 2300 };

export const addNut = (a: Nut, b: Nut, f = 1): Nut => ({
  kcal: a.kcal + b.kcal * f,
  protein: a.protein + b.protein * f,
  carbs: a.carbs + b.carbs * f,
  fat: a.fat + b.fat * f,
  fibre: a.fibre + b.fibre * f,
  sugar: a.sugar + b.sugar * f,
  sodium: a.sodium + b.sodium * f,
});
export const scaleNut = (a: Nut, f: number) => addNut(ZERO, a, f);
/** Small numbers for the catalog sent to the browser */
export const tidy = (a: Nut, digits = 4): Nut => {
  const r = (n: number) => Number(n.toPrecision(digits));
  return { kcal: r(a.kcal), protein: r(a.protein), carbs: r(a.carbs), fat: r(a.fat), fibre: r(a.fibre), sugar: r(a.sugar), sodium: r(a.sodium) };
};

// ───────── Standard values ─────────
// [name pattern, per ("100" = per 100 g or ml, "pc" = per piece), kcal, protein, carbs, fat, fibre, sugar, sodium mg, benefit]
type Row = [RegExp, "100" | "pc", number, number, number, number, number, number, number, string?];
const TABLE: Row[] = [
  // drinks bar, falooda and gym menu (checked before the general rows below, so "peanut butter" isn't butter)
  [/monin/, "100", 330, 0, 82, 0, 0, 82, 10],
  [/chocolate milk|choco(late)? flavou?red milk/, "100", 85, 3.2, 12.5, 2.6, 0.4, 11, 50, "Calcium and protein from milk"],
  [/milo/, "100", 410, 11, 68, 9, 5, 45, 150],
  [/\bdates?\b/, "100", 282, 2.5, 75, 0.4, 8, 63, 2, "Natural fruit sugar, fibre and potassium"],
  [/ice cream|kulfi/, "100", 207, 3.5, 24, 11, 0.7, 21, 80, "Calcium from milk"],
  [/whey/, "100", 380, 78, 8, 6, 0, 5, 200, "Fast-digesting protein that helps muscles recover after training"],
  [/skim(med)? milk powder|non.?fat milk powder/, "100", 360, 35, 52, 1, 0, 52, 550, "Milk protein and calcium, almost no fat"],
  [/milk powder|powdered milk/, "100", 496, 26, 38, 27, 0, 38, 370, "Milk protein and calcium"],
  [/condensed milk/, "100", 321, 7.9, 54, 8.7, 0, 54, 127],
  [/low.?fat milk|skim(med)? milk/, "100", 46, 3.4, 4.9, 1.5, 0, 4.9, 44, "Calcium and protein, lighter in fat"],
  [/peanut butter/, "100", 588, 25, 20, 50, 6, 9, 17, "Plant protein and good fats"],
  [/\boats?\b|oatmeal/, "100", 389, 13, 66, 7, 10, 1, 2, "Slow-release energy and beta-glucan fibre"],
  [/whipped cream/, "100", 257, 3.2, 12.5, 22, 0, 12.5, 27],
  [/coffee/, "100", 2, 0.3, 0, 0, 0, 0, 5, "Natural caffeine for a lift"],
  [/cocoa/, "100", 228, 20, 58, 14, 37, 1.8, 21, "Fibre and antioxidants"],
  [/hershey|chocolate sauce|chocolate syrup/, "100", 256, 2.6, 62, 0.5, 2.6, 51, 50],
  [/oreo|cookie|biscuit/, "pc", 53, 0.5, 8.3, 2.3, 0.3, 4.2, 45],
  [/kithul|treacle|jaggery/, "100", 290, 0, 75, 0, 0, 72, 10],
  [/cashew/, "100", 553, 18, 30, 44, 3.3, 6, 12, "Good fats, magnesium and protein"],
  [/almond/, "100", 579, 21, 22, 50, 12.5, 4.4, 1, "Vitamin E, fibre and protein"],
  [/pistachio/, "100", 560, 20, 28, 45, 10, 7.7, 1, "Protein, fibre and potassium"],
  [/raisin|sultana/, "100", 299, 3.1, 79, 0.5, 3.7, 59, 11, "Iron and natural sweetness"],
  [/tutti.?frutti|candied/, "100", 320, 0.3, 82, 0.1, 1.5, 75, 80],
  [/basil seed|sabja|chia/, "100", 440, 15, 42, 25, 38, 0, 10, "Fibre that keeps you full"],
  [/falooda sev|vermicelli/, "100", 110, 3.4, 24, 0.4, 1, 0.5, 5],
  [/jelly/, "100", 62, 1.2, 14, 0, 0, 13, 40],
  [/lychee/, "pc", 7, 0.1, 1.7, 0, 0.1, 1.5, 0],
  [/cherry/, "pc", 8, 0.1, 2, 0, 0, 1.8, 0],
  [/banana/, "pc", 105, 1.3, 27, 0.4, 3.1, 14, 1, "Potassium and quick energy for training"],
  [/\beggs?\b/, "pc", 72, 6.3, 0.4, 4.8, 0, 0.2, 71, "Complete protein with all nine essential amino acids"],
  [/salad|lettuce|cucumber/, "100", 15, 0.8, 3, 0.2, 1.2, 1.7, 8, "Fresh greens: fibre, vitamins and water"],
  [/ginger/, "100", 80, 1.8, 18, 0.8, 2, 1.7, 13, "Ginger: a warming kick that's kind to digestion"],
  [/lasagn.*beef|beef.*lasagn/, "pc", 600, 34, 42, 30, 3, 8, 1150, "Protein and iron from beef, plus cheese"],
  [/lasagn/, "pc", 530, 33, 42, 22, 3, 8, 1100, "Protein from chicken and cheese"],
  [/garlic bread/, "pc", 150, 3.5, 18, 7, 0.8, 1.5, 230],
  [/sub roll|hot ?dog roll|burger bun|bun\b/, "pc", 270, 9, 50, 3.5, 2, 5, 480],
  [/bread/, "pc", 80, 2.7, 15, 1, 0.8, 1.5, 150],
  [/bread/, "100", 265, 9, 49, 3.2, 2.7, 5, 490],
  [/dough/, "100", 245, 7.5, 47, 3, 1.9, 1.5, 480, "Freshly made dough: slow-release energy from wheat"],
  [/flour/, "100", 364, 10, 76, 1, 2.7, 0.3, 2],
  [/bbq|barbecue/, "100", 170, 0.8, 41, 0.6, 0.9, 33, 1000],
  [/pesto/, "100", 450, 5, 6, 45, 2, 1, 900],
  [/white sauce|alfredo|bechamel/, "100", 150, 3, 8, 12, 0.2, 4, 400],
  [/peri|chil+i sauce|hot sauce|sriracha/, "100", 60, 1, 12, 1, 1, 8, 1200],
  [/curry/, "100", 110, 2, 9, 7, 2, 4, 600],
  [/tomato sauce|pizza sauce|marinara|passata|tomato paste/, "100", 35, 1.4, 6.5, 0.5, 1.6, 4, 350, "Cooked tomatoes give lycopene, an antioxidant"],
  [/mayo/, "100", 680, 1, 0.6, 75, 0, 0.6, 635],
  [/ketchup/, "100", 100, 1.2, 25, 0.1, 0.3, 22, 900],
  [/mozzarella/, "100", 300, 22, 2.5, 22, 0, 1, 620, "Protein and calcium for strong muscles and bones"],
  [/cheddar/, "100", 403, 25, 1.3, 33, 0, 0.5, 650, "Protein and calcium"],
  [/parmesan|parmigiano/, "100", 431, 38, 4, 29, 0, 0.9, 1600, "Protein and calcium"],
  [/feta/, "100", 264, 14, 4, 21, 0, 4, 1100, "Protein and calcium"],
  [/paneer|cottage cheese/, "100", 296, 18, 3.5, 23, 0, 2, 20, "Vegetarian protein and calcium"],
  [/cheese/, "100", 330, 22, 2, 26, 0, 1, 650, "Protein and calcium"],
  [/pepperoni|salami/, "100", 470, 21, 2, 42, 0, 1, 1650, "Protein and vitamin B12"],
  [/sausage|frank/, "100", 250, 14, 3, 20, 0, 1, 800, "Protein"],
  [/nugget/, "100", 296, 15, 16, 19, 1, 0, 600, "Protein"],
  [/chicken/, "100", 180, 26, 3, 7, 0.3, 1.5, 450, "Lean protein that helps build and repair muscle"],
  [/beef|mutton|lamb/, "100", 250, 24, 2, 16, 0, 0.5, 400, "Protein, iron and vitamin B12"],
  [/prawn|shrimp/, "100", 99, 24, 0.2, 0.3, 0, 0, 400, "Lean protein, very low in fat"],
  [/tuna|fish|salmon/, "100", 130, 26, 0, 3, 0, 0, 350, "Lean protein and omega-3"],
  [/\beggs?\b/, "100", 155, 13, 1.1, 11, 0, 1.1, 124, "Complete protein"],
  [/red (bell )?pepper|red capsicum/, "100", 31, 1, 6, 0.3, 2.1, 4.2, 4, "Very rich in vitamins C and A"],
  [/yellow (bell )?pepper/, "100", 27, 1, 6.3, 0.2, 0.9, 4, 2, "Rich in vitamin C"],
  [/bell pepper|capsicum|green pepper/, "100", 22, 0.9, 4.8, 0.2, 1.7, 2.4, 3, "Vitamin C and fibre"],
  [/jalap|green chil+i|chil+i/, "100", 29, 0.9, 6.5, 0.4, 2.8, 4, 3, "Vitamin C, and capsaicin for the heat"],
  [/onion/, "100", 40, 1.1, 9.3, 0.1, 1.7, 4.2, 4, "Prebiotic fibre and antioxidants"],
  [/mushroom/, "100", 22, 3.1, 3.3, 0.3, 1, 2, 5, "B vitamins and selenium, very light"],
  [/olive oil|oil\b/, "100", 884, 0, 0, 100, 0, 0, 0],
  [/olive/, "100", 115, 0.8, 6, 10.7, 3.2, 0, 735, "Heart-friendly unsaturated fats"],
  [/corn/, "100", 86, 3.3, 19, 1.4, 2.7, 6.3, 15, "Fibre and B vitamins"],
  [/spinach/, "100", 23, 2.9, 3.6, 0.4, 2.2, 0.4, 79, "Iron, folate and vitamin K"],
  [/pineapple/, "100", 50, 0.5, 13, 0.1, 1.4, 10, 1, "Vitamin C and manganese"],
  [/tomato/, "100", 18, 0.9, 3.9, 0.2, 1.2, 2.6, 5, "Vitamin C and lycopene"],
  [/basil|oregano|parsley|coriander|herb/, "100", 23, 3.2, 2.7, 0.6, 1.6, 0.3, 4],
  [/garlic/, "100", 149, 6.4, 33, 0.5, 2.1, 1, 17],
  [/mint/, "100", 70, 3.8, 15, 0.9, 8, 0, 31],
  [/watermelon/, "100", 30, 0.6, 7.6, 0.2, 0.4, 6.2, 1, "Hydrating, with vitamin C and lycopene"],
  [/mango/, "100", 60, 0.8, 15, 0.4, 1.6, 13.7, 1, "Vitamins A and C"],
  [/papaya/, "100", 43, 0.5, 11, 0.3, 1.7, 7.8, 8, "Vitamin C and folate"],
  [/avocado/, "100", 160, 2, 8.5, 14.7, 6.7, 0.7, 7, "Heart-healthy fats, fibre and potassium"],
  [/lime|lemon/, "100", 30, 0.7, 10.5, 0.2, 2.8, 1.7, 2, "Vitamin C"],
  [/passion/, "100", 97, 2.2, 23, 0.7, 10.4, 11, 28, "Fibre and vitamin C"],
  [/strawberr/, "100", 32, 0.7, 7.7, 0.3, 2, 4.9, 1, "Vitamin C and antioxidants"],
  [/banana/, "100", 89, 1.1, 23, 0.3, 2.6, 12, 1, "Potassium"],
  [/orange/, "100", 47, 0.9, 12, 0.1, 2.4, 9, 0, "Vitamin C"],
  [/apple/, "100", 52, 0.3, 14, 0.2, 2.4, 10, 1, "Fibre"],
  [/sugar syrup|simple syrup/, "100", 260, 0, 65, 0, 0, 65, 0],
  [/syrup/, "100", 330, 0, 82, 0, 0, 82, 10],
  [/honey/, "100", 304, 0.3, 82, 0, 0.2, 82, 4],
  [/sugar/, "100", 387, 0, 100, 0, 0, 100, 0],
  [/soda water|sparkling water|water|\bice\b/, "100", 0, 0, 0, 0, 0, 0, 0],
  [/water/, "pc", 0, 0, 0, 0, 0, 0, 0],
  [/cola|soft drink|coke|sprite|fanta|soda/, "100", 42, 0, 10.6, 0, 0, 10.6, 4],
  [/ice cream/, "100", 207, 3.5, 24, 11, 0.7, 21, 80],
  [/yog(h)?urt|curd/, "100", 61, 3.5, 4.7, 3.3, 0, 4.7, 46, "Protein and probiotics"],
  [/milk/, "100", 64, 3.3, 4.8, 3.6, 0, 4.8, 44, "Calcium and protein"],
  [/butter/, "100", 717, 0.9, 0.1, 81, 0, 0.1, 640],
  [/chocolate/, "100", 546, 4.9, 61, 31, 7, 48, 24],
  [/fries|chips/, "100", 312, 3.4, 41, 15, 3.8, 0.3, 210],
  [/potato/, "100", 77, 2, 17, 0.1, 2.2, 0.8, 6, "Potassium"],
  [/salt/, "100", 0, 0, 0, 0, 0, 0, 38758],
];
// When the name matches nothing, a typical value for its stock category (grams/ml only)
const BY_CATEGORY: Record<string, Row> = {
  DOUGH: [/./, "100", 245, 7.5, 47, 3, 1.9, 1.5, 480],
  MEAT: [/./, "100", 200, 22, 2, 12, 0, 1, 500, "Protein"],
  CHEESE: [/./, "100", 330, 22, 2, 26, 0, 1, 650, "Protein and calcium"],
  VEG: [/./, "100", 25, 1, 5, 0.2, 2, 2.5, 10, "Vitamins and fibre"],
  FRUIT: [/./, "100", 50, 0.7, 12, 0.2, 1.8, 9, 2, "Vitamins and fibre"],
  SAUCE: [/./, "100", 80, 1, 12, 3, 1, 7, 600],
};

export type NutSource = "custom" | "standard" | "category" | "none";
export interface IngredientNut {
  per: Nut | null; // per 100 g/ml, or per piece for "pcs"
  benefit: string | null;
  source: NutSource;
}

const rowNut = (r: Row): Nut => ({ kcal: r[2], protein: r[3], carbs: r[4], fat: r[5], fibre: r[6], sugar: r[7], sodium: r[8] });

export function standardNutrition(name: string, category: string, unit: string): { per: Nut; benefit: string | null; source: "standard" | "category" } | null {
  const want = unit === "pcs" ? "pc" : "100";
  const n = name.toLowerCase();
  const hit = TABLE.find((r) => r[1] === want && r[0].test(n));
  if (hit) return { per: rowNut(hit), benefit: hit[9] ?? null, source: "standard" };
  const c = want === "100" ? BY_CATEGORY[category] : undefined;
  return c ? { per: rowNut(c), benefit: c[9] ?? null, source: "category" } : null;
}

/** An ingredient's nutrition: the owner's own numbers if saved, else the standard value for its name */
export function ingredientNutrition(i: { name: string; category: string; unit: string; isPackaging: boolean; nutrition: unknown; benefit: string | null }): IngredientNut {
  if (i.isPackaging || i.category === "PACKAGING") return { per: ZERO, benefit: null, source: "none" };
  const std = standardNutrition(i.name, i.category, i.unit);
  const own = i.nutrition && typeof i.nutrition === "object" ? (i.nutrition as Partial<Nut>) : null;
  if (own && typeof own.kcal === "number") {
    const per = { ...ZERO };
    for (const k of NUT_KEYS) per[k] = Number(own[k]) || 0;
    return { per, benefit: i.benefit ?? std?.benefit ?? null, source: "custom" };
  }
  if (std) return { per: std.per, benefit: i.benefit ?? std.benefit, source: std.source };
  return { per: null, benefit: i.benefit ?? null, source: "none" };
}

/** Nutrition of `qty` (g, ml or pcs) of an ingredient */
export function amountNut(n: IngredientNut, unit: string, qty: number): Nut | null {
  if (!n.per) return null;
  return scaleNut(n.per, unit === "pcs" ? qty : qty / 100);
}

// ───────── Whole items ─────────
export interface ItemNutrition {
  total: Nut; // one whole item (whole pizza)
  servings: number; // people it serves (pizzas), else 1
  perServing: Nut;
  benefits: { name: string; text: string }[];
  complete: boolean; // false if some ingredient has no nutrition data
}

/** Nutrition of one unit of a cart line (pizza, item or combo). Null when we can't work it out. */
export function lineNutrition(cat: Catalog, line: Pick<CartLine, "kind" | "productId" | "variantId" | "sizeId" | "crustId" | "toppings" | "addons" | "picks" | "build">): ItemNutrition | null {
  if (line.kind === "COMBO") {
    let total = ZERO;
    let complete = true;
    const benefits: ItemNutrition["benefits"] = [];
    for (const p of line.picks ?? []) {
      const prod = cat.products.find((x) => x.id === p.productId);
      if (!prod) continue;
      const n =
        prod.kind === "PIZZA"
          ? lineNutrition(cat, { kind: "PIZZA", productId: prod.id, sizeId: p.sizeId, crustId: p.crustId, toppings: p.toppings ?? prod.toppings })
          : lineNutrition(cat, { kind: "ITEM", productId: prod.id, variantId: p.variantId ?? prod.variants[0]?.id });
      if (!n) return null;
      total = addNut(total, n.total);
      complete &&= n.complete;
      for (const b of n.benefits) if (!benefits.some((x) => x.name === b.name)) benefits.push(b);
    }
    return { total, servings: 1, perServing: total, benefits: benefits.slice(0, 4), complete };
  }
  if (line.kind === "PIZZA") {
    const size = cat.sizes.find((s) => s.id === line.sizeId);
    if (!size) return null;
    const crust = size.shape === "RECT" ? cat.crusts[0] : cat.crusts.find((c) => c.id === line.crustId) ?? cat.crusts[0];
    if (!crust?.nut) return null;
    let total = scaleNut(crust.nut, size.doughGrams);
    let complete = true;
    const parts: { name: string; text: string | null; grams: number }[] = [];
    for (const t of cat.toppings) {
      const n = line.toppings?.[t.id] ?? 0;
      const g = (t.sizes[size.id]?.grams ?? 0) * n;
      if (n <= 0 || !g) continue;
      if (!t.nut) {
        complete = false;
        continue;
      }
      total = addNut(total, t.nut, g);
      parts.push({ name: t.name, text: t.benefit, grams: g });
    }
    const product = line.productId ? cat.products.find((p) => p.id === line.productId) : undefined;
    const variant = product?.variants.find((v) => v.sizeId === size.id);
    if (variant?.nut) total = addNut(total, variant.nut);
    const servings = Math.max(1, size.persons);
    const benefits = parts
      .filter((p) => p.text)
      .sort((a, b) => b.grams - a.grams)
      .map((p) => ({ name: p.name, text: p.text! }));
    if (crust.benefit && benefits.length < 4) benefits.push({ name: "Our dough", text: crust.benefit });
    return { total, servings, perServing: scaleNut(total, 1 / servings), benefits: benefits.slice(0, 4), complete };
  }
  const product = cat.products.find((p) => p.id === line.productId);
  if (product?.build) {
    const b = buildNutrition(cat, product, lineBuild(product, line), line.variantId);
    if (!b) return null;
    const benefits: ItemNutrition["benefits"] = [];
    for (const o of cat.buildOptions ?? []) {
      if (o.builder === product.build.type && o.benefit && (lineBuild(product, line)[o.id] ?? 0) > 0 && !benefits.some((x) => x.text === o.benefit)) benefits.push({ name: o.name, text: o.benefit });
    }
    return { total: b.total, servings: 1, perServing: b.total, benefits: benefits.slice(0, 4), complete: b.complete };
  }
  const v = product?.variants.find((x) => x.id === line.variantId) ?? product?.variants[0];
  if (!v?.nut) return null;
  let total = v.nut;
  for (const [aid, n] of Object.entries(line.addons ?? {})) {
    const a = cat.addons.find((x) => x.id === aid);
    if (a?.nut && n > 0) total = addNut(total, a.nut, n);
  }
  return { total, servings: 1, perServing: total, benefits: v.benefits ?? [], complete: true };
}

/** The usual way a menu item is ordered: pizzas with their preset toppings in a given size */
export function productNutrition(cat: Catalog, p: CatProduct, sizeId?: string, crustId?: string, variantId?: string): ItemNutrition | null {
  if (p.kind === "PIZZA") {
    const sid = sizeId ?? p.variants[0]?.sizeId ?? undefined;
    return lineNutrition(cat, { kind: "PIZZA", productId: p.id, sizeId: sid, crustId: crustId ?? cat.crusts[0]?.id, toppings: p.toppings });
  }
  if (p.kind === "ITEM") return lineNutrition(cat, { kind: "ITEM", productId: p.id, variantId: variantId ?? p.variants[0]?.id });
  return null;
}

/** % of energy from protein, carbs and fat (4/4/9 kcal per gram) */
export function energySplit(n: Nut) {
  const p = n.protein * 4, c = n.carbs * 4, f = n.fat * 9;
  const t = p + c + f || 1;
  return { protein: p / t, carbs: c / t, fat: f / t };
}

/** "High protein": at least 20% of the energy comes from protein and a serving has 15 g or more */
export const isHighProtein = (n: Nut) => n.protein >= 15 && energySplit(n).protein >= 0.2;
/** "Source of fibre": 1.5 g or more per 100 kcal */
export const isFibreSource = (n: Nut) => n.kcal > 0 && (n.fibre / n.kcal) * 100 >= 1.5;

export const g = (n: number) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
export const kcal = (n: number) => Math.round(n / 5) * 5;

/** Protein one more portion of a topping adds on this size */
export function toppingProtein(t: CatTopping, sizeId: string) {
  return t.nut ? t.nut.protein * (t.sizes[sizeId]?.grams ?? 0) : 0;
}

/** Protein toppings worth suggesting for a pizza: the most protein per portion first */
export function proteinBoosts(cat: Catalog, sizeId: string, toppings: Record<string, number>, limit = 3) {
  return cat.toppings
    .filter((t) => (t.group === "MEAT" || t.group === "CHEESE" || t.group === "EXTRA") && t.sizes[sizeId] && (toppings[t.id] ?? 0) < t.maxPortions)
    .map((t) => ({ t, protein: toppingProtein(t, sizeId), price: t.sizes[sizeId].price, has: toppings[t.id] ?? 0 }))
    .filter((x) => x.protein >= 4)
    .sort((a, b) => b.protein - a.protein || a.price - b.price)
    .slice(0, limit);
}
