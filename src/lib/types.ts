// Shared types used by both the browser (builder, POS, cart) and the server.

export type ToppingGroup = "SAUCE" | "CHEESE" | "MEAT" | "VEG" | "EXTRA";

/** Nutrition amounts (see lib/nutrition.ts). sodium in mg, the rest in g (kcal for energy). */
export interface CatNut { kcal: number; protein: number; carbs: number; fat: number; fibre: number; sugar: number; sodium: number }

export interface CatSize {
  id: string;
  name: string;
  short: string;
  persons: number;
  shape: "ROUND" | "RECT";
  doughGrams: number;
  basePrice: number;
  inBuilder: boolean;
  sortOrder: number;
}

export interface CatCrust {
  id: string;
  name: string;
  description: string | null;
  extraPrice: number;
  /** nutrition per gram of the size's dough (crust thickness already applied); null = unknown */
  nut: CatNut | null;
  benefit: string | null;
}

export interface CatTopping {
  id: string;
  name: string;
  group: ToppingGroup;
  visual: string;
  maxPortions: number;
  unitLabel: string;
  isVeg: boolean;
  /** per size: grams per portion + price per portion */
  sizes: Record<string, { grams: number; price: number }>;
  /** nutrition per gram (per piece for counted toppings); null = unknown */
  nut: CatNut | null;
  benefit: string | null;
}

export interface CatCategory {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  icon: string | null;
  image: string | null;
  showOnHome: boolean;
  availableFrom: string;
  availableTo: string;
}

export interface CatVariant {
  id: string;
  name: string;
  sizeId: string | null;
  price: number;
  /** nutrition of one: the whole recipe for items, the extra recipe lines for pizzas; null = unknown */
  nut: CatNut | null;
  benefits?: { name: string; text: string }[];
}

export interface ComboOption {
  productId: string;
  sizeId?: string | null; // pizzas: which size
  variantId?: string | null; // items: which variant
  upcharge: number;
}
export interface CatComboSlot {
  id: string;
  label: string;
  quantity: number;
  options: ComboOption[];
}

export interface CatProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string;
  kind: "PIZZA" | "ITEM" | "COMBO";
  art: string | null;
  image: string | null;
  isVeg: boolean;
  slots: CatComboSlot[];
  tags: string[];
  featured: boolean;
  variants: CatVariant[];
  /** preset toppings for pizzas: toppingId -> portions */
  toppings: Record<string, number>;
  /** items that can be built or changed in a builder (juice, sub, sandwich) */
  build?: {
    type: BuilderType;
    /** what the item comes with: optionId -> portions (fruits: parts of the glass) */
    defaults: Record<string, number>;
    /** nutrition of the rest of the recipe (bread, cup…); null = unknown */
    baseNut: CatNut | null;
    /** true for "Build your own" items: everything inside is the customer's choice */
    own: boolean;
    /** items with more than one size (Regular / Large juice): variantId -> amounts scale and the nutrition of that size's base */
    sizes?: Record<string, { scale: number; baseNut: CatNut | null }>;
  };
}

export interface CatAddon {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  nut: CatNut | null;
}

export interface CatReward {
  id: string;
  name: string;
  description: string | null;
  points: number;
  productId: string;
  variantId: string | null;
}

/** Item builders: fresh juice, mini sub and sandwich (see lib/build.ts) */
export type BuilderType = "JUICE" | "SUB" | "SANDWICH";

export interface CatBuildOption {
  id: string;
  builder: BuilderType;
  group: string; // FRUIT, SWEET, ICE, EXTRA (juice) · BREAD, SAUCE, MEAT, CHEESE, VEG (sub & sandwich)
  name: string;
  visual: string;
  /** stock used by one portion (fruits: a full glass of that fruit) */
  quantity: number;
  unit: string; // g, ml, pcs ("" when it uses no stock)
  /** Rs per portion added (fruits: the price difference for a full glass) */
  price: number;
  maxPortions: number;
  isDefault: boolean;
  isVeg: boolean;
  /** nutrition of one portion; null = unknown */
  nut: CatNut | null;
  benefit: string | null;
}

export interface Catalog {
  sizes: CatSize[];
  crusts: CatCrust[];
  toppings: CatTopping[];
  categories: CatCategory[];
  products: CatProduct[];
  addons: CatAddon[];
  rewards: CatReward[];
  buildOptions?: CatBuildOption[];
}

/** One chosen item inside a combo */
export interface ComboPick {
  slotId: string;
  productId: string;
  sizeId?: string;
  variantId?: string;
  crustId?: string;
  toppings?: Record<string, number>;
}

/** A line in the cart / POS ticket. Prices are always recomputed from the catalog. */
export interface CartLine {
  key: string;
  kind: "PIZZA" | "ITEM" | "COMBO";
  picks?: ComboPick[]; // COMBO only
  rewardId?: string; // claimed with points: price 0
  voucherId?: string; // free item from a completed stamp card (the server checks it and sets productId/variantId)
  productId?: string; // undefined => fully custom pizza
  variantId?: string; // for ITEM (and resolved for preset pizzas)
  sizeId?: string;
  crustId?: string;
  toppings?: Record<string, number>; // full composition (toppingId -> portions)
  addons?: Record<string, number>; // addonId -> qty
  build?: Record<string, number>; // juice / sub / sandwich builder: optionId -> portions (fruits: parts)
  quantity: number;
  note?: string;
}

export interface PricedLine {
  line: CartLine;
  name: string;
  sizeName?: string;
  crustName?: string;
  unitPrice: number;
  lineTotal: number;
  basePrice: number; // price before extras
  points: number; // points needed (reward lines)
  summary: string; // "+ Chicken · No Onion"
  valid: boolean;
  error?: string;
}

export type OrderTypeT = "DELIVERY" | "TAKEAWAY" | "DINE_IN";
export type ChannelT = "WEB" | "QR" | "POS" | "UBER" | "PICKME";
export type PaymentMethodT = "CASH" | "CARD" | "PAYHERE" | "UBER" | "PICKME";
export type OrderStatusT =
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";

export const GROUP_LABEL: Record<ToppingGroup, string> = {
  SAUCE: "Sauce",
  CHEESE: "Cheese",
  MEAT: "Meats",
  VEG: "Veggies",
  EXTRA: "Extras",
};
