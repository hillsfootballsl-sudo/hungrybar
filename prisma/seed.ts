/* eslint-disable no-console */
// Seeds Hungry Bar with the real menu (Menu Board 3) + starter recipes/stock.
// Usage:  npm run db:seed            (only seeds an empty database)
//         SEED_RESET=1 npm run db:seed   (wipes everything first — careful!)
//         SEED_DEMO=1 npm run db:seed    (also creates ~3 weeks of demo orders for the dashboard)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type ToppingGroup } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { DEFAULT_BUILD_ITEMS, DEFAULT_BUILD_OPTIONS, PRESET_BUILDERS, optionId } from "../src/lib/buildDefaults";
import {
  CATEGORY_ORDER, CUP_350, GUIDE_ADDONS, GUIDE_CATEGORIES, GUIDE_COMBOS, GUIDE_INGREDIENTS, GUIDE_ITEMS, itemCharity, JUICE_CHARITY, JUICES, LARGE_SCALE,
  MOJITOS, mojitoRecipe, PROTEIN_PIZZA, SLICE_CHARITY, SLICE_ROYALTY, SLICES,
} from "./menuGuide";

// Use the direct/session connection when available (works for everything, including during cloud builds)
const seedUrl = new URL(process.env.DIRECT_URL || process.env.DATABASE_URL || "");
seedUrl.searchParams.delete("pgbouncer");
seedUrl.searchParams.delete("connection_limit");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: seedUrl.toString() }) });

async function reset() {
  const tables = [
    "OrderItem", "Order", "StockMovement", "PurchaseItem", "Purchase", "RecipeLine", "ProductTopping", "ProductVariant",
    "Product", "Addon", "Category", "ToppingSize", "Topping", "Crust", "PizzaSize", "Ingredient", "Supplier", "CashMovement",
    "Shift", "Staff", "PointsTxn", "PushSubscription", "Customer", "OtpCode", "DeliveryZone", "DiningTable", "Promo", "SectorEntry", "Notification", "Setting",
    "ComboSlot", "RewardItem", "Banner", "Media", "BuildOption",
  ];
  for (const t of tables) await db.$executeRawUnsafe(`TRUNCATE TABLE "${t}" CASCADE`);
}

