"use server";
// All admin mutations. Every action re-checks the staff role on the server.
import bcrypt from "bcryptjs";
import { Prisma as PrismaNS, type Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { forgetMemo } from "@/lib/memo";
import { z } from "zod";
import { BUILDER_NAME, groupOf, groupsOf } from "@/lib/build";
import { MANAGERS, requireStaff } from "../auth";
import { db } from "../db";
import { saveImage } from "../media";
import { checkLowStock } from "../orders";
import { credit, debit } from "../points";
import { DEFAULTS, setSetting, type SettingKey } from "../settings";
import { itemCharity } from "../giving";
import { adjustStamps as adjustStampsFor } from "../stamps";
import { vapidKeys } from "../env";
import { randomHex } from "../webcrypto";

type Res = { ok: true; id?: string } | { ok: false; error: string };
const DbNull = PrismaNS.DbNull;

async function guard<T>(fn: (staffId: string) => Promise<T>, paths: string[]): Promise<Res> {
  const s = await requireStaff(MANAGERS);
  try {
    const r = (await fn(s.sid)) as unknown as { id?: string } | undefined;
    paths.forEach((p) => revalidatePath(p));
    forgetMemo(); // the shop pages show the change straight away (other servers within 20 s)
    return { ok: true, id: r?.id };
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Invalid input" };
    const msg = (e as Error).message || "Failed";
    if (msg.includes("Unique constraint")) return { ok: false, error: "That name/code already exists" };
    console.error(e);
    return { ok: false, error: msg };
  }
}

const num = z.coerce.number().finite();
const str = (max = 120) => z.string().trim().max(max);
const optId = z.string().max(40).nullish().transform((v) => v || null);
const bool = z.union([z.boolean(), z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")]).optional().transform((v) => v === true || v === "on" || v === "true");

// ───────── Inventory ─────────
const ingredientSchema = z.object({
  id: z.string().optional(),
  name: str().min(1, "Name required"),
  unit: z.enum(["g", "ml", "pcs"]),
  category: str(20),
  lowStock: num.min(0),
  costPerUnit: num.min(0),
  isPackaging: bool,
  active: bool,
  supplierId: optId,
  openingStock: num.min(0).optional(),
});
export async function saveIngredient(input: unknown) {
  return guard(async (staffId) => {
    const d = ingredientSchema.parse(input);
    const data = { name: d.name, unit: d.unit, category: d.category, lowStock: d.lowStock, costPerUnit: d.costPerUnit, isPackaging: d.isPackaging, active: d.active, supplierId: d.supplierId };
    if (d.id) return db.ingredient.update({ where: { id: d.id }, data });
    const ing = await db.ingredient.create({ data: { ...data, stock: d.openingStock ?? 0 } });
    if (d.openingStock) await db.stockMovement.create({ data: { ingredientId: ing.id, change: d.openingStock, balance: d.openingStock, reason: "OPENING", unitCost: d.costPerUnit, staffId } });
    return ing;
  }, ["/admin/inventory"]);
}

// Nutrition per 100 g / 100 ml / 1 pc. "Use standard" clears the owner's numbers (null → standard value for the name).
const nutritionSchema = z.object({
  id: z.string().min(1),
  useStandard: bool,
  kcal: num.min(0).max(1000),
  protein: num.min(0).max(100),
  carbs: num.min(0).max(100),
  fat: num.min(0).max(100),
  fibre: num.min(0).max(100),
  sugar: num.min(0).max(100),
  sodium: num.min(0).max(40000),
  benefit: str(160),
});
export async function saveNutrition(input: unknown) {
  return guard(async () => {
    const d = nutritionSchema.parse(input);
    const own = { kcal: d.kcal, protein: d.protein, carbs: d.carbs, fat: d.fat, fibre: d.fibre, sugar: d.sugar, sodium: d.sodium };
    await db.ingredient.update({ where: { id: d.id }, data: { nutrition: d.useStandard ? DbNull : own, benefit: d.benefit || null } });
  }, ["/admin/inventory", "/menu", "/nutrition", "/"]);
}

export async function adjustStock(input: unknown) {
  return guard(async (staffId) => {
    const d = z.object({ ingredientId: z.string(), mode: z.enum(["count", "add", "waste"]), qty: num, note: str(200).optional() }).parse(input);
    const ing = await db.ingredient.findUniqueOrThrow({ where: { id: d.ingredientId } });
    const change = d.mode === "count" ? d.qty - ing.stock : d.mode === "add" ? d.qty : -Math.abs(d.qty);
    if (!change) return;
    const after = await db.ingredient.update({ where: { id: ing.id }, data: { stock: { increment: change } } });
    await db.stockMovement.create({
      data: { ingredientId: ing.id, change, balance: after.stock, reason: d.mode === "waste" ? "WASTAGE" : "ADJUSTMENT", unitCost: ing.costPerUnit, note: d.note || (d.mode === "count" ? "Stock count" : null), staffId },
    });
    await checkLowStock();
  }, ["/admin/inventory", "/admin"]);
}

// ───────── Suppliers & purchases ─────────
export async function saveSupplier(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), name: str().min(1), phone: str(30).optional(), leadDays: z.coerce.number().int().min(0).max(60), notes: str(300).optional(), active: bool }).parse(input);
    const data = { name: d.name, phone: d.phone || null, leadDays: d.leadDays, notes: d.notes || null, active: d.active };
    return d.id ? db.supplier.update({ where: { id: d.id }, data }) : db.supplier.create({ data });
  }, ["/admin/purchases"]);
}

