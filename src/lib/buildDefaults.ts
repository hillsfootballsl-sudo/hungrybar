// The starting choices for the juice, mini sub and sandwich builders, and the three
// "Build your own" items. Used by the seed (new databases) and copied into the migrations
// 20261213000000_item_builders, 20261230120000_menu_sheet and 20261231120000_menu_guide (the live
// database). The owner edits them in Admin → Builders.
import type { BuilderType } from "./types";

export interface DefaultOption {
  builder: BuilderType;
  group: string;
  name: string;
  visual: string;
  key?: string; // id part when two choices share a drawing (default: visual)
  ingredient: string | null; // stock item name
  quantity: number; // per portion (fruits: a full glass)
  price: number; // per portion (fruits: difference for a full glass over the base price)
  max: number;
  isDefault?: boolean;
  veg?: boolean; // default true
}

const sub = (builder: "SUB" | "SANDWICH", g: { sauce: [number, number]; meat: [number, number][]; cheese: [number, number]; veg: number }): DefaultOption[] => [
  { builder, group: "BREAD", name: "Toasted", visual: "toasted", ingredient: null, quantity: 0, price: 0, max: 1, isDefault: true },
  { builder, group: "BREAD", name: "Soft (not toasted)", visual: "soft", ingredient: null, quantity: 0, price: 0, max: 1 },
  { builder, group: "SAUCE", name: "Mayonnaise", visual: "mayo", ingredient: "Mayonnaise", quantity: g.sauce[0], price: 0, max: 2 },
  { builder, group: "SAUCE", name: "Tomato Sauce", visual: "tomato_sauce", ingredient: "Tomato Sauce (home-made)", quantity: g.sauce[1], price: 0, max: 2 },
  { builder, group: "MEAT", name: "Tandoori Chicken", visual: "chicken", ingredient: "Tandoori Chicken", quantity: g.meat[0][0], price: g.meat[0][1], max: 2, veg: false },
  { builder, group: "MEAT", name: "Spicy Chicken", visual: "chicken", key: "spicy_chicken", ingredient: "Spicy Chicken", quantity: g.meat[0][0], price: g.meat[0][1], max: 2, veg: false },
  { builder, group: "MEAT", name: "Beef", visual: "beef", ingredient: "Beef", quantity: g.meat[1][0], price: g.meat[1][1], max: 2, veg: false },
  { builder, group: "MEAT", name: "Beef Pepperoni", visual: "pepperoni", ingredient: "Pepperoni (beef)", quantity: g.meat[2][0], price: g.meat[2][1], max: 2, veg: false },
  { builder, group: "CHEESE", name: "Mozzarella", visual: "cheese", ingredient: "Mozzarella Cheese", quantity: g.cheese[0], price: g.cheese[1], max: 2 },
  { builder, group: "CHEESE", name: "Cheddar Slice", visual: "cheese", key: "cheddar", ingredient: "Cheddar Cheese Slice", quantity: 1, price: g.cheese[1], max: 2 },
  { builder, group: "VEG", name: "Onion", visual: "onion", ingredient: "Onion", quantity: g.veg, price: 0, max: 2 },
  { builder, group: "VEG", name: "Green Bell Pepper", visual: "pepper_green", ingredient: "Green Bell Pepper", quantity: g.veg, price: 30, max: 2 },
  { builder, group: "VEG", name: "Red Bell Pepper", visual: "pepper_red", ingredient: "Red Bell Pepper", quantity: g.veg, price: 30, max: 2 },
  { builder, group: "VEG", name: "Capsicum", visual: "capsicum", ingredient: "Capsicum", quantity: g.veg, price: 30, max: 2 },
];