async function main() {
  if (process.env.SEED_RESET === "1") {
    console.log("Resetting database…");
    await reset();
  }
  if ((await db.pizzaSize.count()) > 0) {
    console.log("Database already has data — skipping seed (use SEED_RESET=1 to wipe).");
    return;
  }

  // ───────── Suppliers ─────────
  const supMeat = await db.supplier.create({ data: { name: "Halal Meat Supplier", phone: "", leadDays: 2 } });
  const supDairy = await db.supplier.create({ data: { name: "Cheese & Dairy Supplier", phone: "", leadDays: 3 } });
  const supVeg = await db.supplier.create({ data: { name: "Dehiwala Market (Veg & Fruit)", phone: "", leadDays: 1 } });
  const supPack = await db.supplier.create({ data: { name: "Packaging Supplier", phone: "", leadDays: 5 } });

  // ───────── Ingredients (stock in g / ml / pcs; cost in LKR per unit) ─────────
  type I = { name: string; unit?: string; category: string; stock: number; low: number; cost: number; pack?: boolean; sup?: string };
  const ingList: I[] = [
    { name: "Pizza Dough", category: "DOUGH", stock: 25000, low: 5000, cost: 0.35 },
    { name: "Tomato Sauce (home-made)", category: "SAUCE", stock: 8000, low: 1500, cost: 0.8 },
    { name: "Mozzarella Cheese", category: "CHEESE", stock: 12000, low: 2500, cost: 3.2, sup: supDairy.id },
    { name: "Cheddar Cheese", category: "CHEESE", stock: 6000, low: 2000, cost: 3.2, sup: supDairy.id },
    { name: "Cheddar Cheese Slice", unit: "pcs", category: "CHEESE", stock: 60, low: 20, cost: 70, sup: supDairy.id },
    { name: "Tandoori Chicken", category: "MEAT", stock: 8000, low: 1500, cost: 2.4, sup: supMeat.id },
    { name: "Beef", category: "MEAT", stock: 7000, low: 1500, cost: 2.8, sup: supMeat.id },
    { name: "Spicy Chicken", category: "MEAT", stock: 6000, low: 1500, cost: 2.4, sup: supMeat.id },
    { name: "Pepperoni (beef)", category: "MEAT", stock: 5000, low: 1000, cost: 4.5, sup: supMeat.id },
    { name: "Pepperoni (chicken)", category: "MEAT", stock: 4000, low: 1000, cost: 4.5, sup: supMeat.id },
    { name: "Green Bell Pepper", category: "VEG", stock: 3000, low: 500, cost: 1.2, sup: supVeg.id },
    { name: "Red Bell Pepper", category: "VEG", stock: 3000, low: 500, cost: 1.6, sup: supVeg.id },
    { name: "Capsicum", category: "VEG", stock: 3000, low: 500, cost: 0.9, sup: supVeg.id },
    { name: "Olives", category: "VEG", stock: 2000, low: 500, cost: 1.2, sup: supVeg.id },
    { name: "Onion", category: "VEG", stock: 5000, low: 800, cost: 0.35, sup: supVeg.id },
    { name: "Lasagna Portion (chicken)", unit: "pcs", category: "OTHER", stock: 20, low: 5, cost: 480 },
    { name: "Lasagna Portion (beef)", unit: "pcs", category: "OTHER", stock: 20, low: 5, cost: 600 },
    { name: "Garlic Bread", unit: "pcs", category: "BAKERY", stock: 60, low: 15, cost: 32 },
    { name: "Sub Roll 8 inch", unit: "pcs", category: "BAKERY", stock: 40, low: 10, cost: 70 },
    { name: "Sandwich Bread Slice", unit: "pcs", category: "BAKERY", stock: 120, low: 30, cost: 12 },
    { name: "Mayonnaise", category: "SAUCE", stock: 3000, low: 600, cost: 0.9 },
    { name: "Watermelon", category: "FRUIT", stock: 8000, low: 1500, cost: 0.25, sup: supVeg.id },
    { name: "Pineapple", category: "FRUIT", stock: 6000, low: 1200, cost: 0.4, sup: supVeg.id },
    { name: "Mango", category: "FRUIT", stock: 5000, low: 1000, cost: 0.7, sup: supVeg.id },
    { name: "Papaya", category: "FRUIT", stock: 5000, low: 1000, cost: 0.3, sup: supVeg.id },
    { name: "Avocado", category: "FRUIT", stock: 3000, low: 600, cost: 0.9, sup: supVeg.id },
    { name: "Lime", category: "FRUIT", stock: 2000, low: 400, cost: 0.8, sup: supVeg.id },
    { name: "Passion Fruit", category: "FRUIT", stock: 2000, low: 400, cost: 0.9, sup: supVeg.id },
    { name: "Strawberry", category: "FRUIT", stock: 1500, low: 300, cost: 2.5, sup: supVeg.id },
    { name: "Mint Leaves", category: "VEG", stock: 800, low: 150, cost: 1.5, sup: supVeg.id },
    { name: "Sugar Syrup", unit: "ml", category: "BEVERAGE", stock: 5000, low: 1000, cost: 0.15 },
    { name: "Soda Water", unit: "ml", category: "BEVERAGE", stock: 12000, low: 2400, cost: 0.12 },
    { name: "Water Bottle 500ml", unit: "pcs", category: "BEVERAGE", stock: 48, low: 12, cost: 60 },
    { name: "Pizza Box 7 inch", unit: "pcs", category: "PACKAGING", stock: 200, low: 40, cost: 60, pack: true, sup: supPack.id },
    { name: "Pizza Box 9 inch", unit: "pcs", category: "PACKAGING", stock: 150, low: 30, cost: 140, pack: true, sup: supPack.id },
    { name: "Pizza Box 12 inch", unit: "pcs", category: "PACKAGING", stock: 100, low: 20, cost: 140, pack: true, sup: supPack.id },
    { name: "Detroit Box", unit: "pcs", category: "PACKAGING", stock: 100, low: 20, cost: 80, pack: true, sup: supPack.id },
    { name: "Carry Bag", unit: "pcs", category: "PACKAGING", stock: 500, low: 100, cost: 2.5, pack: true, sup: supPack.id },
    { name: CUP_350, unit: "pcs", category: "PACKAGING", stock: 300, low: 60, cost: 22, pack: true, sup: supPack.id },
    { name: "Sandwich Wrap Paper", unit: "pcs", category: "PACKAGING", stock: 300, low: 60, cost: 8, pack: true, sup: supPack.id },
    { name: "Lasagna Tray", unit: "pcs", category: "PACKAGING", stock: 60, low: 15, cost: 45, pack: true, sup: supPack.id },
    // drinks bar, slices and gym menu (prisma/menuGuide.ts)
    ...GUIDE_INGREDIENTS.map((g) => ({
      name: g.name, unit: g.unit, category: g.category, stock: g.stock, low: g.low, cost: g.cost, pack: g.pack,
      sup: g.sup === "dairy" ? supDairy.id : g.sup === "veg" ? supVeg.id : g.sup === "pack" ? supPack.id : g.sup === "meat" ? supMeat.id : undefined,
    })),
  ];
  const ing: Record<string, string> = {};
  for (const i of ingList) {
    const row = await db.ingredient.create({
      data: { name: i.name, unit: i.unit ?? "g", category: i.category, stock: i.stock, lowStock: i.low, costPerUnit: i.cost, isPackaging: !!i.pack, supplierId: i.sup ?? null },
    });
    ing[i.name] = row.id;
    await db.stockMovement.create({ data: { ingredientId: row.id, change: i.stock, balance: i.stock, reason: "OPENING", unitCost: i.cost, note: "Opening stock (sample — please recount)" } });
  }

  // ───────── Pizza sizes & crusts ─────────
  const s1 = await db.pizzaSize.create({ data: { name: "7 inch", short: '7"', persons: 1, doughGrams: 180, basePrice: 790, royalty: 100, charity: 50, boxId: ing["Pizza Box 7 inch"], sortOrder: 1 } });
  const s2 = await db.pizzaSize.create({ data: { name: "9 inch", short: '9"', persons: 2, doughGrams: 270, basePrice: 1210, royalty: 150, charity: 70, boxId: ing["Pizza Box 9 inch"], sortOrder: 2 } });
  const s4 = await db.pizzaSize.create({ data: { name: "12 inch", short: '12"', persons: 4, doughGrams: 320, basePrice: 1790, royalty: 200, charity: 100, boxId: ing["Pizza Box 12 inch"], sortOrder: 3 } });
  const sD = await db.pizzaSize.create({ data: { name: "Detroit Box", short: "DT", persons: 1, shape: "RECT", doughGrams: 200, basePrice: 540, royalty: 100, charity: 35, boxId: ing["Detroit Box"], sortOrder: 4, inBuilder: false, active: false } }); // Detroit squares are off the menu for now

  await db.crust.create({ data: { name: "Thick · Hand-tossed", description: "Soft, airy and golden — our classic", doughFactor: 1, doughId: ing["Pizza Dough"], sortOrder: 1 } });
  await db.crust.create({ data: { name: "Thin & Crispy", description: "Light, crunchy, edge-to-edge toppings", doughFactor: 1, doughId: ing["Pizza Dough"], sortOrder: 2 } });

  // ───────── Toppings: grams + price per portion for 7 / 9 / 12 inch / Detroit ─────────
  type T = { name: string; group: ToppingGroup; visual: string; ing: string; g: [number, number, number, number]; p: [number, number, number, number]; max?: number; unit?: string; veg?: boolean };
  const tops: T[] = [
    { name: "Tomato Sauce", group: "SAUCE", visual: "sauce", ing: "Tomato Sauce (home-made)", g: [40, 60, 75, 40], p: [60, 90, 110, 60], max: 3, unit: "scoop", veg: true },
    { name: "Mozzarella", group: "CHEESE", visual: "cheese", ing: "Mozzarella Cheese", g: [45, 70, 85, 50], p: [250, 350, 400, 250], max: 3, veg: true },
    { name: "Cheddar", group: "CHEESE", visual: "cheese", ing: "Cheddar Cheese", g: [45, 70, 85, 50], p: [250, 350, 400, 250], max: 3, veg: true },
    { name: "Tandoori Chicken", group: "MEAT", visual: "chicken", ing: "Tandoori Chicken", g: [45, 70, 85, 45], p: [200, 300, 350, 200] },
    { name: "Spicy Chicken", group: "MEAT", visual: "chicken", ing: "Spicy Chicken", g: [45, 70, 85, 45], p: [200, 300, 350, 200] },
    { name: "Beef", group: "MEAT", visual: "beef", ing: "Beef", g: [45, 70, 85, 45], p: [250, 350, 400, 250] },
    { name: "Chicken Pepperoni", group: "MEAT", visual: "pepperoni", ing: "Pepperoni (chicken)", g: [30, 45, 55, 30], p: [200, 300, 350, 200] },
    { name: "Beef Pepperoni", group: "MEAT", visual: "pepperoni", ing: "Pepperoni (beef)", g: [30, 45, 55, 30], p: [200, 300, 350, 200] },
    { name: "Green Bell Pepper", group: "VEG", visual: "pepper_green", ing: "Green Bell Pepper", g: [15, 22, 28, 15], p: [80, 120, 150, 80], veg: true },
    { name: "Red Bell Pepper", group: "VEG", visual: "pepper_red", ing: "Red Bell Pepper", g: [15, 22, 28, 15], p: [80, 120, 150, 80], veg: true },
    { name: "Capsicum", group: "VEG", visual: "capsicum", ing: "Capsicum", g: [15, 22, 28, 15], p: [80, 120, 150, 80], veg: true },
    { name: "Olives", group: "VEG", visual: "olive", ing: "Olives", g: [15, 22, 28, 15], p: [80, 120, 150, 80], veg: true },
    { name: "Onion Wedges", group: "VEG", visual: "onion", ing: "Onion", g: [20, 30, 36, 20], p: [60, 90, 110, 60], veg: true },
  ];
  const top: Record<string, string> = {};
  let order = 0;
  for (const t of tops) {
    const row = await db.topping.create({
      data: {
        name: t.name, group: t.group, visual: t.visual, ingredientId: ing[t.ing], maxPortions: t.max ?? 3, unitLabel: t.unit ?? "portion", isVeg: !!t.veg, sortOrder: order++,
        sizes: { create: [s1, s2, s4, sD].map((s, i) => ({ sizeId: s.id, grams: t.g[i], price: t.p[i] })) },
      },
    });
    top[t.name] = row.id;
  }

  // ───────── Categories ─────────
  const menuPlace = (slug: string) => CATEGORY_ORDER.indexOf(slug) + 1;
  const cat = async (name: string, slug: string, tagline: string, icon: string, _menuPlace: number, active = true) =>
    db.category.create({ data: { name, slug, tagline, icon, availableFrom: "14:00", availableTo: "24:00", sortOrder: menuPlace(slug), active } });
  // Hungry Deals and Detroit Squares are kept but hidden (Admin → Menu turns them back on)
  const cDeals = await cat("Hungry Deals", "deals", "Combos that save you more", "deal", 1, false);
  const cPizza = await cat("Pizzas", "pizzas", "Freshly baked · Served hot · Hand-tossed", "pizza", 2);
  const cDetroit = await cat("Detroit Squares", "detroit", "If my pizza is not box, I don't want it!", "detroit", 3, false);
  const cSubs = await cat("Subs & Sandwiches", "subs-sandwiches", "From The Toast Theory", "sub", 4);
  const cSnack = await cat("Sides", "sides", "Lasagna, garlic bread & more", "garlicbread", 5);
  const cJuice = await cat("Fresh Juices", "fresh-juices", "Squeezed to order", "juice", 6);
  const cMojito = await cat("Mojitos", "mojitos", "Virgin, icy & minty", "mojito", 7);
  const cDrinks = await cat("Drinks", "drinks", "", "water", 8);
  const guideCat: Record<string, string> = {};
  for (const g of GUIDE_CATEGORIES) guideCat[g.slug] = (await cat(g.name, g.slug, g.tagline, g.icon, 0)).id;
  const cFav = cSnack;

  // ───────── Pizzas (the owner's costing sheet, Dec 2026) ─────────
  const pizza = async (name: string, desc: string, prices: [number, number, number], preset: Record<string, number>, tags: string[], featured = false, sortOrder = 0, active = true) => {
    const p = await db.product.create({
      data: {
        name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), description: desc, categoryId: cPizza.id, kind: "PIZZA", tags, featured, sortOrder, active, isVeg: tags.includes("veg"),
        variants: { create: [s1, s2, s4].map((s, i) => ({ name: s.name, sizeId: s.id, price: prices[i], sortOrder: i })) },
        toppings: { create: Object.entries(preset).map(([v, n]) => ({ toppingId: top[v], portions: n })) },
      },
    });
    return p;
  };
  const base = "Made with fresh dough, home-made tomato sauce, mozzarella cheese";
  const plain = { "Tomato Sauce": 1, Mozzarella: 1 };
  const loaded = { ...plain, "Green Bell Pepper": 1, Olives: 1, Capsicum: 1, "Onion Wedges": 1 };
  const veg = "bell pepper, olives, capsicum, onion";
  const pMarg = await pizza("Margherita", base, [1100, 1650, 2300], plain, ["veg"], false, 1);
  await pizza("Double Cheese", "Made with fresh dough, home-made tomato sauce, mozzarella and cheddar cheese", [1350, 1950, 2950], { ...plain, Cheddar: 1 }, ["veg"], false, 2);
  await pizza("Veg Loaded", `${base}, ${veg}`, [1250, 1900, 2800], loaded, ["veg"], false, 3);
  await pizza("Spicy Chicken", `${base}, spicy chicken, ${veg}`, [1550, 2550, 3250], { ...loaded, "Spicy Chicken": 1 }, ["spicy"], false, 4);
  const pTand = await pizza("Tandoori Chicken", `${base}, tandoori chicken, ${veg}`, [1650, 2650, 3350], { ...loaded, "Tandoori Chicken": 1 }, ["bestseller", "spicy"], true, 5);
  const pBeef = await pizza("Beef", `${base}, beef, ${veg}`, [1850, 2850, 3650], { ...loaded, Beef: 1 }, [], true, 6);
  await pizza("Chicken Pepperoni", `${base}, chicken pepperoni, ${veg}`, [1650, 2650, 3350], { ...loaded, "Chicken Pepperoni": 1 }, [], true, 7);
  const pPep = await pizza("Beef Pepperoni", `${base}, beef pepperoni, ${veg}`, [1850, 2850, 3650], { ...loaded, "Beef Pepperoni": 1 }, [], true, 8);
  await db.product.create({
    data: {
      name: PROTEIN_PIZZA.name, slug: PROTEIN_PIZZA.slug, description: PROTEIN_PIZZA.desc, categoryId: cPizza.id, kind: "PIZZA", tags: ["new"], sortOrder: PROTEIN_PIZZA.sortOrder,
      variants: { create: [{ name: s1.name, sizeId: s1.id, price: PROTEIN_PIZZA.price7, sortOrder: 0 }] },
      toppings: { create: Object.entries(PROTEIN_PIZZA.toppings).map(([v, n]) => ({ toppingId: top[v], portions: n })) },
    },
  });
  const pMix = await pizza("Mix Meat Special", `${base}, tandoori chicken, beef, beef pepperoni`, [1750, 2490, 2990], { ...plain, "Tandoori Chicken": 1, Beef: 1, "Beef Pepperoni": 1 }, ["loaded"], false, 9, false);

  const detroit = async (name: string, desc: string, price: number, preset: Record<string, number>, sortOrder: number) =>
    db.product.create({
      data: {
        name, slug: "detroit-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), description: desc, categoryId: cDetroit.id, kind: "PIZZA", tags: sortOrder === 1 ? ["new", "veg"] : ["new"], sortOrder, active: false, isVeg: sortOrder === 1,
        variants: { create: [{ name: "Detroit Box", sizeId: sD.id, price }] },
        toppings: { create: Object.entries(preset).map(([v, n]) => ({ toppingId: top[v], portions: n })) },
      },
    });
  const dMarg = await detroit("Box Margherita", "Square, deep-pan, crispy caramelised cheese edges", 850, { "Tomato Sauce": 1, Mozzarella: 2 }, 1);
  const dTand = await detroit("Tandoori Loaded", "Detroit pan loaded with tandoori chicken & cheese", 990, { "Tomato Sauce": 1, Mozzarella: 2, "Tandoori Chicken": 1, "Onion Wedges": 1 }, 2);
  const dBeef = await detroit("Beef Supreme", "Detroit pan with beef, peppers & onion", 1100, { "Tomato Sauce": 1, Mozzarella: 2, Beef: 1, "Green Bell Pepper": 1, "Onion Wedges": 1 }, 3);
  const dPep = await detroit("Loaded Pepperoni", "Detroit pan with cups of pepperoni", 950, { "Tomato Sauce": 1, Mozzarella: 2, "Beef Pepperoni": 2 }, 4);

  // ───────── Items ─────────
  // Charity: juices and subs & sandwiches Rs 20 each, everything else 3.8% of price (nearest Rs 5, at least Rs 5)
  const giveFor = (categoryId: string, price: number) =>
    categoryId === cJuice.id || categoryId === cSubs.id ? 20 : Math.max(5, Math.round((price * 0.038) / 5) * 5);
  const item = async (
    categoryId: string, name: string, desc: string, art: string,
    variants: { name: string; price: number; recipe: [string, number][]; royalty?: number; charity?: number }[], sortOrder: number, tags: string[] = [], featured = false,
  ) =>
    db.product.create({
      data: {
        name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), description: desc, categoryId, kind: "ITEM", art, tags, featured, sortOrder, isVeg: tags.includes("veg"),
        variants: {
          create: variants.map((v, i) => ({ name: v.name, price: v.price, royalty: v.royalty ?? 0, charity: v.charity ?? giveFor(categoryId, v.price), sortOrder: i, recipe: { create: v.recipe.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } })),
        },
      },
    });

  const iLasagna = await item(cFav.id, "Chicken Lasagna", "Hungry Bar's all time favourite — layered, cheesy, freshly made at home. Personal portion.", "lasagna",
    [{ name: "Personal", price: 1150, recipe: [["Lasagna Portion (chicken)", 1], ["Lasagna Tray", 1]] }], 2, ["favourite"], true);
  await item(cFav.id, "Beef Lasagna", "Layered, cheesy, freshly made at home with minced beef. Personal portion.", "lasagna",
    [{ name: "Personal", price: 1450, recipe: [["Lasagna Portion (beef)", 1], ["Lasagna Tray", 1]] }], 3, ["new"]);
  const iGarlic = await item(cSnack.id, "Garlic Bread", "Warm, buttery, garlicky. 1 piece.", "garlicbread", [{ name: "1 pc", price: 100, recipe: [["Garlic Bread", 1]] }], 1, ["veg"]);

  // Rs 20 royalty and Rs 10 charity each (the owner's costing sheet)
  const sub = async (name: string, desc: string, art: string, price: number, recipe: [string, number][], sortOrder: number, tags: string[] = []) =>
    item(cSubs.id, name, desc, art, [{ name: art === "sub" ? "8 inch" : "Regular", price, recipe, royalty: 20, charity: 10 }], sortOrder, tags);
  const subOf = (filling: [string, number]): [string, number][] => [["Sub Roll 8 inch", 1], filling, ["Tomato Sauce (home-made)", 15], ["Mayonnaise", 20], ["Onion", 10], ["Sandwich Wrap Paper", 1]];
  const sandwichOf = (filling: [string, number]): [string, number][] => [["Sandwich Bread Slice", 2], filling, ["Tomato Sauce (home-made)", 10], ["Mayonnaise", 15], ["Sandwich Wrap Paper", 1]];
  await sub("Cheese Mini Sub", "8 inch sub with cheddar cheese, tomato sauce and mayonnaise", "sub", 510, subOf(["Cheddar Cheese Slice", 1]), 1, ["veg"]);
  const sTand = await sub("Tandoori Chicken Mini Sub", "8 inch sub with tandoori chicken, tomato sauce and mayonnaise", "sub", 560, subOf(["Tandoori Chicken", 70]), 2, ["bestseller"]);
  await sub("Spicy Chicken Mini Sub", "8 inch sub with spicy chicken, tomato sauce and mayonnaise", "sub", 560, subOf(["Spicy Chicken", 70]), 3, ["spicy"]);
  const sBeef = await sub("Beef Mini Sub", "8 inch sub with beef, tomato sauce and mayonnaise", "sub", 740, subOf(["Beef", 70]), 4);
  await sub("Grilled Cheese Sandwich", "Toasted sandwich bread with melted cheddar cheese, tomato sauce and mayonnaise", "sandwich", 490, sandwichOf(["Cheddar Cheese Slice", 1]), 5, ["veg"]);
  await sub("Tandoori Chicken Sandwich", "Fresh sandwich bread with tandoori chicken, tomato sauce and mayonnaise", "sandwich", 540, sandwichOf(["Tandoori Chicken", 60]), 6);
  await sub("Spicy Chicken Sandwich", "Fresh sandwich bread with spicy chicken, tomato sauce and mayonnaise", "sandwich", 540, sandwichOf(["Spicy Chicken", 60]), 7, ["spicy"]);
  await sub("Beef Sandwich", "Fresh sandwich bread with beef, tomato sauce and mayonnaise", "sandwich", 720, sandwichOf(["Beef", 60]), 8);

  // Fresh juices: Regular 350 ml and Large 450 ml (the Large uses 1.3× the fruit). No sugar unless the customer adds it
  const juiceArt: Record<string, string> = { "watermelon-juice": "#F25C54", "pineapple-juice": "#F7C548", "mango-juice": "#FFA62B", "papaya-juice": "#FF8C42", "avocado-juice": "#A7C957", "lime-juice": "#C5E063" };
  const juices: Record<string, { id: string }> = {};
  for (const [i, j] of JUICES.entries()) {
    const name = j.slug.replace(/-juice$/, "").replace(/^\w/, (c) => c.toUpperCase()) + " Juice";
    juices[j.slug] = await db.product.create({
      data: {
        name, slug: j.slug, description: j.desc, categoryId: cJuice.id, kind: "ITEM", art: `juice:${juiceArt[j.slug]}`, tags: ["veg"], sortOrder: i + 1, isVeg: true,
        variants: {
          create: [
            { name: "Regular 350 ml", price: j.regular.price, charity: JUICE_CHARITY, sortOrder: 0, recipe: { create: j.regular.recipe.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } },
            { name: "Large 450 ml", price: j.large.price, charity: JUICE_CHARITY, buildScale: LARGE_SCALE, sortOrder: 1, recipe: { create: j.large.recipe.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } },
          ],
        },
      },
    });
  }
  const [jWater, jPine, jMango, jPapaya, jAvo, jLime] = ["watermelon", "pineapple", "mango", "papaya", "avocado", "lime"].map((f) => juices[`${f}-juice`]);

  // Monin mojitos, 450 ml
  const mojitos: Record<string, { id: string }> = {};
  for (const m of MOJITOS)
    mojitos[m.slug] = await item(cMojito.id, m.name, m.desc, m.art, [{ name: "450 ml", price: m.price, recipe: mojitoRecipe(m) }], m.sortOrder, m.sortOrder === 1 ? ["bestseller", "veg"] : m.isNew ? ["veg", "new"] : ["veg"]);
  const [mMint, mPassion, mStraw, mWater, mBlue] = ["classic-mint", "passion-fruit", "strawberry", "watermelon", "blue-lagoon"].map((f) => mojitos[`${f}-mojito`]);

  await item(cDrinks.id, "Water Bottle", "500ml", "water", [{ name: "500ml", price: 100, recipe: [["Water Bottle 500ml", 1]] }], 1, ["veg"]);

  // ───────── Pizza slices: ⅛ of the 12 inch pizza's dough and toppings, plus a tray ─────────
  const slices: Record<string, { id: string }> = {};
  for (const [i, sl] of SLICES.entries()) {
    const pz = await db.product.findFirstOrThrow({ where: { slug: { in: sl.pizza } }, include: { toppings: { include: { topping: { include: { sizes: true } } } } } });
    const recipe = new Map<string, number>([[ing["Pizza Dough"], s4.doughGrams / 8]]);
    for (const t of pz.toppings) {
      const g = t.topping.sizes.find((x) => x.sizeId === s4.id)?.grams ?? 0;
      if (t.topping.ingredientId && g) recipe.set(t.topping.ingredientId, (recipe.get(t.topping.ingredientId) ?? 0) + (g * t.portions) / 8);
    }
    recipe.set(ing["Pizza Slice Tray"], 1);
    const slug = sl.slug;
    slices[slug] = await db.product.create({
      data: {
        id: `mg-p-${slug}`, name: `${pz.name} Slice`, slug, description: `A slice of our 12 inch ${pz.name}, ready to grab and go`, categoryId: guideCat["pizza-slices"], kind: "ITEM",
        art: sl.art, tags: [...pz.tags.filter((t) => t === "veg" || t === "spicy"), "new"], isVeg: pz.isVeg, sortOrder: i + 1,
        variants: { create: [{ id: `mg-v-${slug}`, name: "1 slice", price: sl.price, royalty: SLICE_ROYALTY, charity: SLICE_CHARITY, recipe: { create: [...recipe].map(([ingredientId, quantity]) => ({ ingredientId, quantity: Math.round(quantity * 10) / 10 })) } }] },
      },
    });
  }

  // ───────── Milkshakes, iced coffee, falooda, protein shakes and gym food ─────────
  const guideItems: Record<string, { id: string }> = {};
  guideCat["fresh-juices"] = cJuice.id; // Kuwwath and the juice add-ons
  for (const g of GUIDE_ITEMS) {
    guideItems[g.slug] = await db.product.create({
      data: {
        id: `mg-p-${g.slug}`, name: g.name, slug: g.slug, description: g.desc, categoryId: guideCat[g.category], kind: "ITEM", art: g.art, tags: g.tags, isVeg: g.tags.includes("veg"), sortOrder: g.sortOrder, builder: g.builder ?? null,
        variants: {
          create: [
            { id: `mg-v-${g.slug}`, name: g.variant, price: g.price, royalty: g.royalty ?? 0, charity: itemCharity(g), sortOrder: 0, recipe: { create: g.recipe.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } },
            ...(g.large ? [{ id: `mg-v-${g.slug}-l`, name: g.large.variant, price: g.large.price, royalty: g.royalty ?? 0, charity: itemCharity(g), buildScale: LARGE_SCALE, sortOrder: 1, recipe: { create: g.large.recipe.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } }] : []),
          ],
        },
      },
    });
  }
  for (const a of GUIDE_ADDONS)
    await db.addon.create({ data: { id: `mg-a-${a.key}`, name: a.name, price: a.price, categoryId: guideCat[a.category], ingredientId: ing[a.ingredient], quantity: a.qty } });

  // ───────── Juice, mini sub & sandwich builders (same data as the 20261213 migration) ─────────
  await db.buildOption.createMany({
    data: DEFAULT_BUILD_OPTIONS.map((o, i) => ({
      id: optionId(o), builder: o.builder, group: o.group, name: o.name, visual: o.visual, ingredientId: o.ingredient ? ing[o.ingredient] ?? null : null,
      quantity: o.quantity, price: o.price, maxPortions: o.max, isDefault: !!o.isDefault, isVeg: o.veg !== false, sortOrder: i,
    })),
  });
  const catBySlug: Record<string, string> = { "fresh-juices": cJuice.id, "subs-sandwiches": cSubs.id };
  for (const b of DEFAULT_BUILD_ITEMS) {
    await db.product.create({
      data: {
        id: b.id, name: b.name, slug: b.slug, description: b.description, categoryId: catBySlug[b.category], kind: "ITEM", art: b.art, isVeg: b.veg, tags: ["new"], sortOrder: 0, builder: b.builder,
        variants: {
          create: [
            { id: `${b.id}-v`, name: b.variant, price: b.price, royalty: b.royalty ?? 0, charity: b.charity, sortOrder: 0, recipe: { create: b.recipe.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } },
            ...(b.large ? [{ id: b.large.id, name: b.large.variant, price: b.large.price, royalty: b.royalty ?? 0, charity: b.charity, buildScale: b.large.scale, sortOrder: 1, recipe: { create: b.large.recipe.map(([n, q]) => ({ ingredientId: ing[n], quantity: q })) } }] : []),
          ],
        },
      },
    });
  }
  for (const pb of PRESET_BUILDERS) {
    const ids = pb.ingredients.map((n) => ing[n]).filter(Boolean);
    await db.product.updateMany({
      where: { builder: null, kind: "ITEM", categoryId: catBySlug[pb.category], variants: { some: { recipe: { some: { ingredientId: { in: ids } } } } } },
      data: { builder: pb.builder },
    });
  }

  // ───────── Combos (suggested — edit in Admin → Menu → Hungry Deals) ─────────
  // Each slot lists the allowed choices; "upcharge" is added for pricier picks so a combo never costs more than ordering separately.
  type Opt = { productId: string; sizeId?: string; variantId?: string; upcharge: number };
  const pizzaOpts = (sizeId: string, ups: [{ id: string }, number][]) => ups.map(([p, u]) => ({ productId: p.id, sizeId, upcharge: u }));
  const itemOpts = (ups: [{ id: string; variants?: { id: string }[] }, number][]) => ups.map(([p, u]) => ({ productId: p.id, upcharge: u }));
  const mojitoOpts = itemOpts([[mMint, 0], [mPassion, 60], [mWater, 60], [mStraw, 100], [mBlue, 100]]);
  const juiceOpts = itemOpts([[jWater, 0], [jPapaya, 0], [jLime, 0], [jPine, 40], [jMango, 140], [jAvo, 200]]);
  const combo = async (name: string, desc: string, price: number, slots: { label: string; quantity: number; options: Opt[] }[], sortOrder: number, tags: string[] = []) =>
    db.product.create({
      data: {
        name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), description: desc, categoryId: cDeals.id, kind: "COMBO", art: "deal", tags, featured: sortOrder <= 3, sortOrder, active: false,
        variants: { create: [{ name: "Deal", price }] },
        comboSlots: { create: slots.map((sl, i) => ({ label: sl.label, quantity: sl.quantity, sortOrder: i, options: sl.options })) },
      },
    });
  await combo("Solo Hungry", "Any 7 inch pizza + garlic bread + a mojito", 1490, [
    { label: "Your 7 inch pizza", quantity: 1, options: pizzaOpts(s1.id, [[pMarg, 0], [pTand, 360], [pPep, 400], [pBeef, 560], [pMix, 760]]) },
    { label: "Garlic bread", quantity: 1, options: itemOpts([[iGarlic, 0]]) },
    { label: "Your mojito", quantity: 1, options: mojitoOpts },
  ], 1, ["save"]);
  await combo("Couple's Combo", "Any 9 inch pizza + 2 garlic bread + 2 mojitos", 2750, [
    { label: "Your 9 inch pizza", quantity: 1, options: pizzaOpts(s2.id, [[pMarg, 0], [pPep, 300], [pTand, 340], [pBeef, 600], [pMix, 840]]) },
    { label: "Garlic bread", quantity: 2, options: itemOpts([[iGarlic, 0]]) },
    { label: "Your mojitos", quantity: 2, options: mojitoOpts },
  ], 2, ["bestseller"]);
  await combo("Family Feast", "Any 12 inch pizza + chicken lasagna + 4 garlic bread + 4 fresh juices", 4790, [
    { label: "Your 12 inch pizza", quantity: 1, options: pizzaOpts(s4.id, [[pMarg, 0], [pTand, 460], [pPep, 500], [pBeef, 700], [pMix, 1000]]) },
    { label: "Chicken lasagna", quantity: 1, options: itemOpts([[iLasagna, 0]]) },
    { label: "Garlic bread", quantity: 4, options: itemOpts([[iGarlic, 0]]) },
    { label: "Your fresh juices", quantity: 4, options: juiceOpts },
  ], 3, ["family"]);
  await combo("Sub Squad", "Any 2 mini subs + 2 fresh juices", 1690, [
    { label: "Your mini subs", quantity: 2, options: itemOpts([[sTand, 0], [sBeef, 100]]) },
    { label: "Your fresh juices", quantity: 2, options: juiceOpts },
  ], 4);
  await combo("Detroit Duo", "Any 2 Detroit squares + 2 mojitos", 2590, [
    { label: "Your Detroit squares", quantity: 2, options: pizzaOpts(sD.id, [[dMarg, 0], [dPep, 100], [dTand, 140], [dBeef, 250]]) },
    { label: "Your mojitos", quantity: 2, options: mojitoOpts },
  ], 5);

  // deals that live in their own categories: Slice & Mojito, Gym Power Combo
  const bySlug: Record<string, { id: string }> = { ...slices, ...mojitos, ...guideItems };
  for (const c of GUIDE_COMBOS)
    await db.product.create({
      data: {
        id: `mg-p-${c.slug}`, name: c.name, slug: c.slug, description: c.desc, categoryId: guideCat[c.category], kind: "COMBO", art: "deal", tags: ["save", "new"], sortOrder: c.sortOrder,
        variants: { create: [{ id: `mg-v-${c.slug}`, name: "Deal", price: c.price }] },
        comboSlots: { create: c.slots.map((sl, i) => ({ id: `mg-cs-${c.slug}-${i + 1}`, label: sl.label, quantity: sl.quantity, sortOrder: i, options: sl.options.map(([slug, upcharge]) => ({ productId: bySlug[slug].id, upcharge })) })) },
      },
    });

  // ───────── Rewards menu (points) ─────────
  const vOf = async (productId: string, sizeId?: string) => (await db.productVariant.findFirst({ where: { productId, ...(sizeId ? { sizeId } : {}) } }))?.id ?? null;
  const rewards: [string, string, number, string, string | undefined, boolean?][] = [
    ["Free garlic bread", "Warm, buttery, garlicky", 150, iGarlic.id, undefined],
    ["Free classic mint mojito", "Icy, minty, virgin", 600, mMint.id, undefined],
    ["Free tandoori chicken mini sub", "8 inch, loaded", 700, sTand.id, undefined],
    ["Free Detroit box margherita", "Square, crispy cheese edges", 850, dMarg.id, sD.id, false],
    ["Free 7 inch margherita", "Our classic", 1000, pMarg.id, s1.id],
    ["Free 9 inch margherita", "Share it (or don't)", 1650, pMarg.id, s2.id],
  ];
  for (const [i, [name, description, points, productId, sizeId, active = true]] of rewards.entries())
    await db.rewardItem.create({ data: { name, description, points, productId, variantId: await vOf(productId, sizeId), sortOrder: i, active } });

  // ───────── Homepage banners ─────────
  await db.banner.create({ data: { title: "Fresh. Hot. Hand-tossed.", subtitle: "100% halal pizzas, made to order in Dehiwala", link: "/menu?c=pizzas", cta: "Order pizza", theme: "dark", sortOrder: 1 } });
  await db.banner.create({ data: { title: "Build it your way", subtitle: "Pick every scoop and topping, and watch your pizza come alive", link: "/menu?build=1", cta: "Start building", theme: "red", sortOrder: 2 } });
  await db.banner.create({ data: { title: "Couple's Combo Rs. 2,750", subtitle: "2-person pizza + 2 garlic bread + 2 mojitos", link: "/menu?c=deals", cta: "Grab the deal", theme: "cream", sortOrder: 3, active: false } });

  // ───────── Delivery zones (free around Dehiwala) ─────────
  const zones: [string, number, number][] = [
    ["Dehiwala", 0, 30], ["Kalubowila", 0, 30], ["Mount Lavinia", 200, 40], ["Wellawatte", 250, 40], ["Kohuwala", 250, 40],
    ["Attidiya", 250, 45], ["Nugegoda", 350, 50], ["Ratmalana", 350, 50], ["Bambalapitiya", 400, 55],
  ];
  for (const [i, [name, fee, eta]] of zones.entries()) await db.deliveryZone.create({ data: { name, fee, etaMinutes: eta, sortOrder: i } });

  // ───────── Tables (QR) ─────────
  for (let i = 1; i <= 6; i++) await db.diningTable.create({ data: { label: `T${i}`, token: randomBytes(6).toString("hex"), seats: i <= 4 ? 4 : 2 } });

  // ───────── Staff (CHANGE THESE PINS) ─────────
  const staff: [string, "OWNER" | "MANAGER" | "CASHIER" | "KITCHEN" | "RIDER", string][] = [
    ["Owner", "OWNER", "1234"], ["Cashier", "CASHIER", "1111"], ["Kitchen", "KITCHEN", "2222"], ["Rider", "RIDER", "3333"],
  ];
  for (const [name, role, pin] of staff) await db.staff.create({ data: { name, role, pinHash: await bcrypt.hash(pin, 10) } });

  // ───────── Promos ─────────
  await db.promo.create({ data: { code: "WELCOME10", description: "10% off your first online order", type: "PERCENT", value: 10, minOrder: 1500, maxDiscount: 500, webOnly: true } });

  // ───────── Settings ─────────
  await db.setting.create({
    data: { key: "orders", value: { acceptingOnline: true, autoAcceptWeb: false, bagIngredientId: ing["Carry Bag"], bagsPerOrder: 1, platformCommission: { UBER: 33, PICKME: 33 }, platformMarkup: { UBER: 33, PICKME: 25 }, ownerAlertPhone: "", prepMinutes: 20, freeDeliveryNote: "Free delivery around Dehiwala" } },
  });

  console.log("Seeded Hungry Bar ✓");

  if (process.env.SEED_DEMO === "1") await seedDemo();
}

