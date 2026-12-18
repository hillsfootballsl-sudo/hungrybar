// The printable menu (Admin → Menu → Menu PDF): every item with its picture, price and every choice a
// customer can make, laid out the way delivery apps build a menu: items, then "choice groups"
// (required / optional, how many) with a price per choice. Browser-safe, no database.
//
// Prices are the website menu prices, or the Uber / PickMe app prices (menu + the app markup in
// Settings, rounded up), the same rule the POS uses for app tickets.
import { BUILD_GROUPS, BUILDER_NAME, optionsOf } from "./build";
import { appPrice } from "./pricing";
import type { SopPic } from "./sop";
import type { BuilderType, Catalog, CatProduct, CatTopping } from "./types";

export type PriceList = "UBER" | "PICKME" | "WEB";
export const PRICE_LISTS: { id: PriceList; slug: string; label: string; app: string }[] = [
  { id: "UBER", slug: "uber", label: "Uber Eats prices", app: "Uber Eats" },
  { id: "PICKME", slug: "pickme", label: "PickMe Food prices", app: "PickMe Food" },
  { id: "WEB", slug: "website", label: "Website prices", app: "" },
];

export interface MsOption {
  name: string;
  price: number;
  isDefault?: boolean;
  note?: string;
}

/** Prices that change with the item's size: one column per size */
export interface MsTable {
  cols: string[];
  rows: { group?: string; name: string; prices: (number | null)[] }[];
}

export interface MsGroup {
  title: string;
  /** "Required · pick 1", "Optional · up to 3 each" */
  rule: string;
  required: boolean;
  options?: MsOption[];
  table?: MsTable;
  note?: string;
}

export type MsPic = SopPic | { kind: "art"; art: string | null } | { kind: "combo"; parts: MsPic[] };

export interface MsItem {
  id: string;
  name: string;
  description: string | null;
  tags: string[];
  prices: { label: string; price: number }[];
  comes: string | null;
  groups: MsGroup[];
  /** titles of the section's shared choice groups this item uses */
  uses: string[];
  pic: MsPic;
}

export interface MsSection {
  id: string;
  name: string;
  tagline: string | null;
  /** choice groups that apply to several items in the section */
  shared: MsGroup[];
  items: MsItem[];
}

export interface MenuDoc {
  list: PriceList;
  markup: number;
  roundTo: number;
  sections: MsSection[];
  itemCount: number;
}

const TAGS: Record<string, string> = { bestseller: "Bestseller", new: "New", save: "Save", spicy: "Spicy" };
const GROUP_WORD: Record<string, string> = { SAUCE: "Sauce", CHEESE: "Cheese", MEAT: "Meats", VEG: "Veggies", EXTRA: "Extras" };
const FILL_WORD: Record<string, string> = { MEAT: "meat", CHEESE: "cheese", VEG: "veg" };
const times = (n: number) => (n > 1 ? ` ×${n}` : "");
const upTo = (n: number) => (n > 1 ? `up to ${n} each` : "1 each");

/** The pizza builder's slug in the Menu PDF's "leave out" list (it isn't a menu item of its own) */
export const CUSTOM_PIZZA_SLUG = "build-your-own-pizza";

/** What the Menu PDF can leave out: sections, then their items (by slug), in menu order */
export function menuChoices(cat: Catalog): { slug: string; name: string; items: { slug: string; name: string }[] }[] {
  let customDone = false;
  return cat.categories.flatMap((c) => {
    const ps = cat.products.filter((p) => p.categoryId === c.id);
    if (!ps.length) return [];
    const items = ps.map((p) => ({ slug: p.slug, name: p.name }));
    const round = ps.some((p) => p.kind === "PIZZA" && p.variants.some((v) => cat.sizes.find((z) => z.id === v.sizeId)?.shape === "ROUND"));
    if (round && !customDone && cat.sizes.some((z) => z.inBuilder)) {
      items.push({ slug: CUSTOM_PIZZA_SLUG, name: "Build Your Own Pizza" });
      customDone = true;
    }
    return [{ slug: c.slug, name: c.name, items }];
  });
}

