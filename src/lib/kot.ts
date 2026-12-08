// Kitchen order tickets (KOT) by section. Pure functions: used by the POS tablet, the admin
// screens and tests. Each section (Pizza, Subs, Bar…) gets its own ticket for its own printer;
// everything not in a section goes on the "main" ticket printed by the receipt printer.
import type { CartLine, ComboPick } from "./types";
import type { PrintItem, PrintOrder } from "./receipt";

export interface KitchenStation {
  id: string; // stable key, also used to remember this section's printer on each tablet
  name: string; // printed big at the top of the ticket, e.g. "PIZZA"
  categoryIds: string[];
  copies: number;
}

export interface KitchenSettings {
  splitKot: boolean; // false = one kitchen ticket with everything (old behaviour)
  mainName: string; // title of the ticket for everything else, printed on the receipt printer
  stations: KitchenStation[];
}

/** Product facts needed to route an order line to a section */
export interface KotRouting {
  category: Record<string, string>; // productId -> categoryId
  name: Record<string, string>; // productId -> product name
  reward: Record<string, string>; // rewardId -> productId
  customPizzaCategory: string | null; // where "build your own" pizzas go
}

export const MAIN = "main";

export interface KotGroup {
  key: string; // station id, or MAIN
  title: string;
  copies: number;
  items: PrintItem[];
}

type SourceItem = PrintItem & { kind?: string; line?: unknown };

/** Defaults matched to the menu's category slugs when nothing has been saved yet */
export const DEFAULT_STATIONS: { id: string; name: string; slugs: string[] }[] = [
  { id: "pizza", name: "Pizza", slugs: ["pizzas", "detroit"] },
  { id: "subs", name: "Subs & Sandwiches", slugs: ["subs-sandwiches"] },
  { id: "bar", name: "Juices & Mojitos", slugs: ["fresh-juices", "mojitos"] },
];

export function buildRouting(products: { id: string; name: string; categoryId: string; kind: string }[], rewards: { id: string; productId: string }[], pizzaCategoryId?: string | null): KotRouting {
  const category: Record<string, string> = {};
  const name: Record<string, string> = {};
  const pizzaCats = new Map<string, number>();
  for (const p of products) {
    category[p.id] = p.categoryId;
    name[p.id] = p.name;
    if (p.kind === "PIZZA") pizzaCats.set(p.categoryId, (pizzaCats.get(p.categoryId) ?? 0) + 1);
  }
  const busiest = [...pizzaCats.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { category, name, reward: Object.fromEntries(rewards.map((r) => [r.id, r.productId])), customPizzaCategory: pizzaCategoryId ?? busiest };
}

/** Split an order into one kitchen ticket per section (empty sections are left out). */
export function splitKot(order: { items: SourceItem[] }, k: KitchenSettings, r: KotRouting): KotGroup[] {
  const main: KotGroup = { key: MAIN, title: k.mainName || "Kitchen", copies: 1, items: [] };
  if (!k.splitKot || k.stations.length === 0) return order.items.length ? [{ ...main, items: order.items.map(plain) }] : [];

  const stationOfCategory = new Map<string, KitchenStation>();
  for (const s of k.stations) for (const c of s.categoryIds) if (!stationOfCategory.has(c)) stationOfCategory.set(c, s);
  const groups = new Map<string, KotGroup>(k.stations.map((s) => [s.id, { key: s.id, title: s.name, copies: Math.max(1, s.copies || 1), items: [] }]));
  groups.set(MAIN, main);

  const stationFor = (productId?: string, kind?: string) => {
    const cat = productId ? r.category[productId] : kind === "PIZZA" ? r.customPizzaCategory : undefined;
    return (cat && stationOfCategory.get(cat)?.id) || MAIN;
  };
  const push = (key: string, item: PrintItem) => {
    const list = groups.get(key)!.items;
    const same = list.find((x) => x.name === item.name && x.sizeName === item.sizeName && x.crustName === item.crustName && x.summary === item.summary && x.note === item.note);
    if (same) same.quantity += item.quantity;
    else list.push(item);
  };

  for (const it of order.items) {
    const line = (it.line ?? null) as Partial<CartLine> | null;
    const picks: ComboPick[] = line?.kind === "COMBO" && Array.isArray(line.picks) ? line.picks : [];
    if (picks.length) {
      // A deal: every part goes to its own section, marked with the deal's name
      const labels = (it.summary ?? "").split(" + ");
      const useLabels = labels.length === picks.length;
      picks.forEach((p, i) => {
        push(stationFor(p.productId), {
          name: useLabels ? labels[i] : r.name[p.productId] ?? "Item",
          quantity: it.quantity,
          lineTotal: 0,
          summary: `Part of ${it.name}`,
          note: it.note ?? null,
        });
      });
      continue;
    }
    const productId = (line?.rewardId && r.reward[line.rewardId]) || line?.productId;
    push(stationFor(productId, line?.kind ?? it.kind), plain(it));
  }

  return [...k.stations.map((s) => groups.get(s.id)!), main].filter((g) => g.items.length > 0);
}

function plain(i: SourceItem): PrintItem {
  return { name: i.name, sizeName: i.sizeName ?? null, crustName: i.crustName ?? null, quantity: i.quantity, lineTotal: i.lineTotal, summary: i.summary ?? null, note: i.note ?? null };
}

/** Order with only the items of one ticket (header fields are kept) */
export function withItems<T extends PrintOrder>(o: T, items: PrintItem[]): T {
  return { ...o, items };
}