export async function createPurchase(input: unknown) {
  return guard(async (staffId) => {
    const d = z
      .object({
        supplierId: optId,
        invoiceNo: str(40).optional(),
        date: z.string().optional(),
        paid: z.boolean(),
        note: str(300).optional(),
        updateCost: z.boolean(),
        items: z.array(z.object({ ingredientId: z.string(), quantity: num.positive("Quantity must be > 0"), total: num.min(0) })).min(1, "Add at least one item"),
      })
      .parse(input);
    return db.$transaction(async (tx) => {
      const total = d.items.reduce((s, i) => s + i.total, 0);
      const p = await tx.purchase.create({ data: { supplierId: d.supplierId, invoiceNo: d.invoiceNo || null, date: d.date ? new Date(d.date) : new Date(), paid: d.paid, note: d.note || null, total, staffId } });
      for (const i of d.items) {
        const unitCost = i.total / i.quantity;
        await tx.purchaseItem.create({ data: { purchaseId: p.id, ingredientId: i.ingredientId, quantity: i.quantity, unitCost, total: i.total } });
        const before = await tx.ingredient.findUniqueOrThrow({ where: { id: i.ingredientId } });
        // weighted-average cost keeps food-cost numbers honest when prices change
        const newCost = d.updateCost ? (Math.max(0, before.stock) * before.costPerUnit + i.total) / (Math.max(0, before.stock) + i.quantity) : before.costPerUnit;
        const after = await tx.ingredient.update({ where: { id: i.ingredientId }, data: { stock: { increment: i.quantity }, costPerUnit: Math.round(newCost * 10000) / 10000 } });
        await tx.stockMovement.create({ data: { ingredientId: i.ingredientId, change: i.quantity, balance: after.stock, reason: "PURCHASE", purchaseId: p.id, unitCost, staffId } });
      }
      return p;
    });
  }, ["/admin/purchases", "/admin/inventory"]);
}

// ───────── Sectors ─────────
export async function addSectorEntry(input: unknown) {
  return guard(async (staffId) => {
    const d = z.object({ sector: z.enum(["FOOD", "PACKAGING", "ROYALTY", "CHARITY", "DELIVERY", "PLATFORM", "PROFIT"]), amount: num.refine((v) => v !== 0, "Amount required"), note: str(200).optional(), date: z.string().optional() }).parse(input);
    return db.sectorEntry.create({ data: { sector: d.sector, amount: d.amount, note: d.note || null, date: d.date ? new Date(d.date) : new Date(), staffId } });
  }, ["/admin/sectors"]);
}
export async function deleteSectorEntry(id: string) {
  return guard(() => db.sectorEntry.delete({ where: { id } }), ["/admin/sectors"]);
}

// ───────── Menu ─────────
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function saveCategory(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), name: str().min(1), tagline: str(120).optional(), icon: str(30).optional(), availableFrom: z.string().regex(/^\d\d:\d\d$/), availableTo: z.string().regex(/^\d\d:\d\d$/), sortOrder: z.coerce.number().int(), active: bool, showOnHome: bool }).parse(input);
    const data = { name: d.name, tagline: d.tagline || null, icon: d.icon || null, availableFrom: d.availableFrom, availableTo: d.availableTo, sortOrder: d.sortOrder, active: d.active, showOnHome: d.showOnHome };
    return d.id ? db.category.update({ where: { id: d.id }, data }) : db.category.create({ data: { ...data, slug: slugify(d.name) + "-" + randomHex(2) } });
  }, ["/admin/menu", "/menu", "/"]);
}

