import { db } from "./db";
import { buildRouting, DEFAULT_STATIONS, type KitchenSettings, type KotRouting } from "./kot";

export interface ShopSettings {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string; // digits only, e.g. 94701414516
  instagram: string;
  facebook: string;
  mapUrl: string;
  halal: boolean;
  since: string;
  email: string;
}

export interface HoursSettings {
  open: string; // "16:00"
  close: string; // "24:00"
  note: string;
}

export interface OrderSettings {
  acceptingOnline: boolean;
  autoAcceptWeb: boolean;
  bagIngredientId: string | null;
  bagsPerOrder: number;
  platformCommission: { UBER: number; PICKME: number }; // percent
  ownerAlertPhone: string;
  prepMinutes: number;
  freeDeliveryNote: string;
}

export interface RewardsSettings {
  enabled: boolean;
  programName: string;
  pointName: string;
  rupeesPerPoint: number; // spend Rs X → earn 1 point
  expiryMonths: number;
  welcomeBonus: number; // after the first completed order
  birthdayBonus: number;
  anniversaryBonus: number;
  bonusValidDays: number;
  bonusDaysBefore: number;
}

/** One level of the stamp card: what a completed card of this level gives for free */
export interface StampLevel {
  label: string; // "Free Classic Mint Mojito"
  productId: string;
  variantId: string | null;
}

export interface StampSettings {
  enabled: boolean;
  cardName: string;
  perCard: number; // stamps to fill one card (one stamp per visit-day)
  minSpend: number; // smallest bill (Rs, before delivery) that earns a stamp
  countDelivery: boolean; // delivery orders count as a visit
  afterLast: "restart" | "stay"; // after the last level: back to level 1, or keep the last level's reward
  validDays: number; // free item must be used within this many days (0 = no limit)
  levels: StampLevel[];
}

export interface ReceiptTemplate {
  paperWidth: 58 | 80;
  showLogo: boolean;
  logoWidth: number; // dots
  headerLines: string[];
  showAddress: boolean;
  showPhone: boolean;
  showOrderType: boolean;
  showCustomer: boolean;
  showCashier: boolean;
  showModifiers: boolean;
  showPoints: boolean;
  showStamps: boolean;
  showQr: boolean;
  qrText: string;
  footerLines: string[];
  largeTotal: boolean;
  printKot: boolean;
  autoPrint: boolean;
  copies: number;
}

export const DEFAULTS = {
  shop: {
    name: "Hungry Bar",
    tagline: "Fresh · Hot · Hand-tossed Halal Pizzas",
    address: "Hill Food Square, Dehiwala",
    phone: "+94 70 1414 516",
    whatsapp: "94701414516",
    instagram: "hungrybar.sl",
    facebook: "",
    mapUrl: "https://maps.google.com/?q=Hill+Food+Square+Dehiwala",
    halal: true,
    since: "2021",
    email: "",
  } as ShopSettings,
  hours: { open: "16:00", close: "24:00", note: "Open daily, 4pm till midnight" } as HoursSettings,
  orders: {
    acceptingOnline: true,
    autoAcceptWeb: false,
    bagIngredientId: null,
    bagsPerOrder: 1,
    platformCommission: { UBER: 30, PICKME: 25 },
    ownerAlertPhone: "",
    prepMinutes: 20,
    freeDeliveryNote: "Free delivery around Dehiwala",
  } as OrderSettings,
  rewards: {
    enabled: true,
    programName: "Hungry Rewards",
    pointName: "Hungry Points",
    rupeesPerPoint: 10,
    expiryMonths: 6,
    welcomeBonus: 100,
    birthdayBonus: 200,
    anniversaryBonus: 200,
    bonusValidDays: 30,
    bonusDaysBefore: 7,
  } as RewardsSettings,
  receipt: {
    paperWidth: 80,
    showLogo: true,
    logoWidth: 300,
    headerLines: ["HUNGRY BAR", "Fresh . Hot . Hand-tossed", "100% HALAL"],
    showAddress: true,
    showPhone: true,
    showOrderType: true,
    showCustomer: true,
    showCashier: true,
    showModifiers: true,
    showPoints: true,
    showStamps: true,
    showQr: true,
    qrText: "https://hungrybar.lk",
    footerLines: ["Thank you! Come hungry again :)", "Earn Hungry Points on every order", "IG @hungrybar.sl"],
    largeTotal: true,
    printKot: true,
    autoPrint: true,
    copies: 1,
  } as ReceiptTemplate,
  // Levels are filled from the menu until the owner saves their own (see getStampSettings)
  stamps: { enabled: true, cardName: "Hungry Stamp Card", perCard: 8, minSpend: 0, countDelivery: true, afterLast: "restart", validDays: 60, levels: [] } as StampSettings,
  // Sections are filled from the menu's categories until the owner saves their own (see getKitchenSettings)
  kitchen: { splitKot: true, mainName: "Sides & Extras", stations: [] } as KitchenSettings,
};