export const DEFAULT_BUILD_OPTIONS: DefaultOption[] = [
  // Juice: fruits share one glass. Quantity = grams for a full Regular 350 ml glass (a Large is 1.3×);
  // price = difference over Rs 450. Amounts from the owner's drinks guide (Dec 2026).
  { builder: "JUICE", group: "FRUIT", name: "Watermelon", visual: "watermelon", ingredient: "Watermelon", quantity: 330, price: 0, max: 3, isDefault: true },
  { builder: "JUICE", group: "FRUIT", name: "Papaya", visual: "papaya", ingredient: "Papaya", quantity: 250, price: 0, max: 3 },
  { builder: "JUICE", group: "FRUIT", name: "Pineapple", visual: "pineapple", ingredient: "Pineapple", quantity: 300, price: 40, max: 3 },
  { builder: "JUICE", group: "FRUIT", name: "Mango", visual: "mango", ingredient: "Mango", quantity: 170, price: 140, max: 3 },
  { builder: "JUICE", group: "FRUIT", name: "Avocado", visual: "avocado", ingredient: "Avocado", quantity: 130, price: 200, max: 3 },
  { builder: "JUICE", group: "FRUIT", name: "Passion Fruit", visual: "passion", ingredient: "Passion Fruit", quantity: 120, price: 100, max: 3 },
  { builder: "JUICE", group: "FRUIT", name: "Strawberry", visual: "strawberry", ingredient: "Strawberry", quantity: 150, price: 540, max: 3 },
  { builder: "JUICE", group: "SWEET", name: "No sugar", visual: "sugar0", ingredient: null, quantity: 0, price: 0, max: 1, isDefault: true }, // juices start with no sugar
  { builder: "JUICE", group: "SWEET", name: "Less sweet", visual: "sugar1", ingredient: "Sugar Syrup", quantity: 5, price: 0, max: 1 },
  { builder: "JUICE", group: "SWEET", name: "Normal sweet", visual: "sugar2", ingredient: "Sugar Syrup", quantity: 10, price: 0, max: 1 },
  { builder: "JUICE", group: "SWEET", name: "Extra sweet", visual: "sugar3", ingredient: "Sugar Syrup", quantity: 20, price: 0, max: 1 },
  { builder: "JUICE", group: "ICE", name: "No ice", visual: "ice0", ingredient: null, quantity: 0, price: 0, max: 1 },
  { builder: "JUICE", group: "ICE", name: "Less ice", visual: "ice1", ingredient: null, quantity: 0, price: 0, max: 1 },
  { builder: "JUICE", group: "ICE", name: "Normal ice", visual: "ice2", ingredient: null, quantity: 0, price: 0, max: 1, isDefault: true },
  { builder: "JUICE", group: "EXTRA", name: "Mint Leaves", visual: "mint", ingredient: "Mint Leaves", quantity: 5, price: 30, max: 2 },
  { builder: "JUICE", group: "EXTRA", name: "Lime Squeeze", visual: "lime", ingredient: "Lime", quantity: 15, price: 30, max: 2 },
  { builder: "JUICE", group: "EXTRA", name: "Soda Top-up", visual: "soda", ingredient: "Soda Water", quantity: 100, price: 60, max: 1 },
  { builder: "JUICE", group: "EXTRA", name: "Whey Protein Scoop", visual: "whey", ingredient: "Whey Protein (vanilla)", quantity: 30, price: 500, max: 2 },
  { builder: "JUICE", group: "EXTRA", name: "Cashew Crumble", visual: "cashew", ingredient: "Cashew Nuts", quantity: 15, price: 100, max: 2 },
  // 8 inch mini sub: Rs 310 roll + fillings (chicken sub = Rs 560, like the menu)
  ...sub("SUB", { sauce: [20, 15], meat: [[70, 250], [70, 350], [30, 250]], cheese: [30, 150], veg: 10 }),
  // Sandwich: Rs 290 bread + fillings (chicken = Rs 540, like the menu)
  ...sub("SANDWICH", { sauce: [15, 10], meat: [[60, 250], [60, 320], [25, 220]], cheese: [25, 120], veg: 8 }),
];

export interface DefaultBuildItem {
  builder: BuilderType;
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string; // slug
  art: string;
  veg: boolean;
  variant: string;
  price: number;
  royalty?: number;
  charity: number;
  recipe: [string, number][]; // the base only: the builder adds the rest
  /** a second, bigger size (the juice's Large 450 ml cup): fruit and sugar × scale */
  large?: { id: string; variant: string; price: number; scale: number; recipe: [string, number][] };
}

export const DEFAULT_BUILD_ITEMS: DefaultBuildItem[] = [
  {
    builder: "JUICE", id: "byo-juice", slug: "build-your-own-juice", name: "Build Your Own Juice", category: "fresh-juices", art: "juice:#FFA62B", veg: true,
    description: "Mix up to 3 fresh fruits in one glass, then choose the sweetness and ice.", variant: "Regular 350 ml", price: 450, charity: 20,
    recipe: [["Cup 350 ml + Lid + Straw", 1]],
    large: { id: "byo-juice-v-l", variant: "Large 450 ml", price: 550, scale: 1.3, recipe: [["Cup 450 ml + Dome Lid + Straw", 1]] },
  },
  {
    builder: "SUB", id: "byo-sub", slug: "build-your-own-mini-sub", name: "Build Your Own Mini Sub", category: "subs-sandwiches", art: "sub", veg: false,
    description: "An 8 inch roll with your meats, cheese, veggies and sauces. Toasted or soft.", variant: "8 inch", price: 310, royalty: 20, charity: 10,
    recipe: [["Sub Roll 8 inch", 1], ["Sandwich Wrap Paper", 1]],
  },
  {
    builder: "SANDWICH", id: "byo-sandwich", slug: "build-your-own-sandwich", name: "Build Your Own Sandwich", category: "subs-sandwiches", art: "sandwich", veg: false,
    description: "Fresh sandwich bread with your meats, cheese, veggies and sauces.", variant: "Regular", price: 290, royalty: 20, charity: 10,
    recipe: [["Sandwich Bread Slice", 2], ["Sandwich Wrap Paper", 1]],
  },
];

/** Menu items that can be changed in a builder: matched by category and a base ingredient in their recipe */
export const PRESET_BUILDERS: { builder: BuilderType; category: string; ingredients: string[] }[] = [
  { builder: "JUICE", category: "fresh-juices", ingredients: ["Watermelon", "Papaya", "Pineapple", "Mango", "Avocado", "Passion Fruit", "Strawberry"] },
  { builder: "SUB", category: "subs-sandwiches", ingredients: ["Sub Roll 8 inch"] },
  { builder: "SANDWICH", category: "subs-sandwiches", ingredients: ["Sandwich Bread Slice"] },
];

export const optionId = (o: DefaultOption) => `bo-${o.builder.toLowerCase()}-${o.group.toLowerCase()}-${o.key ?? o.visual}`;
