import { isBuilderType, matchRecipe } from "./build";
import { db } from "./db";
import { addNut, amountNut, ingredientNutrition, scaleNut, tidy, ZERO, type IngredientNut, type Nut } from "./nutrition";
import type { Catalog, CatBuildOption } from "./types";

/** Public catalog (no costs) — safe to send to the browser. */
export async function loadCatalog(opts: { includeInactive?: boolean } = {}): Promise<Catalog> {
  const active = opts.includeInactive ? {} : { active: true };
  const [sizes, crusts, toppings, categories, products, addons, rewards, ings, buildOpts] = await Promise.all([
    db.pizzaSize.findMany({ where: active, orderBy: { sortOrder: "asc" } }),
    db.crust.findMany({ where: active, orderBy: { sortOrder: "asc" } }),
    db.topping.findMany({ where: active, orderBy: [{ group: "asc" }, { sortOrder: "asc" }], include: { sizes: true } }),
    db.category.findMany({ where: active, orderBy: { sortOrder: "asc" } }),
    db.product.findMany({
      where: { ...active, category: active },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { variants: { where: active, orderBy: { sortOrder: "asc" }, include: { recipe: true } }, toppings: true, comboSlots: { orderBy: { sortOrder: "asc" } } },
    }),
    db.addon.findMany({ where: active }),
    db.rewardItem.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { points: "asc" }] }),
    db.ingredient.findMany({ select: { id: true, name: true, unit: true, category: true, isPackaging: true, nutrition: true, benefit: true } }),
    db.buildOption.findMany({ where: active, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  // nutrition of each ingredient, per unit it's counted in (1 g, 1 ml or 1 piece)
  const nutOf = new Map<string, { n: IngredientNut; unit: string; name: string }>(ings.map((i) => [i.id, { n: ingredientNutrition(i), unit: i.unit, name: i.name }]));
  const perUnit = (id: string | null) => {
    const x = id ? nutOf.get(id) : undefined;
    const n = x ? amountNut(x.n, x.unit, 1) : null;
    return n ? tidy(n) : null;
  };
  // a whole recipe (non-packaging), or null if any ingredient's nutrition is unknown
  const recipeNut = (lines: { ingredientId: string; quantity: number }[]) => {
    let total: Nut = ZERO;
    const parts: { name: string; text: string; qty: number }[] = [];
    for (const r of lines) {
      const x = nutOf.get(r.ingredientId);
      if (!x) continue;
      const n = amountNut(x.n, x.unit, r.quantity);
      if (!n) return { nut: null, benefits: [] };
      total = addNut(total, n);
      if (x.n.benefit) parts.push({ name: x.name.replace(/\s*\(.*?\)\s*/g, " ").trim(), text: x.n.benefit, qty: n.kcal + n.protein * 10 });
    }
    parts.sort((a, b) => b.qty - a.qty);
    return { nut: tidy(total, 5), benefits: parts.slice(0, 3).map(({ name, text }) => ({ name, text })) };
  };
  // juice / sub / sandwich builder choices (nutrition per portion; fruits per full glass)
  const buildOptions: CatBuildOption[] = buildOpts
    .filter((o) => isBuilderType(o.builder))
    .map((o) => {
      const x = o.ingredientId ? nutOf.get(o.ingredientId) : undefined;
      const n = x ? amountNut(x.n, x.unit, o.quantity) : o.ingredientId && o.quantity ? null : ZERO;
      return {
        id: o.id,
        builder: o.builder as CatBuildOption["builder"],
        group: o.group,
        name: o.name,
        visual: o.visual,
        quantity: o.quantity,
        unit: x && o.quantity ? x.unit : "",
        price: o.price,
        maxPortions: Math.max(1, o.maxPortions),
        isDefault: o.isDefault,
        isVeg: o.isVeg,
        nut: n ? tidy(n) : null,
        benefit: x?.n.benefit ?? null,
      };
    });
  const buildOf = (p: { builder: string | null; variants: { id: string; buildScale: number; recipe: { ingredientId: string; quantity: number }[] }[] }) => {
    if (!isBuilderType(p.builder) || !p.variants[0]) return undefined;
    const type = p.builder;
    const opts = buildOpts.filter((o) => o.builder === type);
    const first = p.variants[0];
    const m = matchRecipe(type, first.recipe, opts, first.buildScale || 1);
    const own = !buildOptions.some((o) => o.builder === type && o.group !== "BREAD" && o.group !== "SWEET" && o.group !== "ICE" && m.defaults[o.id]);
    // Regular / Large: each size has its own base (cup) and scales the fruit and sugar
    const sizes =
      p.variants.length > 1
        ? Object.fromEntries(p.variants.map((v) => [v.id, { scale: v.buildScale || 1, baseNut: recipeNut(matchRecipe(type, v.recipe, opts, v.buildScale || 1).base).nut }]))
        : undefined;
    return { type, defaults: m.defaults, baseNut: recipeNut(m.base).nut, own, ...(sizes ? { sizes } : {}) };
  };
  return {
    sizes: sizes.map((s) => ({
      id: s.id,
      name: s.name,
      short: s.short,
      persons: s.persons,
      shape: s.shape === "RECT" ? "RECT" : "ROUND",
      doughGrams: s.doughGrams,
      basePrice: s.basePrice,
      inBuilder: s.inBuilder,
      sortOrder: s.sortOrder,
    })),
    crusts: crusts.map((c) => {
      const n = perUnit(c.doughId);
      return { id: c.id, name: c.name, description: c.description, extraPrice: c.extraPrice, nut: n ? tidy(scaleNut(n, c.doughFactor)) : null, benefit: (c.doughId && nutOf.get(c.doughId)?.n.benefit) || null };
    }),
    toppings: toppings.map((t) => ({
      id: t.id,
      name: t.name,
      group: t.group,
      visual: t.visual,
      maxPortions: t.maxPortions,
      unitLabel: t.unitLabel,
      isVeg: t.isVeg,
      sizes: Object.fromEntries(t.sizes.map((s) => [s.sizeId, { grams: s.grams, price: s.price }])),
      nut: perUnit(t.ingredientId),
      benefit: (t.ingredientId && nutOf.get(t.ingredientId)?.n.benefit) || null,
    })),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      tagline: c.tagline,
      icon: c.icon,
      image: c.imageId ? `/media/${c.imageId}` : null,
      showOnHome: c.showOnHome,
      availableFrom: c.availableFrom,
      availableTo: c.availableTo,
    })),
    products: products
      .filter((p) => p.variants.length > 0)
      .map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        categoryId: p.categoryId,
        kind: p.kind,
        art: p.art,
        image: p.image,
        isVeg: p.isVeg,
        slots: p.comboSlots.map((s) => ({ id: s.id, label: s.label, quantity: s.quantity, options: (s.options ?? []) as unknown as import("./types").ComboOption[] })),
        tags: p.tags,
        featured: p.featured,
        variants: p.variants.map((v) => {
          const r = recipeNut(v.recipe);
          return { id: v.id, name: v.name, sizeId: v.sizeId, price: v.price, nut: r.nut, ...(r.benefits.length ? { benefits: r.benefits } : {}) };
        }),
        toppings: Object.fromEntries(p.toppings.map((t) => [t.toppingId, t.portions])),
        ...(p.kind === "ITEM" && p.builder ? { build: buildOf(p) } : {}),
      })),
    addons: addons.map((a) => {
      const x = a.ingredientId ? nutOf.get(a.ingredientId) : undefined;
      const n = x ? amountNut(x.n, x.unit, a.quantity) : a.ingredientId ? null : ZERO;
      return { id: a.id, name: a.name, price: a.price, categoryId: a.categoryId, nut: n ? tidy(n) : null };
    }),
    rewards: rewards.map((r) => ({ id: r.id, name: r.name, description: r.description, points: r.points, productId: r.productId, variantId: r.variantId })),
    buildOptions,
  };
}
