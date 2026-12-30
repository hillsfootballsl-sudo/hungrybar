import { db } from "./db";
import { buildRouting, DEFAULT_STATIONS, type KitchenSettings, type KotRouting } from "./kot";
import { SOP_DEFAULTS, type SopSettings } from "./sop";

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
  lat: number; // the shop's map pin: Uber/PickMe prices are worked out from here
  lng: number;
}

export interface HoursSettings {
  open: string; // "14:00"
  close: string; // "24:00"
  note: string;
}

export interface OrderSettings {
  acceptingOnline: boolean;
  autoAcceptWeb: boolean;
  bagIngredientId: string | null;
  bagsPerOrder: number;
  platformCommission: { UBER: number; PICKME: number }; // percent the app keeps
  platformMarkup: { UBER: number; PICKME: number }; // percent our prices on the app are above the menu
  platformRoundTo: number; // app prices are rounded up to this many rupees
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
  // Come back within `comebackDays` of the last stamp → `comebackPercent` off the visit that earns the next stamp
  comebackEnabled: boolean;
  comebackDays: number;
  comebackPercent: number;
  comebackMax: number; // Rs cap per order
  // Safety net for every loyalty discount: an order never drops below this profit (% of what the customer pays)
  profitFloor: number;
}

/** The Menu PDF for the delivery apps (Admin → Menu → Menu PDF). It leaves out whole sections (category
 *  slugs) and items (product slugs; "build-your-own-pizza" is the pizza builder); new menu items show up
 *  on their own. Address and hours are what the cover shows; blank = the shop's own (Settings). */
export interface MenuPdfSettings {
  hideSections: string[];
  hideItems: string[];
  address: string;
  hours: string;
}

/** Staff app → Fruit check: the free Google AI Studio key (never sent to the browser; GEMINI_API_KEY on the hosting wins) */
export interface FruitAiSettings {
  apiKey: string;
}

/** Uber / PickMe price: base fare covers the first `baseKm`, then `perKm` */
export interface CourierRate {
  id: "PICKME" | "UBER";
  name: string;
  enabled: boolean;
  base: number;
  baseKm: number;
  perKm: number;
}

export interface DeliverySettings {
  ownRiders: boolean; // our own riders (fee per delivery area)
  couriers: CourierRate[];
  roadFactor: number; // straight-line km × this ≈ road km
  buffer: number; // % added to the estimate to cover surge/rounding
  roundTo: number;
  maxKm: number; // furthest we send an Uber/PickMe
  payRider: boolean; // customer may pay the rider in cash
  addToBill: boolean; // customer may pay the delivery with the bill (we pay the rider)
  cashOnDelivery: boolean; // cash for the food is OK with Uber/PickMe (the rider collects it)
}

/** Charity: money set aside from every sale. For the owner's accounts only, never shown to customers.
 *  enabled, story, link and showDonations are left from the old public page and no longer used. */
export interface CharitySettings {
  enabled: boolean;
  name: string; // "Hungry Bar Gives Back"
  supports: string; // who the money goes to, e.g. "Children's meals at … orphanage" (blank = not shown)
  story: string; // a few lines in your own words (blank = a general explanation)
  link: string; // the partner's website or Instagram (optional)
  showDonations: boolean; // list each donation (date, amount, note) from Admin → Sectors & money → Charity
  percent: number; // items without a fixed amount give this % of their price (to the nearest Rs 5, at least Rs 5)
  fixed: Record<string, number>; // category slug → flat Rs per item (fresh-juices: 20, subs-sandwiches: 20)
}