async function seedDemo() {
  const { createOrder, setOrderStatus } = await import("../src/lib/orders");
  const { loadCatalog } = await import("../src/lib/catalog");
  const cat = await loadCatalog();
  const owner = await db.staff.findFirstOrThrow({ where: { role: "OWNER" } });
  const zones = await db.deliveryZone.findMany();
  const names = ["Ayesha", "Rizwan", "Nimal", "Fathima", "Kasun", "Shazna", "Dilan", "Imran", "Sachini", "Hafeez"];
  const customers = [];
  for (const [i, n] of names.entries()) customers.push(await db.customer.create({ data: { name: n, phone: `9477${String(1000000 + i * 7919).slice(0, 7)}` } }));
  const pizzas = cat.products.filter((p) => p.kind === "PIZZA");
  const items = cat.products.filter((p) => p.kind === "ITEM");
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const channels = ["POS", "POS", "POS", "WEB", "WEB", "UBER", "PICKME", "QR"] as const;
  for (let day = 20; day >= 0; day--) {
    const n = 8 + Math.floor(rnd() * 10);
    for (let k = 0; k < n; k++) {
      const p = pick(pizzas);
      const v = pick(p.variants);
      const lines = [{ key: "a", kind: "PIZZA" as const, productId: p.id, sizeId: v.sizeId!, crustId: cat.crusts[0].id, toppings: { ...p.toppings }, quantity: 1 }];
      if (rnd() > 0.5) {
        const it = pick(items);
        lines.push({ key: "b", kind: "ITEM" as never, productId: it.id, variantId: it.variants[0].id, quantity: 1 + Math.floor(rnd() * 2) } as never);
      }
      const channel = pick([...channels]);
      const type = channel === "QR" ? "DINE_IN" : channel === "UBER" || channel === "PICKME" ? "DELIVERY" : pick(["TAKEAWAY", "DELIVERY", "DINE_IN"] as const);
      const cust = channel === "WEB" || rnd() > 0.6 ? pick(customers) : null;
      const o = await createOrder({
        channel, type, lines,
        customerId: cust?.id, customerName: cust?.name, customerPhone: cust?.phone,
        zoneId: type === "DELIVERY" ? pick(zones).id : null, address: type === "DELIVERY" ? "Demo address, Dehiwala" : null,
        paymentMethod: channel === "UBER" ? "UBER" : channel === "PICKME" ? "PICKME" : pick(["CASH", "CASH", "CARD"]), paid: true, confirm: true, staffId: owner.id,
      });
      if (day > 0 || k < n - 3) await setOrderStatus(o.id, "COMPLETED", owner.id);
      const todayStart = new Date(new Date().toISOString().slice(0, 10) + "T10:30:00Z").getTime(); // 4pm Colombo
      const when = new Date(Math.min(Date.now() - 60000, todayStart - day * 86400000 + Math.floor(rnd() * 7.5 * 3600000)));
      await db.order.update({ where: { id: o.id }, data: { createdAt: when, confirmedAt: when, completedAt: day > 0 || k < n - 3 ? new Date(when.getTime() + 30 * 60000) : null } });
      await db.stockMovement.updateMany({ where: { orderId: o.id }, data: { createdAt: when } });
    }
  }
  // Restock via a demo purchase so the inventory looks realistic (leave a couple of items low to show alerts)
  const ings = await db.ingredient.findMany();
  const keepLow = new Set(["Mozzarella Cheese", "Sub Roll 8 inch", "Lime"]);
  const purchase = await db.purchase.create({ data: { invoiceNo: "DEMO-001", note: "Demo restock", date: new Date(Date.now() - 86400000) } });
  let total = 0;
  for (const i of ings) {
    const target = keepLow.has(i.name) ? i.lowStock * 0.6 : i.lowStock * 4;
    const qty = Math.round(target - i.stock);
    if (qty <= 0) continue;
    total += qty * i.costPerUnit;
    const after = await db.ingredient.update({ where: { id: i.id }, data: { stock: { increment: qty } } });
    await db.purchaseItem.create({ data: { purchaseId: purchase.id, ingredientId: i.id, quantity: qty, unitCost: i.costPerUnit, total: qty * i.costPerUnit } });
    await db.stockMovement.create({ data: { ingredientId: i.id, change: qty, balance: after.stock, reason: "PURCHASE", purchaseId: purchase.id, unitCost: i.costPerUnit, createdAt: new Date(Date.now() - 86400000) } });
  }
  await db.purchase.update({ where: { id: purchase.id }, data: { total: Math.round(total) } });
  await db.sectorEntry.create({ data: { sector: "ROYALTY", amount: 15000, note: "Royalty transfer (demo)", date: new Date(Date.now() - 7 * 86400000) } });
  await db.sectorEntry.create({ data: { sector: "CHARITY", amount: 5000, note: "Donation to local school (demo)", date: new Date(Date.now() - 5 * 86400000) } });
  console.log("Demo orders created ✓");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