const productSchema = z.object({
  id: z.string().optional(),
  name: str().min(1, "Name required"),
  description: str(400).optional(),
  categoryId: z.string(),
  kind: z.enum(["PIZZA", "ITEM", "COMBO"]),
  /** juice / mini sub / sandwich: customers can change it in that builder */
  builder: z.enum(["JUICE", "SUB", "SANDWICH", ""]).nullish().transform((v) => v || null),
  isVeg: z.boolean().optional(),
  art: str(40).optional(),
  image: str(400).optional(),
  tags: z.array(str(20)).max(6),
  featured: z.boolean(),
  active: z.boolean(),
  sortOrder: z.coerce.number().int(),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        name: str(40).min(1, "Variant name required"),
        sizeId: optId,
        price: num.min(0),
        royalty: num.min(0),
        charity: num.min(0),
        buildScale: num.min(0.2).max(5).optional(),
        active: z.boolean(),
        recipe: z.array(z.object({ ingredientId: z.string(), quantity: num.positive() })),
      }),
    )
    .min(1, "Add at least one size/variant"),
  toppings: z.record(z.string(), z.number().int().min(0).max(10)),
  slots: z
    .array(
      z.object({
        id: z.string().optional(),
        label: str(60).min(1, "Name each combo choice"),
        quantity: z.coerce.number().int().min(1).max(10),
        options: z.array(z.object({ productId: z.string(), sizeId: optId, variantId: optId, upcharge: num.min(0) })).min(1, "Each combo choice needs at least one option"),
      }),
    )
    .optional(),
});

export async function saveProduct(input: unknown) {
  return guard(async () => {
    const d = productSchema.parse(input);
    return db.$transaction(async (tx) => {
      const base = { name: d.name, description: d.description || null, categoryId: d.categoryId, kind: d.kind, builder: d.kind === "ITEM" ? d.builder : null, isVeg: d.isVeg ?? d.tags.includes("veg"), art: d.art || null, image: d.image || null, tags: d.tags, featured: d.featured, active: d.active, sortOrder: d.sortOrder };
      const p = d.id ? await tx.product.update({ where: { id: d.id }, data: base }) : await tx.product.create({ data: { ...base, slug: slugify(d.name) + "-" + randomHex(2) } });
      // variants: update existing, create new, deactivate removed (keeps order history intact)
      const keep: string[] = [];
      for (const [i, v] of d.variants.entries()) {
        const data = { name: v.name, sizeId: d.kind === "PIZZA" ? v.sizeId : null, price: v.price, royalty: v.royalty, charity: v.charity, ...(v.buildScale ? { buildScale: v.buildScale } : {}), active: v.active, sortOrder: i };
        const row = v.id ? await tx.productVariant.update({ where: { id: v.id }, data }) : await tx.productVariant.create({ data: { ...data, productId: p.id } });
        keep.push(row.id);
        await tx.recipeLine.deleteMany({ where: { variantId: row.id } });
        if (v.recipe.length) await tx.recipeLine.createMany({ data: v.recipe.map((r) => ({ variantId: row.id, ingredientId: r.ingredientId, quantity: r.quantity })) });
      }
      await tx.productVariant.updateMany({ where: { productId: p.id, id: { notIn: keep } }, data: { active: false } });
      await tx.productTopping.deleteMany({ where: { productId: p.id } });
      const tops = Object.entries(d.toppings).filter(([, n]) => n > 0);
      if (d.kind === "PIZZA" && tops.length) await tx.productTopping.createMany({ data: tops.map(([toppingId, portions]) => ({ productId: p.id, toppingId, portions })) });
      if (d.kind === "COMBO") {
        if (!d.slots?.length) throw new Error("Add at least one choice to the combo");
        await tx.comboSlot.deleteMany({ where: { productId: p.id } });
        for (const [i, sl] of d.slots.entries()) await tx.comboSlot.create({ data: { productId: p.id, label: sl.label, quantity: sl.quantity, sortOrder: i, options: sl.options } });
      }
      return p;
    });
  }, ["/admin/menu", "/menu", "/", "/build"]);
}

export async function toggleProduct(id: string, active: boolean) {
  return guard(() => db.product.update({ where: { id }, data: { active } }), ["/admin/menu", "/menu"]);
}

export async function saveAddon(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), name: str().min(1), price: num.min(0), categoryId: z.string(), ingredientId: optId, quantity: num.min(0), active: bool }).parse(input);
    const data = { name: d.name, price: d.price, categoryId: d.categoryId, ingredientId: d.ingredientId, quantity: d.quantity, active: d.active };
    return d.id ? db.addon.update({ where: { id: d.id }, data }) : db.addon.create({ data });
  }, ["/admin/menu"]);
}

