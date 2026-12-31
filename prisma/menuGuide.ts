// The owner's "premium drinks, slices and gym menu" guide (Dec 2026): pizza slices, two juice
// cups, Monin mojitos, milkshakes, iced coffee, falooda, protein shakes and gym food.
// Used by the seed (new databases); the migration 20261231120000_menu_guide adds the same to the
// live database. Recipes are per serving: [stock item name, amount in its unit].
// Costs are estimates from the guide; the owner corrects them in Admin → Stock.
// The migration 20261231140000_drinks_recipes brings the live menu in line with the owner's changes (31 Dec 2026): Hershey's chocolate syrup for chocolate; juices start with no sugar
// (sugar is a free choice); Ambewela chocolate milk in the chocolate drinks instead of milk + sugar; Ice Milo; Kuwwath.

export type Line = [string, number];

export const CUP_350 = "Cup 350 ml + Lid + Straw"; // was "Juice Cup + Lid + Straw"
export const CUP_450 = "Cup 450 ml + Dome Lid + Straw";
export const HERSHEYS = "Hershey's Chocolate Syrup"; // was "Chocolate Sauce"
export const CHOC_MILK = "Chocolate Milk (Ambewela)";
/** A Large juice uses 1.3× the fruit and sugar of a Regular one (450 ml / 350 ml) */
export const LARGE_SCALE = 1.3;

export interface GuideIngredient {
  name: string;
  unit: "g" | "ml" | "pcs";
  category: string;
  cost: number; // Rs per unit
  low: number; // low-stock alert
  stock: number; // sample opening stock for new databases (the live database starts at 0)
  pack?: boolean;
  sup?: "dairy" | "veg" | "pack" | "meat";
}