export function buildMenuDoc(
  full: Catalog,
  opts: { list: PriceList; markup: number; roundTo: number; hide?: { sections: string[]; items: string[] } },
): MenuDoc {
  // sections and items left out of this menu (Menu PDF → "What's on this menu"); a deal that can't be
  // filled without them goes too
  const hideS = new Set(opts.hide?.sections ?? []);
  const hideI = new Set(opts.hide?.items ?? []);
  const shownCats = full.categories.filter((c) => !hideS.has(c.slug));
  const shownIds = new Set(shownCats.map((c) => c.id));
  const cat: Catalog = { ...full, categories: shownCats, products: full.products.filter((p) => shownIds.has(p.categoryId) && !hideI.has(p.slug)) };
  const pr = (n: number) => (opts.list === "WEB" ? n : appPrice(n, opts.markup, opts.roundTo));
  const sizeOf = (id: string | null | undefined) => cat.sizes.find((s) => s.id === id);
  const round = cat.sizes.filter((s) => s.shape === "ROUND");
  const rect = cat.sizes.filter((s) => s.shape === "RECT");
  const tops = (group?: string) => cat.toppings.filter((t) => !group || t.group === group);
  const maxTop = Math.max(1, ...cat.toppings.map((t) => t.maxPortions));
  const defaultCrust = cat.crusts[0];

  const toppingTable = (sizes: typeof cat.sizes): MsTable => ({
    cols: sizes.map((s) => s.name),
    rows: cat.toppings.map((t: CatTopping) => ({ group: GROUP_WORD[t.group] ?? t.group, name: t.name, prices: sizes.map((s) => (t.sizes[s.id] ? pr(t.sizes[s.id].price) : null)) })),
  });
  const tagsOf = (p: CatProduct) => {
    const out = p.tags.map((t) => TAGS[t]).filter(Boolean) as string[];
    if (p.isVeg) out.push("Vegetarian");
    return out;
  };
  const toppingWords = (t: Record<string, number>) =>
    cat.toppings
      .filter((x) => (t[x.id] ?? 0) > 0)
      .map((x) => `${x.name}${times(t[x.id])}`)
      .join(", ");
  const removeGroup = (t: Record<string, number>): MsGroup | null => {
    const on = cat.toppings.filter((x) => (t[x.id] ?? 0) > 0);
    return on.length ? { title: "Remove toppings", rule: "Optional · free", required: false, options: on.map((x) => ({ name: `No ${x.name}`, price: 0 })) } : null;
  };

  // ───────── one picture per item ─────────
  const pizzaPic = (p: CatProduct, sizeId?: string | null): MsPic => ({ kind: "pizza", sizeId: sizeId ?? p.variants[0]?.sizeId ?? "", crustId: defaultCrust?.id ?? null, toppings: p.toppings });
  const sampleBuild = (p: CatProduct): Record<string, number> => {
    const b = p.build!;
    if (!b.own) return b.defaults;
    // a "build your own" item is pictured with an example filling, not an empty roll or glass
    const os = optionsOf(cat, b.type);
    const build = { ...b.defaults };
    const pick = (g: string, n: number) => os.filter((o) => o.group === g).slice(0, n).forEach((o) => (build[o.id] = 1));
    if (b.type === "JUICE") pick("FRUIT", 2);
    else ["SAUCE", "MEAT", "CHEESE"].forEach((g) => pick(g, 1)), pick("VEG", 3);
    return build;
  };
  const picOf = (p: CatProduct, sizeId?: string | null): MsPic =>
    p.kind === "PIZZA" ? pizzaPic(p, sizeId) : p.build ? { kind: "build", productId: p.id, build: sampleBuild(p) } : { kind: "art", art: p.art };

  // ───────── shared choice groups ─────────
  const crustGroup = (): MsGroup | null =>
    cat.crusts.length > 1
      ? { title: "Crust", rule: "Required · pick 1", required: true, options: cat.crusts.map((c, i) => ({ name: c.name, price: pr(c.extraPrice), isDefault: i === 0, note: c.description ?? undefined })) }
      : null;
  const extraToppings = (sizes: typeof cat.sizes, what: string): MsGroup => ({
    title: "Extra toppings",
    rule: `Optional · ${upTo(maxTop)}`,
    required: false,
    table: toppingTable(sizes),
    note: `Price for each extra portion, by ${what}. A topping can go up to ${maxTop} portions in total, counting what the pizza already has.`,
  });
  const builderShared = (types: BuilderType[]): MsGroup[] => {
    const out: MsGroup[] = [];
    for (const g of BUILD_GROUPS[types[0]]) {
      const per = types.map((t) => optionsOf(cat, t).filter((o) => o.group === g.key));
      if (!per.some((x) => x.length)) continue;
      if (g.mode === "SHARE") continue; // fruits: only on "build your own" (below)
      if (g.mode === "ONE") {
        const os = per.find((x) => x.length)!;
        out.push({ title: g.label, rule: "Required · pick 1", required: true, options: os.map((o) => ({ name: o.name, price: pr(o.price), isDefault: o.isDefault })) });
        continue;
      }
      const names = [...new Set(per.flat().map((o) => o.name))];
      const max = Math.max(...per.flat().map((o) => o.maxPortions));
      if (types.length > 1)
        out.push({
          title: `Add ${g.label.toLowerCase()}`,
          rule: `Optional · ${upTo(max)}`,
          required: false,
          table: { cols: types.map((t) => BUILDER_NAME[t]), rows: names.map((n) => ({ name: n, prices: per.map((x) => { const o = x.find((y) => y.name === n); return o ? pr(o.price) : null; }) })) },
        });
      else out.push({ title: `Add ${g.label.toLowerCase()}`, rule: `Optional · ${upTo(max)}`, required: false, options: per[0].map((o) => ({ name: o.name, price: pr(o.price) })) });
    }
    return out;
  };

  // ───────── items ─────────
  const pizzaItem = (p: CatProduct): MsItem => {
    const isRect = p.variants.some((v) => sizeOf(v.sizeId)?.shape === "RECT");
    const rm = removeGroup(p.toppings);
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      tags: tagsOf(p),
      prices: p.variants.map((v) => ({ label: sizeOf(v.sizeId)?.name ?? v.name, price: pr(v.price) })),
      comes: toppingWords(p.toppings),
      groups: rm ? [rm] : [],
      uses: isRect ? ["Extra toppings"] : ["Crust", "Extra toppings"],
      pic: pizzaPic(p),
    };
  };
  const builderItem = (p: CatProduct): MsItem => {
    const b = p.build!;
    const os = optionsOf(cat, b.type);
    const groups: MsGroup[] = [];
    const sharedTitles = builderShared([b.type]).map((g) => g.title);
    let comes: string | null = null;
    if (b.own) {
      if (b.type === "JUICE") {
        const fruits = os.filter((o) => o.group === "FRUIT");
        const g = BUILD_GROUPS.JUICE.find((x) => x.key === "FRUIT")!;
        // the example: Mango + Pineapple when they're on the menu, else the two dearest fruits
        const named = ["Mango", "Pineapple"].map((n) => fruits.find((o) => o.name === n)).filter(Boolean) as typeof fruits;
        const [a, c] = named.length === 2 ? named : [...fruits].sort((x, y) => y.price - x.price);
        const avg = a && c ? Math.round((a.price + c.price) / 2 / 10) * 10 : 0;
        groups.push({
          title: "Fruits",
          rule: `Required · pick 1 to ${g.maxPick ?? 3}`,
          required: true,
          options: fruits.map((o) => ({ name: o.name, price: pr(o.price) })),
          note: a && c ? `Mixed fruits share one glass, so the extra is the average of the fruits picked: ${a.name} + ${c.name} = +${fmtRs(pr(avg))}.` : undefined,
        });
      } else {
        const fill = os.filter((o) => ["MEAT", "CHEESE", "VEG"].includes(o.group));
        groups.push({
          title: "Fillings",
          rule: "Required · at least 1 (meat, cheese or veg), up to 2 each",
          required: true,
          options: fill.map((o) => ({ name: o.name, price: pr(o.price), note: FILL_WORD[o.group] })),
        });
        const sauces = os.filter((o) => o.group === "SAUCE");
        if (sauces.length) groups.push({ title: "Sauces", rule: "Optional · up to 2 each", required: false, options: sauces.map((o) => ({ name: o.name, price: pr(o.price) })) });
      }
    } else {
      const inside = os.filter((o) => (b.defaults[o.id] ?? 0) > 0);
      const one = new Set(BUILD_GROUPS[b.type].filter((g) => g.mode === "ONE").map((g) => g.key));
      comes = inside
        .filter((o) => !one.has(o.group))
        .map((o) => `${o.name}${times(b.defaults[o.id])}`)
        .concat(inside.filter((o) => one.has(o.group)).map((o) => o.name))
        .join(", ");
      const removable = inside.filter((o) => BUILD_GROUPS[b.type].find((g) => g.key === o.group)?.mode === "ADD");
      if (removable.length) groups.push({ title: "Remove", rule: "Optional · free", required: false, options: removable.map((o) => ({ name: `No ${o.name}`, price: 0 })) });
    }
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      tags: tagsOf(p),
      prices: p.variants.map((v) => ({ label: v.name, price: pr(v.price) })),
      comes,
      groups,
      uses: b.own ? sharedTitles.filter((t) => !t.startsWith("Add ") || b.type === "JUICE") : sharedTitles,
      pic: picOf(p),
    };
  };
  const plainItem = (p: CatProduct, addons: MsGroup | null): MsItem => ({
    id: p.id,
    name: p.name,
    description: p.description,
    tags: tagsOf(p),
    prices: p.variants.map((v) => ({ label: v.name, price: pr(v.price) })),
    comes: null,
    groups: [],
    uses: addons ? [addons.title] : [],
    pic: picOf(p),
  });
  const comboItem = (p: CatProduct): MsItem | null => {
    const groups: MsGroup[] = [];
    const fixed: string[] = [];
    const parts: MsPic[] = [];
    for (const s of p.slots) {
      const first = s.options[0];
      const fp = first && cat.products.find((x) => x.id === first.productId);
      if (fp) parts.push(picOf(fp, first.sizeId));
      const opts = s.options
        .map((o) => {
          const op = cat.products.find((x) => x.id === o.productId);
          if (!op) return null;
          const size = op.kind === "PIZZA" ? sizeOf(o.sizeId) : null;
          const v = op.kind !== "PIZZA" && op.variants.length > 1 ? op.variants.find((x) => x.id === o.variantId) : null;
          return { name: `${op.name}${size ? ` (${size.name})` : v ? ` (${v.name})` : ""}`, price: pr(o.upcharge) };
        })
        .filter(Boolean) as MsOption[];
      if (!opts.length) return null; // every choice for this part is off the menu
      if (opts.length === 1 && opts[0].price === 0) {
        fixed.push(`${s.quantity > 1 ? `${s.quantity} × ` : ""}${opts[0].name}`);
        continue;
      }
      groups.push({
        title: s.label,
        rule: s.quantity > 1 ? `Required · pick ${s.quantity} (the same or different)` : "Required · pick 1",
        required: true,
        options: opts,
      });
    }
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      tags: tagsOf(p),
      prices: [{ label: "Deal", price: pr(p.variants[0]?.price ?? 0) }],
      comes: fixed.length ? `Always with: ${fixed.join(", ")}` : null,
      groups,
      uses: [],
      pic: { kind: "combo", parts: parts.slice(0, 3) },
    };
  };
  const customPizza = (): MsItem | null => {
    if (hideI.has(CUSTOM_PIZZA_SLUG)) return null;
    // only the kinds of pizza on this menu: no Detroit Box when the Detroit Squares are left out
    const shapes = new Set(cat.products.filter((p) => p.kind === "PIZZA").flatMap((p) => p.variants.map((v) => sizeOf(v.sizeId)?.shape)));
    const sizes = cat.sizes.filter((s) => s.inBuilder && shapes.has(s.shape));
    if (!sizes.length) return null;
    const sample: Record<string, number> = {};
    for (const g of ["SAUCE", "CHEESE", "MEAT"]) {
      const t = tops(g)[0];
      if (t) sample[t.id] = 1;
    }
    tops("VEG").slice(0, 2).forEach((t) => (sample[t.id] = 1));
    return {
      id: "custom-pizza",
      name: "Build Your Own Pizza",
      description: "Fresh dough in the size the customer picks, topped only with what they choose.",
      tags: [],
      prices: sizes.map((s) => ({ label: s.name, price: pr(s.basePrice) })),
      comes: `Pizza base (fresh dough${cat.crusts.length > 1 ? ", crust of their choice" : ""}).${sizes.some((s) => s.shape === "RECT") ? " Detroit Box is baked in the Detroit pan." : ""}`,
      groups: [
        {
          title: "Toppings",
          rule: `Required · at least 1, ${upTo(maxTop)}`,
          required: true,
          table: toppingTable(sizes),
          note: "Every topping is charged here, sauce and cheese too (a classic is Tomato Sauce + Mozzarella). Price for each portion, by pizza size.",
        },
      ],
      uses: cat.crusts.length > 1 ? ["Crust"] : [],
      pic: { kind: "pizza", sizeId: round[0]?.id ?? sizes[0].id, crustId: defaultCrust?.id ?? null, toppings: sample },
    };
  };

  // ───────── sections, in menu order ─────────
  const sections: MsSection[] = [];
  let customDone = false;
  for (const c of cat.categories) {
    const ps = cat.products.filter((p) => p.categoryId === c.id);
    if (!ps.length) continue;
    const shared: MsGroup[] = [];
    const roundPizzas = ps.filter((p) => p.kind === "PIZZA" && p.variants.some((v) => sizeOf(v.sizeId)?.shape === "ROUND"));
    const rectPizzas = ps.filter((p) => p.kind === "PIZZA" && p.variants.every((v) => sizeOf(v.sizeId)?.shape === "RECT"));
    if (roundPizzas.length) {
      const cg = crustGroup();
      if (cg) shared.push(cg);
      shared.push(extraToppings(round, "pizza size"));
    } else if (rectPizzas.length) shared.push({ ...extraToppings(rect, "box"), note: `Price for each extra portion. A topping can go up to ${maxTop} portions in total, counting what the box already has. Detroit Squares are baked in the Detroit pan (no crust choice).` });
    const types = [...new Set(ps.filter((p) => p.build).map((p) => p.build!.type))] as BuilderType[];
    if (types.length) shared.push(...builderShared(types));
    const catAddons = cat.addons.filter((a) => a.categoryId === c.id);
    const addons: MsGroup | null = catAddons.length ? { title: "Add-ons", rule: "Optional", required: false, options: catAddons.map((a) => ({ name: a.name, price: pr(a.price) })) } : null;
    if (addons) shared.push(addons);

    const items = ps
      .map((p) => (p.kind === "COMBO" ? comboItem(p) : p.kind === "PIZZA" ? pizzaItem(p) : p.build ? builderItem(p) : plainItem(p, addons)))
      .filter((x): x is MsItem => !!x);
    if (roundPizzas.length && !customDone) {
      const cp = customPizza();
      if (cp) items.push(cp);
      customDone = true;
    }
    if (items.length) sections.push({ id: c.id, name: c.name, tagline: c.tagline, shared, items });
  }
  return { list: opts.list, markup: opts.markup, roundTo: opts.roundTo, sections, itemCount: sections.reduce((n, s) => n + s.items.length, 0) };
}

/** "Rs 1,250" (same on the server and in the browser) */
export function fmtRs(n: number) {
  const r = Math.round(n);
  return `Rs ${String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export function priceListOf(slug: string | undefined): PriceList {
  return PRICE_LISTS.find((p) => p.slug === slug)?.id ?? "UBER";
}