// ───────── Pizza builder ─────────
export async function saveSize(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), name: str(40).min(1), short: str(4).min(1), persons: z.coerce.number().int().min(1), shape: z.enum(["ROUND", "RECT"]), doughGrams: num.min(0), basePrice: num.min(0), royalty: num.min(0), charity: num.min(0), boxId: optId, inBuilder: bool, active: bool, sortOrder: z.coerce.number().int() }).parse(input);
    const { id, ...data } = d;
    return id ? db.pizzaSize.update({ where: { id }, data }) : db.pizzaSize.create({ data });
  }, ["/admin/builder", "/build", "/menu"]);
}

export async function saveCrust(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), name: str(40).min(1), description: str(120).optional(), extraPrice: num.min(0), doughFactor: num.min(0.1).max(3), doughId: optId, active: bool, sortOrder: z.coerce.number().int() }).parse(input);
    const { id, ...data } = d;
    return id ? db.crust.update({ where: { id }, data: { ...data, description: data.description || null } }) : db.crust.create({ data: { ...data, description: data.description || null } });
  }, ["/admin/builder", "/build"]);
}

/** A juice / mini sub / sandwich builder choice: fruit, sauce, meat, sweetness… */
export async function saveBuildOption(input: unknown) {
  return guard(async () => {
    const d = z
      .object({
        id: z.string().optional(),
        builder: z.enum(["JUICE", "SUB", "SANDWICH"]),
        group: str(20).min(1),
        name: str(40).min(1, "Name required"),
        visual: str(30).min(1),
        ingredientId: optId,
        quantity: num.min(0).max(5000),
        price: num.min(-5000).max(10000),
        maxPortions: z.coerce.number().int().min(1).max(4),
        isDefault: bool,
        isVeg: bool,
        sortOrder: z.coerce.number().int(),
        active: bool,
      })
      .parse(input);
    const g = groupOf(d.builder, d.group);
    if (!g) throw new Error(`${BUILDER_NAME[d.builder]} has no "${d.group}" step. Use one of: ${groupsOf(d.builder).map((x) => x.key).join(", ")}`);
    if (g.mode === "ONE" && d.maxPortions > 1) d.maxPortions = 1;
    const { id, ...data } = d;
    return db.$transaction(async (tx) => {
      // one default per single-choice step (and one default fruit)
      if (data.isDefault && g.mode !== "ADD") await tx.buildOption.updateMany({ where: { builder: data.builder, group: data.group, ...(id ? { id: { not: id } } : {}) }, data: { isDefault: false } });
      return id ? tx.buildOption.update({ where: { id }, data }) : tx.buildOption.create({ data: { ...data, id: `bo-${data.builder.toLowerCase()}-${data.group.toLowerCase()}-${randomHex(3)}` } });
    });
  }, ["/admin/builder", "/menu", "/"]);
}

export async function saveTopping(input: unknown) {
  return guard(async () => {
    const d = z
      .object({
        id: z.string().optional(),
        name: str(40).min(1),
        group: z.enum(["SAUCE", "CHEESE", "MEAT", "VEG", "EXTRA"]),
        visual: str(30).min(1),
        ingredientId: optId,
        maxPortions: z.coerce.number().int().min(1).max(6),
        unitLabel: str(20).min(1),
        isVeg: z.boolean(),
        active: z.boolean(),
        sortOrder: z.coerce.number().int(),
        sizes: z.array(z.object({ sizeId: z.string(), grams: num.min(0), price: num.min(0) })),
      })
      .parse(input);
    return db.$transaction(async (tx) => {
      const { id, sizes, ...data } = d;
      const t = id ? await tx.topping.update({ where: { id }, data }) : await tx.topping.create({ data });
      for (const s of sizes) await tx.toppingSize.upsert({ where: { toppingId_sizeId: { toppingId: t.id, sizeId: s.sizeId } }, create: { toppingId: t.id, ...s }, update: { grams: s.grams, price: s.price } });
      return t;
    });
  }, ["/admin/builder", "/build", "/menu"]);
}

// ───────── Customers, promos ─────────
export async function saveCustomer(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string(), name: str(60).optional(), notes: str(300).optional(), birthday: z.string().regex(/^(\d\d-\d\d)?$/).optional() }).parse(input);
    return db.customer.update({ where: { id: d.id }, data: { name: d.name || undefined, notes: d.notes ?? undefined, birthday: d.birthday === undefined ? undefined : d.birthday || null } });
  }, ["/admin/customers"]);
}

/** Add or remove points by hand (goodwill, corrections). Positive adds, negative removes. */
export async function adjustPoints(input: unknown) {
  return guard(async (staffId) => {
    const d = z.object({ id: z.string(), points: z.coerce.number().int().refine((v) => v !== 0, "Enter points to add or remove"), note: str(120).min(2, "Say why") }).parse(input);
    return db.$transaction(async (tx) => {
      if (d.points > 0) await credit(tx, d.id, d.points, "ADJUST", { note: `${d.note} (by staff)` });
      else await debit(tx, d.id, -d.points, "ADJUST", { note: `${d.note} (by staff)`, partial: true });
      void staffId;
    });
  }, ["/admin/customers"]);
}