export const GUIDE_INGREDIENTS: GuideIngredient[] = [
  { name: CUP_450, unit: "pcs", category: "PACKAGING", cost: 27, low: 60, stock: 300, pack: true, sup: "pack" },
  { name: "Pizza Slice Tray", unit: "pcs", category: "PACKAGING", cost: 20, low: 40, stock: 200, pack: true, sup: "pack" },
  { name: "Falooda Spoon", unit: "pcs", category: "PACKAGING", cost: 10, low: 30, stock: 100, pack: true, sup: "pack" },
  { name: "Meal Bowl + Lid + Fork", unit: "pcs", category: "PACKAGING", cost: 40, low: 20, stock: 100, pack: true, sup: "pack" },
  { name: "Meal Box + Fork", unit: "pcs", category: "PACKAGING", cost: 40, low: 20, stock: 100, pack: true, sup: "pack" },
  { name: "Fresh Milk", unit: "ml", category: "BEVERAGE", cost: 0.55, low: 3000, stock: 10000, sup: "dairy" },
  { name: "Low-fat Milk", unit: "ml", category: "BEVERAGE", cost: 0.55, low: 2000, stock: 6000, sup: "dairy" },
  { name: "Vanilla Ice Cream", unit: "ml", category: "OTHER", cost: 0.8, low: 2000, stock: 6000, sup: "dairy" },
  { name: "Whipped Cream", unit: "g", category: "OTHER", cost: 1, low: 300, stock: 1000, sup: "dairy" },
  { name: "Plain Curd", unit: "g", category: "OTHER", cost: 1.1, low: 1000, stock: 3000, sup: "dairy" },
  { name: "Full-cream Milk Powder", unit: "g", category: "OTHER", cost: 2.9, low: 400, stock: 1200, sup: "dairy" },
  { name: "Skim Milk Powder", unit: "g", category: "OTHER", cost: 3.5, low: 400, stock: 1200, sup: "dairy" },
  { name: "Condensed Milk", unit: "g", category: "OTHER", cost: 1.7, low: 390, stock: 1170, sup: "dairy" },
  { name: "Whey Protein (chocolate)", unit: "g", category: "OTHER", cost: 10, low: 600, stock: 2000 },
  { name: "Whey Protein (vanilla)", unit: "g", category: "OTHER", cost: 10, low: 600, stock: 2000 },
  { name: "Eggs", unit: "pcs", category: "OTHER", cost: 50, low: 30, stock: 90 },
  { name: "Peanut Butter", unit: "g", category: "OTHER", cost: 2.6, low: 340, stock: 1020 },
  { name: "Rolled Oats", unit: "g", category: "OTHER", cost: 1.2, low: 500, stock: 2000 },
  { name: "Cold Brew Coffee", unit: "ml", category: "BEVERAGE", cost: 0.7, low: 1000, stock: 3000 },
  { name: HERSHEYS, unit: "g", category: "SAUCE", cost: 3.3, low: 300, stock: 1246 },
  // Ambewela chocolate milk (1 L packs, about Rs 600): already sweet, so the chocolate drinks get no sugar syrup
  { name: CHOC_MILK, unit: "ml", category: "BEVERAGE", cost: 0.6, low: 2000, stock: 6000, sup: "dairy" },
  { name: "Milo", unit: "g", category: "OTHER", cost: 2.8, low: 400, stock: 1200 },
  { name: "Dates", unit: "g", category: "FRUIT", cost: 1.8, low: 300, stock: 1000 },
  { name: "Bee Honey", unit: "g", category: "OTHER", cost: 4, low: 250, stock: 1000 },
  { name: "Oreo Cookies", unit: "pcs", category: "BAKERY", cost: 30, low: 24, stock: 72 },
  { name: "Monin Mojito Mint Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Passion Fruit Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Watermelon Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Strawberry Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Blue Curacao Syrup (non-alc)", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Lychee Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Rose Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Green Apple Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Vanilla Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Caramel Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Monin Hazelnut Syrup", unit: "ml", category: "BEVERAGE", cost: 7.1, low: 300, stock: 700 },
  { name: "Rose Syrup (falooda)", unit: "ml", category: "BEVERAGE", cost: 1.2, low: 500, stock: 1500 },
  { name: "Kithul Treacle", unit: "ml", category: "BEVERAGE", cost: 1.5, low: 300, stock: 750 },
  { name: "Banana", unit: "pcs", category: "FRUIT", cost: 35, low: 12, stock: 36, sup: "veg" },
  { name: "Lychee (tinned)", unit: "pcs", category: "FRUIT", cost: 21, low: 20, stock: 60 },
  { name: "Green Apple", unit: "g", category: "FRUIT", cost: 2, low: 300, stock: 1000, sup: "veg" },
  { name: "Ginger", unit: "g", category: "VEG", cost: 1, low: 100, stock: 300, sup: "veg" },
  { name: "Salad Mix (lettuce, cucumber, tomato)", unit: "g", category: "VEG", cost: 0.8, low: 500, stock: 2000, sup: "veg" },
  { name: "Glace Cherries", unit: "pcs", category: "OTHER", cost: 8, low: 20, stock: 60 },
  { name: "Basil Seeds (sabja)", unit: "g", category: "OTHER", cost: 2, low: 100, stock: 300 },
  { name: "Falooda Sev", unit: "g", category: "OTHER", cost: 0.5, low: 300, stock: 1000 },
  { name: "Jelly Cubes", unit: "g", category: "OTHER", cost: 0.5, low: 300, stock: 1000 },
  { name: "Cashew Nuts", unit: "g", category: "OTHER", cost: 5.5, low: 200, stock: 500 },
  { name: "Almond Slivers", unit: "g", category: "OTHER", cost: 4.5, low: 100, stock: 300 },
  { name: "Pistachios", unit: "g", category: "OTHER", cost: 9, low: 100, stock: 300 },
  { name: "Raisins", unit: "g", category: "OTHER", cost: 2, low: 100, stock: 300 },
  { name: "Tutti Frutti", unit: "g", category: "OTHER", cost: 2, low: 100, stock: 300 },
];

// ───────── categories (all slugs in menu order: new ones fit between the old ones) ─────────
export const CATEGORY_ORDER = [
  "deals", "pizzas", "pizza-slices", "detroit", "subs-sandwiches", "sides", "fresh-juices", "mojitos",
  "milkshakes", "iced-coffee", "falooda", "protein-shakes", "gym-food", "drinks",
];
export const GUIDE_CATEGORIES: { slug: string; name: string; tagline: string; icon: string }[] = [
  { slug: "pizza-slices", name: "Pizza Slices", tagline: "Grab & go · a slice of our 12 inch", icon: "slice" },
  { slug: "milkshakes", name: "Milkshakes", tagline: "Thick and creamy · 450 ml", icon: "shake" },
  { slug: "iced-coffee", name: "Iced Coffee", tagline: "Cold brewed in-house · 450 ml", icon: "coffee" },
  { slug: "falooda", name: "Falooda", tagline: "Layered, with ice cream and nuts", icon: "falooda" },
  { slug: "protein-shakes", name: "Protein Shakes", tagline: "Gym corner · with or without whey", icon: "protein" },
  { slug: "gym-food", name: "Gym Food", tagline: "Gym corner · high protein, made fresh", icon: "bowl" },
];

// ───────── pizza slices: a 12 inch pizza cut in 8, about 1.3 × (12 inch price ÷ 8) ─────────
// Each slice uses ⅛ of that pizza's 12 inch dough and toppings, plus a slice tray.
export const SLICE_ROYALTY = 25; // ⅛ of the 12 inch Rs 200
export const SLICE_CHARITY = 12.5; // ⅛ of the 12 inch Rs 100
export const SLICES: { slug: string; pizza: string[]; price: number; art: string }[] = [
  // pizza: the whole pizza's address, newest first (the live menu still uses some older ones)
  { slug: "margherita-slice", pizza: ["margherita"], price: 390, art: "slice:#3F9D45" },
  { slug: "double-cheese-slice", pizza: ["double-cheese"], price: 490, art: "slice:#F7D57A" },
  { slug: "veg-loaded-slice", pizza: ["veg-loaded"], price: 460, art: "slice:#4E9A3A" },
  { slug: "spicy-chicken-slice", pizza: ["spicy-chicken"], price: 530, art: "slice:#C0392B" },
  { slug: "tandoori-chicken-slice", pizza: ["tandoori-chicken"], price: 550, art: "slice:#C8662B" },
  { slug: "beef-slice", pizza: ["beef", "beef-supreme"], price: 590, art: "slice:#6B3A1F" },
  { slug: "chicken-pepperoni-slice", pizza: ["chicken-pepperoni"], price: 550, art: "slice:#B5452A" },
  { slug: "beef-pepperoni-slice", pizza: ["beef-pepperoni", "pepperoni"], price: 590, art: "slice:#8E2A1E" },
];

// ───────── fresh juices: Regular 350 ml (today's price) and Large 450 ml ─────────
// No sugar: customers add it (Less / Normal / Extra sweet, free). Fruit matches the juice builder's
// choices (Large = 1.3×); mint and lime are builder extras.
export const JUICES: { slug: string; desc: string; regular: { price: number; recipe: Line[] }; large: { price: number; recipe: Line[] } }[] = [
  {
    slug: "watermelon-juice", desc: "Fresh watermelon blended with mint leaves and a pinch of black salt",
    regular: { price: 450, recipe: [["Watermelon", 330], ["Mint Leaves", 5], [CUP_350, 1]] },
    large: { price: 550, recipe: [["Watermelon", 429], ["Mint Leaves", 5], [CUP_450, 1]] },
  },
  {
    slug: "pineapple-juice", desc: "Sweet pineapple with a little fresh ginger",
    regular: { price: 490, recipe: [["Pineapple", 300], ["Ginger", 4], [CUP_350, 1]] },
    large: { price: 590, recipe: [["Pineapple", 390], ["Ginger", 5], [CUP_450, 1]] },
  },
  {
    slug: "mango-juice", desc: "Thick and smooth like a lassi: ripe mango blended with a little milk",
    regular: { price: 590, recipe: [["Mango", 170], ["Fresh Milk", 50], [CUP_350, 1]] },
    large: { price: 690, recipe: [["Mango", 221], ["Fresh Milk", 70], [CUP_450, 1]] },
  },
  {
    slug: "papaya-juice", desc: "Ripe papaya with a squeeze of fresh lime",
    regular: { price: 450, recipe: [["Papaya", 250], ["Lime", 15], [CUP_350, 1]] },
    large: { price: 550, recipe: [["Papaya", 325], ["Lime", 15], [CUP_450, 1]] },
  },
  {
    slug: "avocado-juice", desc: "Creamy avocado blended with chilled milk. No sugar unless you choose it",
    regular: { price: 650, recipe: [["Avocado", 130], ["Fresh Milk", 110], [CUP_350, 1]] },
    large: { price: 790, recipe: [["Avocado", 169], ["Fresh Milk", 140], [CUP_450, 1]] },
  },
  {
    slug: "lime-juice", desc: "Fresh lime with a little mint and a pinch of salt. No sugar unless you add it",
    regular: { price: 350, recipe: [["Lime", 50], ["Mint Leaves", 1], [CUP_350, 1]] },
    large: { price: 420, recipe: [["Lime", 65], ["Mint Leaves", 1.5], [CUP_450, 1]] },
  },
];
export const JUICE_CHARITY = 20;

// ───────── Monin mojitos, 450 ml ─────────
const MOJITO_BASE: Line[] = [["Mint Leaves", 6], ["Lime", 35], ["Soda Water", 180], [CUP_450, 1]];
export const MOJITOS: { slug: string; name: string; desc: string; art: string; price: number; flavour: Line[]; sortOrder: number; isNew?: boolean }[] = [
  { slug: "classic-mint-mojito", name: "Classic Mint Mojito", desc: "Monin mojito mint, fresh lime, mint and soda over crushed ice", art: "mojito:#B8E986", price: 590, flavour: [["Monin Mojito Mint Syrup", 15], ["Sugar Syrup", 10]], sortOrder: 1 },
  { slug: "passion-fruit-mojito", name: "Passion Fruit Mojito", desc: "Monin passion fruit with fresh passion fruit pulp, lime, mint and soda", art: "mojito:#F9C80E", price: 650, flavour: [["Monin Passion Fruit Syrup", 15], ["Sugar Syrup", 5], ["Passion Fruit", 30]], sortOrder: 2 },
  { slug: "strawberry-mojito", name: "Strawberry Mojito", desc: "Monin strawberry with a sliced strawberry, lime, mint and soda", art: "mojito:#FF5D73", price: 690, flavour: [["Monin Strawberry Syrup", 15], ["Sugar Syrup", 5], ["Strawberry", 15]], sortOrder: 3 },
  { slug: "watermelon-mojito", name: "Watermelon Mojito", desc: "Monin watermelon with muddled fresh watermelon, lime, mint and soda", art: "mojito:#FF6B6B", price: 650, flavour: [["Monin Watermelon Syrup", 15], ["Watermelon", 80]], sortOrder: 4 },
  { slug: "blue-lagoon-mojito", name: "Blue Lagoon Mojito", desc: "Monin blue curaçao (alcohol-free), lime, mint and soda", art: "mojito:#3AB0FF", price: 690, flavour: [["Monin Blue Curacao Syrup (non-alc)", 15], ["Sugar Syrup", 10]], sortOrder: 5 },
  { slug: "lychee-rose-mojito", name: "Lychee Rose Mojito", desc: "Monin lychee and rose with whole lychees, lime, mint and soda", art: "mojito:#F7B7CF", price: 690, flavour: [["Monin Lychee Syrup", 10], ["Monin Rose Syrup", 5], ["Sugar Syrup", 5], ["Lychee (tinned)", 2]], sortOrder: 6, isNew: true },
  { slug: "green-apple-mojito", name: "Green Apple Mojito", desc: "Monin green apple with thin apple slices, lime, mint and soda", art: "mojito:#9BD770", price: 650, flavour: [["Monin Green Apple Syrup", 15], ["Sugar Syrup", 5], ["Green Apple", 15]], sortOrder: 7, isNew: true },
];
export const mojitoRecipe = (m: { flavour: Line[] }): Line[] => [...MOJITO_BASE, ...m.flavour];

// ───────── new menu items ─────────
export interface GuideItem {
  slug: string;
  name: string;
  desc: string;
  category: string; // slug
  art: string;
  tags: string[];
  sortOrder: number;
  builder?: "SUB" | "SANDWICH";
  price: number;
  variant: string;
  royalty?: number;
  charity?: number; // default: the 3.8% rule
  recipe: Line[];
  /** a second size (Kuwwath: Large 450 ml) */
  large?: { variant: string; price: number; recipe: Line[] };
}

const SHAKE_BASE: Line[] = [["Vanilla Ice Cream", 150], ["Fresh Milk", 200], [CUP_450, 1]];
const v450 = "450 ml";
export const GUIDE_ITEMS: GuideItem[] = [
  // Milkshakes (the chocolate ones use Ambewela chocolate milk and Hershey's syrup instead of fresh milk + sugar)
  { slug: "ice-milo", name: "Ice Milo", desc: "Milo whisked into chocolate milk over ice, with a spoon of Milo powder on top", category: "milkshakes", art: "coffee:#4E2D1A:#A0694A", tags: ["veg", "new"], sortOrder: 0, price: 650, variant: v450, recipe: [["Milo", 30], [CHOC_MILK, 220], [CUP_450, 1]] },
  { slug: "banana-kithul-shake", name: "Banana Kithul Shake", desc: "Ripe ambul banana, milk, vanilla ice cream and kithul treacle, with a dust of cinnamon", category: "milkshakes", art: "shake:#F4D35E", tags: ["veg", "new"], sortOrder: 1, price: 750, variant: v450, recipe: [["Banana", 1], ["Fresh Milk", 230], ["Vanilla Ice Cream", 75], ["Kithul Treacle", 10], [CUP_450, 1]] },
  { slug: "classic-vanilla-shake", name: "Classic Vanilla Shake", desc: "Vanilla ice cream, milk and Monin vanilla, topped with a whipped cream swirl", category: "milkshakes", art: "shake:#F7E7C6", tags: ["veg"], sortOrder: 2, price: 850, variant: v450, recipe: [...SHAKE_BASE, ["Monin Vanilla Syrup", 5], ["Whipped Cream", 20]] },
  { slug: "mango-shake", name: "Mango Shake", desc: "Ripe mango blended with vanilla ice cream and milk", category: "milkshakes", art: "shake:#FFB347", tags: ["veg"], sortOrder: 3, price: 890, variant: v450, recipe: [...SHAKE_BASE, ["Mango", 100]] },
  { slug: "chocolate-fudge-shake", name: "Chocolate Fudge Shake", desc: "Vanilla ice cream blended with chocolate milk and Hershey's chocolate syrup, with more Hershey's drizzled inside the cup", category: "milkshakes", art: "shake:#6B3A1F", tags: ["veg"], sortOrder: 4, price: 890, variant: v450, recipe: [["Vanilla Ice Cream", 150], [CHOC_MILK, 200], [HERSHEYS, 25], [CUP_450, 1]] },
  { slug: "cookies-cream-shake", name: "Cookies & Cream Shake", desc: "Vanilla ice cream, milk and Oreo cookies, with a cookie crumb crown", category: "milkshakes", art: "shake:#D9D2C5", tags: ["veg"], sortOrder: 5, price: 990, variant: v450, recipe: [...SHAKE_BASE, ["Oreo Cookies", 3]] },
  // Iced coffee
  { slug: "ceylon-kopi", name: "Ceylon Kopi", desc: "Vietnamese-style iced coffee: cold brew, condensed milk and milk over coffee ice", category: "iced-coffee", art: "coffee:#5A3A22", tags: ["veg", "new"], sortOrder: 1, price: 690, variant: v450, recipe: [["Cold Brew Coffee", 100], ["Condensed Milk", 30], ["Fresh Milk", 150], [CUP_450, 1]] },
  { slug: "iced-latte", name: "Iced Latte", desc: "Cold brew poured over cold milk and coffee ice", category: "iced-coffee", art: "coffee:#6F4426", tags: ["veg"], sortOrder: 2, price: 750, variant: v450, recipe: [["Cold Brew Coffee", 130], ["Fresh Milk", 230], ["Sugar Syrup", 15], [CUP_450, 1]] },
  { slug: "coffee-frappe", name: "Coffee Frappe", desc: "Cold brew blended with vanilla ice cream, milk and ice", category: "iced-coffee", art: "shake:#A57548", tags: ["veg"], sortOrder: 3, price: 790, variant: v450, recipe: [["Cold Brew Coffee", 90], ["Vanilla Ice Cream", 150], ["Fresh Milk", 130], [CUP_450, 1]] },
  { slug: "iced-caramel-latte", name: "Iced Caramel Latte", desc: "Cold brew, milk and Monin caramel over coffee ice", category: "iced-coffee", art: "coffee:#B07A3C", tags: ["veg"], sortOrder: 4, price: 850, variant: v450, recipe: [["Cold Brew Coffee", 130], ["Fresh Milk", 200], ["Monin Caramel Syrup", 10], ["Sugar Syrup", 5], [CUP_450, 1]] },
  { slug: "iced-hazelnut-latte", name: "Iced Hazelnut Latte", desc: "Cold brew, milk and Monin hazelnut over coffee ice", category: "iced-coffee", art: "coffee:#8A5A35", tags: ["veg"], sortOrder: 5, price: 850, variant: v450, recipe: [["Cold Brew Coffee", 130], ["Fresh Milk", 200], ["Monin Hazelnut Syrup", 10], ["Sugar Syrup", 5], [CUP_450, 1]] },
  { slug: "iced-vanilla-latte", name: "Iced Vanilla Latte", desc: "Cold brew, milk and Monin vanilla over coffee ice", category: "iced-coffee", art: "coffee:#9C6B43", tags: ["veg"], sortOrder: 6, price: 850, variant: v450, recipe: [["Cold Brew Coffee", 130], ["Fresh Milk", 200], ["Monin Vanilla Syrup", 10], ["Sugar Syrup", 5], [CUP_450, 1]] },
  { slug: "iced-mocha", name: "Iced Mocha", desc: "Cold brew over chocolate milk and coffee ice, with a Hershey's drizzle", category: "iced-coffee", art: "coffee:#4A2C1A:#A0694A", tags: ["veg"], sortOrder: 7, price: 850, variant: v450, recipe: [["Cold Brew Coffee", 130], [CHOC_MILK, 200], [HERSHEYS, 10], [CUP_450, 1]] },
  // Falooda
  { slug: "classic-falooda", name: "Classic Falooda", desc: "Rose syrup, basil seeds, falooda noodles, jelly, chilled sweet milk and vanilla ice cream. Contains milk.", category: "falooda", art: "falooda:#F9C5D5", tags: ["veg", "new"], sortOrder: 1, price: 750, variant: v450, recipe: [["Rose Syrup (falooda)", 20], ["Basil Seeds (sabja)", 3], ["Falooda Sev", 20], ["Jelly Cubes", 25], ["Fresh Milk", 170], ["Sugar Syrup", 10], ["Vanilla Ice Cream", 75], ["Glace Cherries", 1], [CUP_450, 1], ["Falooda Spoon", 1]] },
  { slug: "royal-dry-fruit-falooda", name: "Royal Dry Fruit Falooda", desc: "Cardamom milk, toasted cashews, almonds and pistachios, raisins and tutti frutti, with rose syrup, basil seeds, noodles, jelly and vanilla ice cream. Contains milk and nuts.", category: "falooda", art: "falooda:#F3D9B1", tags: ["veg", "new"], sortOrder: 2, price: 1090, variant: v450, recipe: [["Rose Syrup (falooda)", 20], ["Basil Seeds (sabja)", 3], ["Falooda Sev", 20], ["Jelly Cubes", 25], ["Fresh Milk", 255], ["Sugar Syrup", 5], ["Vanilla Ice Cream", 75], ["Cashew Nuts", 6], ["Almond Slivers", 4], ["Pistachios", 3], ["Raisins", 5], ["Tutti Frutti", 5], [CUP_450, 1], ["Falooda Spoon", 1]] },
  // Protein shakes: with whey
  { slug: "lean-choco-protein", name: "Lean Choco Protein", desc: "1 scoop chocolate whey shaken with chilled low-fat milk. About 34 g protein.", category: "protein-shakes", art: "protein:#4A2C1A", tags: ["veg", "new"], sortOrder: 1, price: 1090, variant: v450, recipe: [["Whey Protein (chocolate)", 30], ["Low-fat Milk", 300], [CUP_450, 1]] },
  { slug: "banana-power-shake", name: "Banana Power Shake", desc: "For gains: 1 scoop vanilla whey, banana, peanut butter, oats and milk. About 41 g protein.", category: "protein-shakes", art: "protein:#C99A2E", tags: ["veg", "new"], sortOrder: 2, price: 1190, variant: v450, recipe: [["Whey Protein (vanilla)", 30], ["Banana", 1], ["Peanut Butter", 15], ["Rolled Oats", 25], ["Fresh Milk", 250], [CUP_450, 1]] },
  { slug: "protein-iced-coffee", name: "Protein Iced Coffee", desc: "Cold brew, 1 scoop vanilla whey and low-fat milk over coffee ice. About 32 g protein.", category: "protein-shakes", art: "protein:#6F4426", tags: ["veg", "new"], sortOrder: 3, price: 1190, variant: v450, recipe: [["Cold Brew Coffee", 110], ["Whey Protein (vanilla)", 30], ["Low-fat Milk", 230], [CUP_450, 1]] },
  { slug: "mango-protein-smoothie", name: "Mango Protein Smoothie", desc: "1 scoop vanilla whey, ripe mango, plain curd and milk. About 34 g protein.", category: "protein-shakes", art: "protein:#E8922E", tags: ["veg", "new"], sortOrder: 4, price: 1290, variant: v450, recipe: [["Whey Protein (vanilla)", 30], ["Mango", 140], ["Plain Curd", 120], ["Fresh Milk", 120], [CUP_450, 1]] },
  // Protein shakes: no whey
  { slug: "peanut-banana-gainer", name: "Peanut Banana Gainer", desc: "No whey: milk, milk powder, peanut butter, oats and banana. About 26 g protein.", category: "protein-shakes", art: "shake:#D9B77E", tags: ["veg", "new"], sortOrder: 5, price: 950, variant: v450, recipe: [["Fresh Milk", 250], ["Full-cream Milk Powder", 30], ["Peanut Butter", 20], ["Rolled Oats", 25], ["Banana", 1], [CUP_450, 1]] },
  { slug: "lean-chocolate-milk", name: "Chocolate Protein Milk", desc: "No whey: Ambewela chocolate milk boosted with skim milk powder. About 22 g protein.", category: "protein-shakes", art: "shake:#7B4A2A", tags: ["veg", "new"], sortOrder: 6, price: 850, variant: v450, recipe: [[CHOC_MILK, 300], ["Skim Milk Powder", 35], [CUP_450, 1]] },
  { slug: "peanut-coffee-protein", name: "Peanut Coffee Protein", desc: "No whey: cold brew, low-fat milk, skim milk powder and peanut butter. About 24 g protein.", category: "protein-shakes", art: "coffee:#7A5230", tags: ["veg", "new"], sortOrder: 7, price: 950, variant: v450, recipe: [["Cold Brew Coffee", 100], ["Low-fat Milk", 220], ["Skim Milk Powder", 35], ["Peanut Butter", 15], [CUP_450, 1]] },
  // Kuwwath: a Sri Lankan energy drink, sweet from banana, dates and honey (no sugar); two cup sizes like the juices
  { slug: "kuwwath", name: "Kuwwath", desc: "Ripe banana, dates and bee honey blended with chilled fresh milk. Sweetened only by the fruit and honey", category: "fresh-juices", art: "juice:#B98A5E", tags: ["veg", "new"], sortOrder: 7, price: 690, variant: "Regular 350 ml", charity: JUICE_CHARITY,
    recipe: [["Banana", 1], ["Dates", 20], ["Bee Honey", 15], ["Fresh Milk", 180], [CUP_350, 1]],
    large: { variant: "Large 450 ml", price: 850, recipe: [["Banana", 1.5], ["Dates", 26], ["Bee Honey", 20], ["Fresh Milk", 230], [CUP_450, 1]] } },
  // Gym food (Rs 20 royalty and Rs 10 charity, like the subs)
  { slug: "tandoori-chicken-protein-bowl", name: "Tandoori Chicken Protein Bowl", desc: "120 g tandoori chicken, pan-tossed peppers and onion, fresh salad and mint-yogurt dressing. About 38 g protein.", category: "gym-food", art: "bowl:#C8662B", tags: ["new"], sortOrder: 1, price: 1290, variant: "Bowl", royalty: 20, charity: 10, recipe: [["Tandoori Chicken", 120], ["Green Bell Pepper", 25], ["Red Bell Pepper", 25], ["Capsicum", 15], ["Onion", 15], ["Salad Mix (lettuce, cucumber, tomato)", 80], ["Plain Curd", 45], ["Mint Leaves", 3], ["Lime", 10], ["Meal Bowl + Lid + Fork", 1]] },
  { slug: "gym-breakfast-box", name: "Gym Breakfast Box", desc: "3 boiled eggs, 100 g tandoori chicken, fresh salad and mint-yogurt dressing. About 48 g protein.", category: "gym-food", art: "box:#C8662B", tags: ["new"], sortOrder: 2, price: 1190, variant: "Box", royalty: 20, charity: 10, recipe: [["Eggs", 3], ["Tandoori Chicken", 100], ["Salad Mix (lettuce, cucumber, tomato)", 80], ["Plain Curd", 36], ["Mint Leaves", 4], ["Lime", 10], ["Meal Box + Fork", 1]] },
  { slug: "chicken-egg-protein-sandwich", name: "Chicken & Egg Protein Sandwich", desc: "2-egg omelette, tandoori chicken, onion and peppers with mint-yogurt instead of mayonnaise. About 34 g protein.", category: "gym-food", art: "sandwich", tags: ["new"], sortOrder: 3, builder: "SANDWICH", price: 790, variant: "Regular", royalty: 20, charity: 10, recipe: [["Sandwich Bread Slice", 2], ["Eggs", 2], ["Tandoori Chicken", 60], ["Onion", 8], ["Green Bell Pepper", 8], ["Plain Curd", 25], ["Mint Leaves", 2], ["Sandwich Wrap Paper", 1]] },
  { slug: "double-chicken-lean-sub", name: "Double Chicken Lean Sub", desc: "8 inch sub with double tandoori chicken, onion and peppers, mint-yogurt instead of mayonnaise, no cheese. About 44 g protein.", category: "gym-food", art: "sub", tags: ["new"], sortOrder: 4, builder: "SUB", price: 820, variant: "8 inch", royalty: 20, charity: 10, recipe: [["Sub Roll 8 inch", 1], ["Tandoori Chicken", 140], ["Onion", 10], ["Green Bell Pepper", 10], ["Plain Curd", 30], ["Mint Leaves", 2], ["Sandwich Wrap Paper", 1]] },
];

/** Gym-friendly 7 inch pizza, in the Pizzas category so the pizza kitchen makes it */
export const PROTEIN_PIZZA = {
  slug: "protein-pizza",
  name: "Protein Pizza",
  desc: "Gym-friendly 7 inch: double tandoori chicken, mozzarella, green pepper and onion. Best on the thin & crispy crust.",
  price7: 1890,
  toppings: { "Tomato Sauce": 1, Mozzarella: 1, "Tandoori Chicken": 2, "Green Bell Pepper": 1, "Onion Wedges": 1 } as Record<string, number>,
  sortOrder: 10,
};

// ───────── add-ons (per category; customers tick them on the item card, the till taps them) ─────────
export const GUIDE_ADDONS: { key: string; category: string; name: string; price: number; ingredient: string; qty: number }[] = [
  ...["milkshakes", "iced-coffee", "protein-shakes"].flatMap((c) => [
    { key: `${c}-whey`, category: c, name: "Whey scoop", price: 500, ingredient: "Whey Protein (vanilla)", qty: 30 },
    { key: `${c}-boost`, category: c, name: "Milk protein boost", price: 250, ingredient: "Skim Milk Powder", qty: 35 },
  ]),
  // juices are sugar-free: the plain ones (Lime, Kuwwath) get sugar as a free tick; built juices have the sweetness step
  { key: "fresh-juices-sugar", category: "fresh-juices", name: "Add sugar", price: 0, ingredient: "Sugar Syrup", qty: 15 },
  { key: "gym-food-chicken", category: "gym-food", name: "Extra chicken", price: 250, ingredient: "Tandoori Chicken", qty: 60 },
  { key: "gym-food-egg", category: "gym-food", name: "Boiled egg", price: 80, ingredient: "Eggs", qty: 1 },
];

// ───────── deals in their own categories ─────────
export const GUIDE_COMBOS: { slug: string; name: string; desc: string; category: string; price: number; sortOrder: number; slots: { label: string; quantity: number; options: [string, number][] }[] }[] = [
  {
    slug: "slice-mojito-deal", name: "Slice & Mojito", desc: "2 chicken or beef slices + a Monin mojito", category: "pizza-slices", price: 1590, sortOrder: 9,
    slots: [
      { label: "Your 2 slices", quantity: 2, options: [["tandoori-chicken-slice", 0], ["spicy-chicken-slice", 0], ["chicken-pepperoni-slice", 0], ["beef-slice", 40], ["beef-pepperoni-slice", 40]] },
      { label: "Your mojito", quantity: 1, options: [["classic-mint-mojito", 0], ["passion-fruit-mojito", 60], ["watermelon-mojito", 60], ["green-apple-mojito", 60], ["strawberry-mojito", 100], ["blue-lagoon-mojito", 100], ["lychee-rose-mojito", 100]] },
    ],
  },
  {
    slug: "gym-power-combo", name: "Gym Power Combo", desc: "Gym Breakfast Box + a no-whey protein shake. About 72 g protein.", category: "gym-food", price: 1890, sortOrder: 5,
    slots: [
      { label: "Gym Breakfast Box", quantity: 1, options: [["gym-breakfast-box", 0]] },
      { label: "Your shake", quantity: 1, options: [["lean-chocolate-milk", 0], ["peanut-banana-gainer", 100], ["peanut-coffee-protein", 100]] },
    ],
  },
];

/** The charity rule for items without a fixed amount: 3.8% of the price, to the nearest Rs 5, at least Rs 5 */
export const ruleCharity = (price: number) => Math.max(5, Math.round((price * 0.038) / 5) * 5);
export const itemCharity = (i: GuideItem) => i.charity ?? ruleCharity(i.price);