export type SettingKey = keyof typeof DEFAULTS;

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof DEFAULTS)[K]> {
  const row = await db.setting.findUnique({ where: { key } });
  return { ...DEFAULTS[key], ...((row?.value as object) ?? {}) } as (typeof DEFAULTS)[K];
}

export async function setSetting<K extends SettingKey>(key: K, value: (typeof DEFAULTS)[K]) {
  await db.setting.upsert({
    where: { key },
    create: { key, value: value as object },
    update: { value: value as object },
  });
}

export async function getAllSettings() {
  const [shop, hours, orders, rewards, receipt, kitchen] = await Promise.all([
    getSetting("shop"),
    getSetting("hours"),
    getSetting("orders"),
    getSetting("rewards"),
    getSetting("receipt"),
    getKitchenSettings(),
  ]);
  return { shop, hours, orders, rewards, receipt, kitchen };
}

/** Kitchen sections. Until the owner saves their own, sections come from the menu's categories:
 *  Pizza (Pizzas + Detroit Squares), Subs & Sandwiches, Juices & Mojitos; everything else is "Sides & Extras". */
export async function getKitchenSettings(): Promise<KitchenSettings> {
  const row = await db.setting.findUnique({ where: { key: "kitchen" } });
  if (row) return { ...DEFAULTS.kitchen, ...(row.value as object) } as KitchenSettings;
  const cats = await db.category.findMany({ select: { id: true, slug: true } });
  const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
  const stations = DEFAULT_STATIONS.map((d) => ({ id: d.id, name: d.name, copies: 1, categoryIds: d.slugs.map((x) => bySlug.get(x)).filter((x): x is string => !!x) })).filter((s) => s.categoryIds.length > 0);
  return { ...DEFAULTS.kitchen, stations };
}

/** Stamp card rules. Until the owner saves their own, the levels are: garlic bread → mojito → 1-person pizza. */
export async function getStampSettings(): Promise<StampSettings> {
  const row = await db.setting.findUnique({ where: { key: "stamps" } });
  if (row) return { ...DEFAULTS.stamps, ...(row.value as object) } as StampSettings;
  const picks: [string, string][] = [
    ["garlic-bread", "Free Garlic Bread"],
    ["classic-mint-mojito", "Free Classic Mint Mojito"],
    ["margherita", "Free 1-Person Margherita"],
  ];
  const products = await db.product.findMany({ where: { slug: { in: picks.map((p) => p[0]) }, active: true }, select: { id: true, slug: true, variants: { where: { active: true }, orderBy: { price: "asc" }, take: 1, select: { id: true } } } });
  const levels = picks.flatMap(([slug, label]) => {
    const p = products.find((x) => x.slug === slug);
    return p ? [{ label, productId: p.id, variantId: p.variants[0]?.id ?? null }] : [];
  });
  return { ...DEFAULTS.stamps, levels };
}

/** Which category every product belongs to, for routing order lines to kitchen sections */
export async function loadKotRouting(): Promise<KotRouting> {
  const [products, rewards, pizzas] = await Promise.all([
    db.product.findMany({ select: { id: true, name: true, categoryId: true, kind: true } }),
    db.rewardItem.findMany({ select: { id: true, productId: true } }),
    db.category.findUnique({ where: { slug: "pizzas" }, select: { id: true } }),
  ]);
  return buildRouting(products, rewards, pizzas?.id);
}