/** Add or remove stamp-card stamps by hand (missed visit, goodwill, corrections) */
export async function adjustStamps(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string(), stamps: z.coerce.number().int().min(-20).max(20).refine((v) => v !== 0, "Enter stamps to add or remove"), note: str(120).min(2, "Say why") }).parse(input);
    await adjustStampsFor(d.id, d.stamps, `${d.note} (by staff)`);
  }, ["/admin/customers"]);
}

export async function saveReward(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), name: str(60).min(2), description: str(120).optional(), points: z.coerce.number().int().min(1), productId: z.string(), variantId: optId, sortOrder: z.coerce.number().int(), active: bool }).parse(input);
    const data = { name: d.name, description: d.description || null, points: d.points, productId: d.productId, variantId: d.variantId, sortOrder: d.sortOrder, active: d.active };
    return d.id ? db.rewardItem.update({ where: { id: d.id }, data }) : db.rewardItem.create({ data });
  }, ["/admin/customers", "/rewards", "/"]);
}

export async function savePromo(input: unknown) {
  return guard(async () => {
    const d = z
      .object({
        id: z.string().optional(),
        code: str(30).min(2).transform((s) => s.toUpperCase().replace(/\s/g, "")),
        description: str(120).optional(),
        type: z.enum(["PERCENT", "FIXED"]),
        value: num.positive(),
        minOrder: num.min(0),
        maxDiscount: z.union([num.min(0), z.literal("")]).optional(),
        maxUses: z.union([z.coerce.number().int().min(1), z.literal("")]).optional(),
        startsAt: z.string().optional(),
        endsAt: z.string().optional(),
        webOnly: bool,
        active: bool,
      })
      .parse(input);
    const data = {
      code: d.code, description: d.description || null, type: d.type, value: d.value, minOrder: d.minOrder,
      maxDiscount: d.maxDiscount === "" || d.maxDiscount == null ? null : Number(d.maxDiscount),
      maxUses: d.maxUses === "" || d.maxUses == null ? null : Number(d.maxUses),
      startsAt: d.startsAt ? new Date(d.startsAt) : null, endsAt: d.endsAt ? new Date(d.endsAt) : null, webOnly: d.webOnly, active: d.active,
    };
    return d.id ? db.promo.update({ where: { id: d.id }, data }) : db.promo.create({ data });
  }, ["/admin/promos"]);
}

// ───────── Delivery & tables ─────────
export async function saveZone(input: unknown) {
  return guard(async () => {
    const d = z
      .object({
        id: z.string().optional(),
        name: str(60).min(1),
        fee: num.min(0),
        etaMinutes: z.coerce.number().int().min(5).max(180),
        km: z.union([z.literal(""), z.null(), z.coerce.number().min(0).max(100)]).optional().transform((v) => (v === "" || v == null || v === 0 ? null : v)),
        sortOrder: z.coerce.number().int(),
        active: bool,
      })
      .parse(input);
    const { id, ...data } = d;
    return id ? db.deliveryZone.update({ where: { id }, data }) : db.deliveryZone.create({ data });
  }, ["/admin/delivery", "/", "/checkout"]);
}
export async function saveTable(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), label: str(10).min(1), seats: z.coerce.number().int().min(1).max(30), active: bool }).parse(input);
    const { id, ...data } = d;
    return id ? db.diningTable.update({ where: { id }, data }) : db.diningTable.create({ data: { ...data, token: randomHex(6) } });
  }, ["/admin/delivery"]);
}
export async function rotateTableToken(id: string) {
  return guard(() => db.diningTable.update({ where: { id }, data: { token: randomHex(6) } }), ["/admin/delivery"]);
}

// ───────── Staff ─────────
export async function saveStaff(input: unknown) {
  return guard(async (me) => {
    const d = z
      .object({ id: z.string().optional(), name: str(40).min(1), role: z.enum(["OWNER", "MANAGER", "CASHIER", "KITCHEN", "RIDER"]), phone: str(20).optional(), pin: z.string().regex(/^(\d{4})?$/, "PIN must be exactly 4 digits").optional(), active: bool })
      .parse(input);
    if (!d.id && !d.pin) throw new Error("Set a 4-digit PIN");
    if (d.id === me && !d.active) throw new Error("You can't deactivate yourself");
    const data = { name: d.name, role: d.role, phone: d.phone || null, active: d.active, ...(d.pin ? { pinHash: await bcrypt.hash(d.pin, 10) } : {}) };
    if (d.role !== "OWNER" && d.id) {
      const owners = await db.staff.count({ where: { role: "OWNER", active: true, id: { not: d.id } } });
      const was = await db.staff.findUnique({ where: { id: d.id } });
      if (was?.role === "OWNER" && owners === 0) throw new Error("Keep at least one active owner");
    }
    return d.id ? db.staff.update({ where: { id: d.id }, data }) : db.staff.create({ data: data as typeof data & { pinHash: string } });
  }, ["/admin/staff", "/staff/login"]);
}

