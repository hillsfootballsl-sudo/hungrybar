// Server side of the kitchen recipe sheets: gathers the recipe lines, doughs, boxes, kitchen sections
// and each item's own changes into one SopBook for the browser (lib/sop.ts builds the sheets).
// Only kitchen staff see it: no prices or costs in here.
import { isBuilderType, matchRecipe } from "./build";
import { db } from "./db";
import { kitchenRouting } from "./kitchen";
import { kitchenSections, MAIN } from "./kot";
import { getSetting } from "./settings";
import { SOP_DEFAULTS, type ProductSop, type SopBook, type SopSettings } from "./sop";

export async function getSopSettings(): Promise<SopSettings> {
  const s = await getSetting("sop");
  return { ...SOP_DEFAULTS, ...s, sizes: s.sizes ?? {}, hygiene: Array.isArray(s.hygiene) ? s.hygiene : SOP_DEFAULTS.hygiene };
}

export async function loadSopBook(): Promise<SopBook> {
  const [settings, { k, r }, products, crusts, sizes, ingredients, options] = await Promise.all([
    getSopSettings(),
    kitchenRouting(),
    db.product.findMany({
      where: { active: true, category: { active: true } },
      select: { id: true, builder: true, sop: true, categoryId: true, category: { select: { slug: true } }, variants: { where: { active: true }, select: { id: true, buildScale: true, recipe: { select: { ingredientId: true, quantity: true } } } } },
    }),
    db.crust.findMany({ select: { id: true, doughFactor: true, doughId: true } }),
    db.pizzaSize.findMany({ select: { id: true, boxId: true } }),
    db.ingredient.findMany({ select: { id: true, name: true, unit: true, category: true, isPackaging: true } }),
    db.buildOption.findMany({ where: { active: true }, select: { id: true, builder: true, group: true, ingredientId: true, quantity: true, maxPortions: true, isDefault: true } }),
  ]);

  const split = k.splitKot && k.stations.length > 0;
  const stationOf = new Map<string, string>();
  for (const s of k.stations) for (const c of s.categoryIds) if (!stationOf.has(c)) stationOf.set(c, s.id);
  const section = (categoryId: string | null | undefined) => (split && categoryId && stationOf.get(categoryId)) || MAIN;

  const recipes: SopBook["recipes"] = {};
  const used = new Set<string>();
  for (const p of products)
    for (const v of p.variants) {
      // builder items: only the base (roll, cup, paper); the choices come from the builder options
      const lines = isBuilderType(p.builder)
        ? matchRecipe(p.builder, v.recipe, options.filter((o) => o.builder === p.builder).map((o) => ({ ...o, maxPortions: Math.max(1, o.maxPortions) })), v.buildScale || 1).base
        : v.recipe;
      recipes[v.id] = lines.map((l) => ({ ingredientId: l.ingredientId, quantity: l.quantity }));
      lines.forEach((l) => used.add(l.ingredientId));
    }
  crusts.forEach((c) => c.doughId && used.add(c.doughId));
  sizes.forEach((s) => s.boxId && used.add(s.boxId));

  return {
    settings,
    ingredients: Object.fromEntries(ingredients.filter((i) => used.has(i.id)).map((i) => [i.id, { name: i.name, unit: i.unit, category: i.category, packaging: i.isPackaging }])),
    recipes,
    crusts: Object.fromEntries(crusts.map((c) => [c.id, { doughFactor: c.doughFactor || 1, doughId: c.doughId }])),
    boxes: Object.fromEntries(sizes.map((s) => [s.id, s.boxId])),
    products: Object.fromEntries(products.map((p) => [p.id, { sop: (p.sop as ProductSop | null) ?? null, section: section(p.categoryId), category: p.category.slug }])),
    sections: kitchenSections(k),
    customPizzaSection: section(r.customPizzaCategory),
  };
}