export interface SmsSettings {
  provider: "console" | "notifylk" | "textlk";
  userId: string; // notify.lk User ID
  apiKey: string; // notify.lk API key / text.lk API token (never sent to the browser)
  senderId: string;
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
    address: "47A, Anagarika Dharmapala Mawatha, Dehiwala",
    phone: "+94 70 1414 516",
    whatsapp: "94701414516",
    instagram: "hungrybar.sl",
    facebook: "",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=HungryBar+Dehiwala", // the shop is "HungryBar Dehiwala" on Google Maps
    halal: true,
    since: "2021",
    email: "",
    lat: 6.8519,
    lng: 79.8656,
  } as ShopSettings,
  hours: { open: "14:00", close: "24:00", note: "Open daily, 2pm till midnight" } as HoursSettings,
  orders: {
    acceptingOnline: true,
    autoAcceptWeb: false,
    bagIngredientId: null,
    bagsPerOrder: 1,
    platformCommission: { UBER: 33, PICKME: 33 },
    platformMarkup: { UBER: 33, PICKME: 25 },
    platformRoundTo: 10,
    ownerAlertPhone: "",
    prepMinutes: 20,
    freeDeliveryNote: "",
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
  stamps: {
    enabled: true,
    cardName: "Hungry Stamp Card",
    perCard: 8,
    minSpend: 1000,
    countDelivery: true,
    afterLast: "restart",
    validDays: 60,
    levels: [],
    comebackEnabled: true,
    comebackDays: 7,
    comebackPercent: 15,
    comebackMax: 500,
    profitFloor: 25,
  } as StampSettings,
  delivery: {
    ownRiders: false, // website delivery goes by Uber / PickMe Flash only
    couriers: [
      { id: "PICKME", name: "PickMe Flash", enabled: true, base: 250, baseKm: 2, perKm: 65 },
      { id: "UBER", name: "Uber", enabled: true, base: 280, baseKm: 2, perKm: 70 },
    ],
    roadFactor: 1.3,
    buffer: 0, // the customer pays the partner's fare: no margin
    roundTo: 10,
    maxKm: 15,
    payRider: true,
    addToBill: true,
    cashOnDelivery: true,
  } as DeliverySettings,
  sms: { provider: "console", userId: "", apiKey: "", senderId: "" } as SmsSettings,
  charity: { enabled: true, name: "Hungry Bar Gives Back", supports: "", story: "", link: "", showDonations: false, percent: 3.8, fixed: { "fresh-juices": 20, "subs-sandwiches": 20 } } as CharitySettings,
  // Sections are filled from the menu's categories until the owner saves their own (see getKitchenSettings)
  kitchen: { splitKot: true, mainName: "Counter", stations: [] } as KitchenSettings,
  // Kitchen recipe sheets: oven, times, stretch sizes and slices (Admin → Kitchen recipes)
  sop: SOP_DEFAULTS as SopSettings,
  // Left off the delivery apps for now: deals, Detroit squares, bottled drinks, garlic bread and lasagna
  menuPdf: {
    hideSections: ["deals", "detroit", "drinks"],
    hideItems: ["garlic-bread", "chicken-lasagna", "beef-lasagna"],
    address: "47A, Anagarika Dharmapala Mawatha, Dehiwala",
    hours: "Every day\n2pm – 12 midnight",
  } as MenuPdfSettings,
  // never add "fruitAi" to getAllSettings: it holds the AI key
  fruitAi: { apiKey: "" } as FruitAiSettings,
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
  const [shop, hours, orders, rewards, receipt, kitchen, delivery, charity] = await Promise.all([
    getSetting("shop"),
    getSetting("hours"),
    getSetting("orders"),
    getSetting("rewards"),
    getSetting("receipt"),
    getKitchenSettings(),
    getSetting("delivery"),
    getSetting("charity"),
  ]);
  // never add "sms" here: it holds the SMS API key and some of these go to the browser
  return { shop, hours, orders, rewards, receipt, kitchen, delivery, charity };
}

/** Kitchen sections. Until the owner saves their own, sections come from the menu's categories:
 *  Pizzas & Sides (Pizzas, Pizza Slices, Detroit Squares, Sides), Subs & Sandwiches (and Gym Food), Drinks Bar (juices, mojitos,
 *  milkshakes, iced coffee, falooda, protein shakes); everything else (bottled drinks) is "Counter". */
export async function getKitchenSettings(): Promise<KitchenSettings> {
  const row = await db.setting.findUnique({ where: { key: "kitchen" } });
  if (row) return { ...DEFAULTS.kitchen, ...(row.value as object) } as KitchenSettings;
  const cats = await db.category.findMany({ select: { id: true, slug: true } });
  const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
  const stations = DEFAULT_STATIONS.map((d) => ({ id: d.id, name: d.name, copies: 1, categoryIds: d.slugs.map((x) => bySlug.get(x)).filter((x): x is string => !!x) })).filter((s) => s.categoryIds.length > 0);
  return { ...DEFAULTS.kitchen, stations };
}

/** Stamp card rules. Until the owner saves their own, the levels are: garlic bread → mojito → 7 inch pizza. */
export async function getStampSettings(): Promise<StampSettings> {
  const row = await db.setting.findUnique({ where: { key: "stamps" } });
  if (row) return { ...DEFAULTS.stamps, ...(row.value as object) } as StampSettings;
  const picks: [string, string][] = [
    ["garlic-bread", "Free Garlic Bread"],
    ["classic-mint-mojito", "Free Classic Mint Mojito"],
    ["margherita", "Free 7 inch Margherita"],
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