// ───────── Settings ─────────
const kitchenSchema = z
  .object({
    splitKot: z.boolean(),
    mainName: z.string().trim().min(1, "Name the main ticket").max(30),
    stations: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9_-]{1,20}$/),
          name: z.string().trim().min(1, "Every section needs a name").max(30),
          categoryIds: z.array(z.string().min(1)).max(50),
          copies: z.coerce.number().int().min(1).max(3),
        }),
      )
      .max(6, "Up to 6 sections"),
  })
  .superRefine((k, ctx) => {
    const seen = new Set<string>();
    const ids = new Set<string>();
    for (const s of k.stations) {
      if (ids.has(s.id)) ctx.addIssue({ code: "custom", message: "Two sections have the same id" });
      ids.add(s.id);
      for (const c of s.categoryIds) {
        if (seen.has(c)) ctx.addIssue({ code: "custom", message: `A category can only be in one section (check "${s.name}")` });
        seen.add(c);
      }
    }
  });

const stampsSchema = z.object({
  enabled: z.boolean(),
  cardName: z.string().trim().min(2, "Name the card").max(40),
  perCard: z.coerce.number().int().min(3, "At least 3 stamps").max(20, "At most 20 stamps"),
  minSpend: z.coerce.number().min(0).max(100000),
  countDelivery: z.boolean(),
  afterLast: z.enum(["restart", "stay"]),
  validDays: z.coerce.number().int().min(0).max(3650),
  levels: z
    .array(z.object({ label: z.string().trim().min(2, "Every level needs a name").max(60), productId: z.string().min(1, "Choose the free item for every level"), variantId: z.string().nullish().transform((v) => v || null) }))
    .min(1, "Add at least one level")
    .max(10, "Up to 10 levels"),
  comebackEnabled: z.boolean(),
  comebackDays: z.coerce.number().int().min(1, "At least 1 day").max(60),
  comebackPercent: z.coerce.number().min(1).max(50, "At most 50% off"),
  comebackMax: z.coerce.number().min(0).max(100000),
  profitFloor: z.coerce.number().min(0).max(80),
});

const deliverySchema = z.object({
  ownRiders: z.boolean(),
  couriers: z
    .array(
      z.object({
        id: z.enum(["PICKME", "UBER"]),
        name: z.string().trim().min(2).max(30),
        enabled: z.boolean(),
        base: z.coerce.number().min(0).max(10000),
        baseKm: z.coerce.number().min(0).max(50),
        perKm: z.coerce.number().min(0).max(2000),
      }),
    )
    .length(2),
  roadFactor: z.coerce.number().min(1).max(3),
  buffer: z.coerce.number().min(0).max(100),
  roundTo: z.coerce.number().int().min(1).max(500),
  maxKm: z.coerce.number().min(1).max(100),
  payRider: z.boolean(),
  addToBill: z.boolean(),
  cashOnDelivery: z.boolean(),
}).refine((d) => d.payRider || d.addToBill, "Allow at least one way to pay the delivery");

const charitySchema = z.object({
  enabled: z.boolean(),
  name: z.string().trim().min(1, "Give the programme a name").max(60),
  supports: z.string().trim().max(160),
  story: z.string().trim().max(1500),
  link: z.string().trim().max(200).refine((v) => !v || /^https?:\/\//.test(v), "The link should start with https://"),
  showDonations: z.boolean(),
  percent: z.coerce.number().min(0, "The rate can't be negative").max(50, "That rate looks too high"),
  fixed: z.record(z.string(), z.coerce.number().min(0).max(5000)).transform((m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v > 0))),
});

/** Sets the charity amount on every menu item by the rule (fixed per category, else % of price). Pizzas keep the amounts on their sizes. */
export async function applyCharityRule() {
  return guard(async () => {
    const row = await db.setting.findUnique({ where: { key: "charity" } });
    const rule = { ...DEFAULTS.charity, ...((row?.value as object) ?? {}) };
    const variants = await db.productVariant.findMany({ where: { sizeId: null, product: { kind: "ITEM" } }, select: { id: true, price: true, charity: true, product: { select: { category: { select: { slug: true } } } } } });
    const changes = variants.map((v) => ({ id: v.id, to: itemCharity(v.price, v.product.category?.slug, rule) })).filter((c, i) => c.to !== variants[i].charity);
    for (let i = 0; i < changes.length; i += 25) await db.$transaction(changes.slice(i, i + 25).map((c) => db.productVariant.update({ where: { id: c.id }, data: { charity: c.to } })));
    return { id: String(changes.length) };
  }, ["/admin/menu", "/admin/settings", "/", "/menu", "/pos"]);
}

export async function saveSettings(key: SettingKey, value: unknown) {
  return guard(async () => {
    if (!(key in DEFAULTS) || key === "sms" || key === "fruitAi") throw new Error("Unknown setting");
    if (key === "kitchen") value = kitchenSchema.parse(value);
    if (key === "stamps") value = stampsSchema.parse(value);
    if (key === "delivery") value = deliverySchema.parse(value);
    if (key === "charity") value = charitySchema.parse(value);
    if (key === "menuPdf") value = menuPdfSchema.parse(value);
    const merged = { ...DEFAULTS[key], ...(value as object) };
    await setSetting(key, merged as never);
  }, ["/admin/settings", "/admin/receipt", "/", "/menu", "/pos", "/admin/orders", "/rewards", "/admin/customers", "/admin/delivery", "/checkout", "/account", "/admin/menu-pdf"]);
}

const slugList = z.array(z.string().trim().min(1).max(80)).max(300).transform((a) => [...new Set(a)]);
const menuPdfSchema = z.object({ hideSections: slugList, hideItems: slugList, address: z.string().trim().max(160), hours: z.string().trim().max(200) });

/** SMS provider keys, typed into Admin → Settings. A blank key keeps the saved one (it's never shown again). */
export async function saveSmsSettings(input: unknown) {
  return guard(async () => {
    const d = z
      .object({
        provider: z.enum(["console", "notifylk", "textlk"]),
        userId: z.string().trim().max(40).default(""),
        apiKey: z.string().trim().max(200).default(""),
        senderId: z.string().trim().max(11, "Sender IDs are at most 11 letters").default(""),
      })
      .parse(input);
    const { getSetting } = await import("../settings");
    const old = await getSetting("sms");
    const apiKey = d.apiKey || (d.provider === old.provider ? old.apiKey : "");
    if (d.provider === "notifylk" && (!d.userId || !apiKey)) throw new Error("Enter your notify.lk User ID and API Key");
    if (d.provider === "textlk" && !apiKey) throw new Error("Enter your text.lk API token");
    await setSetting("sms", { ...d, apiKey });
  }, ["/admin/settings"]);
}

/** Admin → Settings → Fruit check: save (or remove) the free Google AI Studio key */
export async function saveFruitAiKey(input: unknown) {
  return guard(async () => {
    const d = z.object({ apiKey: z.string().trim().max(200), remove: z.boolean().default(false) }).parse(input);
    if (!d.remove && !/^[A-Za-z0-9._-]{20,200}$/.test(d.apiKey)) throw new Error("That doesn't look like a Google AI key. Copy it again from Google AI Studio (it starts with AIza or AQ.).");
    if (!d.remove) {
      const { testFruitAi, FruitAiError } = await import("../fruitCheck");
      try {
        await testFruitAi(d.apiKey);
      } catch (e) {
        if (!(e instanceof FruitAiError) || e.code !== "FAILED") throw e; // a wrong key isn't saved
      }
    }
    await setSetting("fruitAi", { apiKey: d.remove ? "" : d.apiKey });
  }, ["/admin/settings", "/staff/fruit"]);
}

/** Admin → Settings → Fruit check → Test: ask Google's AI a tiny question with the saved key */
export async function testFruitAiKey() {
  return guard(async () => {
    const { testFruitAi } = await import("../fruitCheck");
    await testFruitAi();
  }, []);
}

/** Text a test message to check the SMS provider (customer login codes use the same route) */
export async function sendTestSms(phone: string) {
  return guard(async () => {
    const { normalizePhone, sendSms } = await import("../sms");
    const to = normalizePhone(phone);
    if (!to) throw new Error("Enter a Sri Lankan mobile number, e.g. 077 123 4567");
    const { smsConfig } = await import("../sms");
    if ((await smsConfig()).provider === "console") throw new Error("No SMS provider connected yet. Choose notify.lk or text.lk above, add your keys and save first.");
    const r = await sendSms(to, "Hungry Bar test message: SMS is working, customers can log in now.");
    if (!r.ok) throw new Error(`The SMS provider said no: ${r.error ?? "unknown error"}`);
  }, []);
}

// ───────── Offer notifications (Web Push) ─────────
function audienceWhere(audience: string) {
  return {
    offers: true,
    ...(audience === "MEMBERS" ? { customerId: { not: null }, customer: { marketingOk: true } } : { OR: [{ customerId: null }, { customer: { marketingOk: true } }] }),
  } satisfies Prisma.PushSubscriptionWhereInput;
}

/** Save a new offer notification; the admin page then sends it in batches with sendCampaignBatch */
export async function createCampaign(input: unknown) {
  return guard(async (staffId) => {
    if (!vapidKeys()) throw new Error("Notifications aren't set up on this site yet (VAPID keys missing)");
    const d = z
      .object({
        title: str(60).min(3, "Add a short title"),
        body: str(160).min(3, "Add a message"),
        url: z.string().trim().max(200).regex(/^\/[^\s]*$/, "Link must be a page on this site, e.g. /menu").default("/"),
        audience: z.enum(["ALL", "MEMBERS"]),
      })
      .parse(input);
    const total = await db.pushSubscription.count({ where: audienceWhere(d.audience) });
    if (total === 0) throw new Error("Nobody has turned on offer notifications yet");
    const recent = await db.campaign.findFirst({ where: { createdAt: { gte: new Date(Date.now() - 60_000) } } });
    if (recent) throw new Error("You just sent one. Wait a minute before sending another.");
    return db.campaign.create({ data: { ...d, total, staffId } });
  }, ["/admin/offers"]);
}

const BATCH = 40; // stays well inside Cloudflare's per-request limits

export async function sendCampaignBatch(id: string) {
  await requireStaff(MANAGERS);
  const c = await db.campaign.findUnique({ where: { id } });
  if (!c) return { ok: false as const, error: "Not found" };
  if (c.done) return { ok: true as const, done: true, sent: c.sent, failed: c.failed, total: c.total };
  const subs = await db.pushSubscription.findMany({ where: { ...audienceWhere(c.audience), ...(c.cursor ? { id: { gt: c.cursor } } : {}) }, orderBy: { id: "asc" }, take: BATCH });
  const { sendPush } = await import("../push");
  const results = await Promise.all(subs.map((s) => sendPush(s, { title: c.title, body: c.body, url: c.url, tag: `offer-${c.id}` })));
  const sent = results.filter(Boolean).length;
  const done = subs.length < BATCH;
  const u = await db.campaign.update({ where: { id }, data: { sent: { increment: sent }, failed: { increment: subs.length - sent }, cursor: subs.at(-1)?.id ?? c.cursor, done } });
  if (done) revalidatePath("/admin/offers");
  return { ok: true as const, done, sent: u.sent, failed: u.failed, total: u.total };
}

// ───────── Banners & photos ─────────
export async function saveBanner(input: unknown) {
  return guard(async () => {
    const d = z.object({ id: z.string().optional(), title: str(60).min(2), subtitle: str(140).optional(), link: str(200).min(1), cta: str(30).min(1), theme: z.enum(["dark", "red", "cream"]), imageId: optId, sortOrder: z.coerce.number().int(), active: bool }).parse(input);
    const { id, ...data } = d;
    return id ? db.banner.update({ where: { id }, data: { ...data, subtitle: data.subtitle || null } }) : db.banner.create({ data: { ...data, subtitle: data.subtitle || null } });
  }, ["/admin/banners", "/"]);
}
export async function deleteBanner(id: string) {
  return guard(() => db.banner.delete({ where: { id } }), ["/admin/banners", "/"]);
}

/** Upload a photo (FormData "file", already resized in the browser). target: product | category | banner */
export async function uploadPhoto(form: FormData) {
  return guard(async () => {
    const file = form.get("file");
    const target = String(form.get("target") ?? "");
    const id = String(form.get("id") ?? "");
    if (!(file instanceof Blob) || file.size === 0) throw new Error("Choose a photo");
    const img = await saveImage(new Uint8Array(await file.arrayBuffer()), file.type, Number(form.get("width")), Number(form.get("height")));
    if (target === "product" && id) await db.product.update({ where: { id }, data: { image: img.url } });
    if (target === "category" && id) await db.category.update({ where: { id }, data: { imageId: img.id } });
    if (target === "banner" && id) await db.banner.update({ where: { id }, data: { imageId: img.id } });
    return img;
  }, ["/admin/menu", "/admin/banners", "/", "/menu"]);
}
export async function clearPhoto(target: "product" | "category" | "banner", id: string) {
  return guard(async () => {
    if (target === "product") await db.product.update({ where: { id }, data: { image: null } });
    if (target === "category") await db.category.update({ where: { id }, data: { imageId: null } });
    if (target === "banner") await db.banner.update({ where: { id }, data: { imageId: null } });
  }, ["/admin/menu", "/admin/banners", "/", "/menu"]);
}
