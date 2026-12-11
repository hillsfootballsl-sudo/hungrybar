// Turns a Report into plain sections of tiles, bars and tables. The PDF and the Excel file are
// both drawn from this, so the downloads always say the same thing as the screen.
import type { Kpis, Report } from "./reportTypes";
import { change, changePts, days, dayLabel, filterSummary, highlights, hourLabel, mins, monthLabel, num, pct, rs, share, shortDate, dateTime, PAY_STATUS_LABEL, ROLE_LABEL } from "./reportTypes";

export type Fmt = "rs" | "num" | "pct" | "dec" | "min" | "txt";
export type Cell = string | number | null | { v: number | null; f: Fmt };
export interface XTable {
  title: string;
  note?: string;
  head: string[];
  fmt: Fmt[]; // one per column
  rows: Cell[][];
  total?: Cell[];
}
export interface XBars {
  title: string;
  fmt: Fmt;
  rows: { label: string; value: number; color?: string }[];
  kind?: "bars" | "columns" | "split";
}
export interface XSection {
  id: SectionId;
  title: string;
  intro: string;
  tiles: { label: string; value: string; sub?: string }[];
  bullets?: string[];
  charts: XBars[];
  tables: XTable[];
}

export const SECTION_LIST = [
  { id: "overview", label: "Overview" },
  { id: "sales", label: "Sales" },
  { id: "money", label: "Money & accounts" },
  { id: "products", label: "Products" },
  { id: "customers", label: "Customers" },
  { id: "stock", label: "Stock" },
  { id: "team", label: "Team" },
  { id: "giving", label: "Royalty & charity" },
] as const;
export type SectionId = (typeof SECTION_LIST)[number]["id"];

export const SECTOR_COLORS: Record<string, string> = { FOOD: "#2a78d6", PACKAGING: "#eb6834", ROYALTY: "#1baf7a", CHARITY: "#eda100", DELIVERY: "#e87ba4", PLATFORM: "#008300", PROFIT: "#6250d6" };
export const SECTOR_LABEL: Record<string, string> = { FOOD: "Food cost", PACKAGING: "Packaging", ROYALTY: "Royalty", CHARITY: "Charity", DELIVERY: "Delivery fees", PLATFORM: "Uber/PickMe fee", PROFIT: "Profit" };

export function fmtCell(c: Cell): string {
  if (c == null) return "";
  if (typeof c === "string") return c;
  if (typeof c === "number") return num(c);
  if (c.v == null || !Number.isFinite(c.v)) return "-";
  switch (c.f) {
    case "rs":
      return rs(c.v);
    case "pct":
      return pct(c.v, Math.abs(c.v) < 0.1 && c.v !== 0 ? 1 : 0);
    case "dec":
      return c.v.toFixed(1);
    case "min":
      return mins(c.v);
    case "num":
      return num(c.v);
    default:
      return String(c.v);
  }
}
export const fmtValue = (v: number, f: Fmt) => fmtCell({ v, f });
const R = (v: number | null): Cell => ({ v, f: "rs" });
const P = (v: number | null): Cell => ({ v, f: "pct" });
const N = (v: number | null): Cell => ({ v, f: "num" });
const D = (v: number | null): Cell => ({ v, f: "dec" });
const M = (v: number | null): Cell => ({ v, f: "min" });

/** The profit & loss lines for a set of totals */
/** Running costs belong to the whole shop: left out of the P&L when it's filtered to one channel or order type */
export const runningOf = (r: Report) => (r.filters.channel || r.filters.type ? null : r.running);

export function pnlLines(k: Kpis, waste = 0, staff: { cost: number; meals: number } = { cost: 0, meals: 0 }, running: Report["running"] | null = null) {
  const lines: { label: string; v: number; kind: "line" | "less" | "sub" | "total"; note?: string }[] = [
    { label: "Sales at menu prices", v: k.gross, kind: "line" },
    { label: "Discounts given", v: -k.discount, kind: "less", note: k.comeback > 0 ? `includes ${rs(k.comeback)} of stamp-card comeback discounts` : undefined },
    { label: "Sales after discounts", v: k.net, kind: "sub" },
    { label: "Delivery fees charged", v: k.delivery, kind: "line" },
    { label: "Total billed to customers", v: k.total, kind: "sub" },
    { label: "Delivery fees passed to riders", v: -k.delivery, kind: "less" },
    { label: "Food (ingredients used, at cost)", v: -k.food, kind: "less" },
    { label: "Packaging", v: -k.pack, kind: "less" },
    { label: "Royalty", v: -k.royalty, kind: "less" },
    { label: "Charity", v: -k.charity, kind: "less" },
    { label: "Uber / PickMe commission & promotions", v: -k.platform, kind: "less" },
    { label: "Profit", v: k.profit, kind: "total" },
  ];
  if (k.refunds > 0) lines.push({ label: "Refunded to customers", v: -k.refunds, kind: "less" });
  if (waste > 0) lines.push({ label: "Stock thrown away (wastage)", v: -waste, kind: "less" });
  if (staff.cost > 0) lines.push({ label: `Staff meals (${staff.meals}), at cost`, v: -staff.cost, kind: "less" });
  const after = [k.refunds > 0 && "refunds", waste > 0 && "wastage", staff.cost > 0 && "staff meals"].filter(Boolean) as string[];
  const kept = k.profit - k.refunds - waste - staff.cost;
  if (after.length) lines.push({ label: `Profit after ${after.length > 1 ? `${after.slice(0, -1).join(", ")} & ${after[after.length - 1]}` : after[0]}`, v: kept, kind: "total" });
  if (running && running.total > 0) {
    for (const c of [...running.cats].sort((a, b) => b.amount - a.amount)) lines.push({ label: c.label, v: -c.amount, kind: "less" });
    lines.push({ label: "Profit after running costs", v: kept - running.total, kind: "total", note: "rent, bills, salaries, marketing… from Admin → Expenses" });
  }
  return lines;
}

export function buildSections(r: Report, ids: readonly SectionId[]): XSection[] {
  const k = r.kpis;
  const p = r.prev;
  const vs = (now: number, before: number | undefined) => {
    const c = change(now, before);
    return c && r.compareRange ? `${c.text} vs before` : undefined;
  };
  const waste = r.inventory.reduce((s, i) => s + i.wasteValue, 0);
  const out: XSection[] = [];
  const trendLabel = (key: string) => (r.trendUnit === "day" ? dayLabel(key) : monthLabel(key));

  for (const id of ids) {
    if (id === "overview") {
      out.push({
        id,
        title: "Overview",
        intro: "The headline numbers for the period, and what stands out.",
        tiles: [
          { label: "Sales after discounts", value: rs(k.net), sub: vs(k.net, p?.net) },
          { label: "Orders", value: num(k.orders), sub: vs(k.orders, p?.orders) },
          { label: "Average bill", value: rs(k.orders ? k.total / k.orders : 0), sub: vs(k.orders ? k.total / k.orders : 0, p && p.orders ? p.total / p.orders : undefined) },
          { label: "Profit", value: rs(k.profit), sub: `${pct(share(k.profit, k.net))} of sales` },
          { label: "Customers", value: num(k.customers), sub: `${num(k.newCustomers)} new` },
          { label: "Items sold", value: num(k.items), sub: vs(k.items, p?.items) },
          { label: "Food cost", value: pct(share(k.food, k.net), 1), sub: p ? `of sales · ${changePts(share(k.food, k.net), share(p.food, p.net))?.text ?? ""}` : "of sales" },
          { label: "Discounts", value: rs(k.discount), sub: `${pct(share(k.discount, k.gross), 1)} of menu prices` },
        ],
        bullets: highlights(r),
        charts: [
          { title: r.trendUnit === "day" ? "Sales after discounts, per day" : "Sales after discounts, per month", fmt: "rs", kind: "columns", rows: r.trend.map((t) => ({ label: trendLabel(t.k), value: t.net })) },
          {
            title: "Where the money from sales went",
            fmt: "rs",
            kind: "split",
            rows: [
              { label: "Food cost", value: k.food, color: SECTOR_COLORS.FOOD },
              { label: "Packaging", value: k.pack, color: SECTOR_COLORS.PACKAGING },
              { label: "Royalty", value: k.royalty, color: SECTOR_COLORS.ROYALTY },
              { label: "Charity", value: k.charity, color: SECTOR_COLORS.CHARITY },
              { label: "Uber/PickMe fee", value: k.platform, color: SECTOR_COLORS.PLATFORM },
              { label: "Profit", value: Math.max(0, k.profit), color: SECTOR_COLORS.PROFIT },
            ],
          },
        ],
        tables: p && r.compareRange
          ? [
              {
                title: `This period vs ${r.compareRange.label}`,
                head: ["", "This period", "Before", "Change"],
                fmt: ["txt", "txt", "txt", "txt"],
                rows: (
                  [
                    ["Sales after discounts", k.net, p.net, "rs"],
                    ["Orders", k.orders, p.orders, "num"],
                    ["Average bill", k.orders ? k.total / k.orders : 0, p.orders ? p.total / p.orders : 0, "rs"],
                    ["Profit", k.profit, p.profit, "rs"],
                    ["Customers", k.customers, p.customers, "num"],
                    ["New customers", k.newCustomers, p.newCustomers, "num"],
                    ["Items sold", k.items, p.items, "num"],
                    ["Discounts", k.discount, p.discount, "rs"],
                    ["Cancelled orders", k.cancelled, p.cancelled, "num"],
                  ] as [string, number, number, "rs" | "num"][]
                ).map(([l, a, b, f]) => [l, fmtValue(a, f), fmtValue(b, f), change(a, b)?.text ?? "-"]),
              },
            ]
          : [],
      });
    }

    if (id === "sales") {
      const hours = new Map<number, number>();
      for (const c of r.heat) hours.set(c.h, (hours.get(c.h) ?? 0) + c.n);
      const days = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, n: r.heat.filter((c) => c.d === d).reduce((s, c) => s + c.n, 0), v: r.heat.filter((c) => c.d === d).reduce((s, c) => s + c.v, 0) }));
      const paid = (m: string) => r.payments.filter((x) => x.method === m);
      const methods = [...new Set(r.payments.map((x) => x.method))];
      out.push({
        id,
        title: "Sales",
        intro: "When, where and how people ordered.",
        tiles: [
          { label: "Sales after discounts", value: rs(k.net) },
          { label: "Orders", value: num(k.orders), sub: `${num(k.orders / Math.max(1, r.range.days))} a day` },
          { label: "Delivery fees", value: rs(k.delivery) },
          { label: "Cancelled", value: num(k.cancelled), sub: rs(k.cancelledValue) },
        ],
        charts: [
          { title: "Orders by hour of the day", fmt: "num", kind: "columns", rows: [...hours.entries()].sort((a, b) => a[0] - b[0]).map(([h, n]) => ({ label: hourLabel(h), value: n })) },
          { title: "Sales by channel", fmt: "rs", rows: r.channels.map((c) => ({ label: c.label, value: c.value })) },
        ],
        tables: [
          { title: r.trendUnit === "day" ? "Day by day" : "Month by month", head: [r.trendUnit === "day" ? "Day" : "Month", "Orders", "Sales after discounts", "Profit", "Customers"], fmt: ["txt", "num", "rs", "rs", "num"], rows: r.trend.map((t) => [r.trendUnit === "day" ? dayLabel(t.k, true) : monthLabel(t.k, true), N(t.orders), R(t.net), R(t.profit), N(t.customers)]) },
          { title: "By day of the week", head: ["Day", "Orders", "Sales", "Share of sales"], fmt: ["txt", "num", "rs", "pct"], rows: days.map((d) => [["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.d], N(d.n), R(d.v), P(share(d.v, k.net))]) },
          { title: "By channel", head: ["Channel", "Orders", "Sales", "Share", "Average", "App fees"], fmt: ["txt", "num", "rs", "pct", "rs", "rs"], rows: r.channels.map((c) => [c.label, N(c.orders), R(c.value), P(share(c.value, k.net)), R(c.orders ? c.value / c.orders : 0), R(c.extra ?? 0)]) },
          { title: "By order type", head: ["Type", "Orders", "Sales", "Share"], fmt: ["txt", "num", "rs", "pct"], rows: r.types.map((c) => [c.label, N(c.orders), R(c.value), P(share(c.value, k.net))]) },
          {
            title: "Payments",
            note: "Total billed, delivery included.",
            head: ["Method", "Paid", "Not paid yet", "Refunded", "Orders"],
            fmt: ["txt", "rs", "rs", "rs", "num"],
            rows: methods.map((m) => {
              const xs = paid(m);
              const by = (s: string) => xs.filter((x) => x.status === s).reduce((a, x) => a + x.total, 0);
              return [m, R(by("PAID")), R(by("UNPAID") + by("FAILED")), R(by("REFUNDED")), N(xs.reduce((a, x) => a + x.orders, 0))];
            }),
          },
          ...(r.zones.length ? [{ title: "Deliveries by area", head: ["Area", "Courier", "Orders", "Delivery fees", "Courier cost"], fmt: ["txt", "txt", "num", "rs", "rs"] as Fmt[], rows: r.zones.map((z) => [z.zone, z.courier === "APP" ? "The app's rider" : z.courier === "UBER" ? "Uber (we booked)" : z.courier === "PICKME" ? "PickMe (we booked)" : "Our rider", N(z.orders), R(z.fees), z.costed ? R(z.courierCost) : "-"]) }] : []),
          ...(r.promos.length ? [{ title: "Promo codes", head: ["Code", "Orders", "Discount given", "Sales"], fmt: ["txt", "num", "rs", "rs"] as Fmt[], rows: r.promos.map((x) => [x.code, N(x.orders), R(x.discount), R(x.sales)]) }] : []),
          { title: "Basket size", head: ["Items in the order", "Orders", "Average bill"], fmt: ["txt", "num", "rs"], rows: r.basket.map((b) => [b.size >= 5 ? "5 or more" : String(b.size), N(b.orders), R(b.avg)]) },
          ...(r.cancels.length ? [{ title: "Cancelled orders", head: ["Reason", "Orders", "Value"], fmt: ["txt", "num", "rs"] as Fmt[], rows: r.cancels.map((c) => [c.reason, N(c.orders), R(c.value)]) }] : []),
        ],
      });
    }

    if (id === "money") {
      const run = runningOf(r);
      const lines = pnlLines(k, waste, r.staffFood, run);
      const netAfter = (m: Report["months"][number]) => m.profit - m.refunds - m.waste - m.staffFood - m.running;
      const sum = (f: (m: Report["months"][number]) => number) => r.months.reduce((a, m) => a + f(m), 0);
      const purchases = sum((m) => m.purchases);
      out.push({
        id,
        title: "Money & accounts",
        intro: "Profit and loss for the period, month by month, and money that went out.",
        tiles: [
          { label: "Sales after discounts", value: rs(k.net) },
          { label: "Profit", value: rs(k.profit), sub: `${pct(share(k.profit, k.net))} margin` },
          { label: "Stock bought", value: rs(purchases), sub: `${rs(sum((m) => m.unpaidBills))} not paid yet` },
          { label: "Cash drawer expenses", value: rs(sum((m) => m.cashOut)) },
          { label: "Staff meals", value: rs(r.staffFood.cost), sub: `${num(r.staffFood.meals)} meals at cost · ${rs(r.staffFood.value)} on the menu` },
          { label: "Running costs", value: rs(r.running.total), sub: r.running.cats.length ? `${[...r.running.cats].sort((a, b) => b.amount - a.amount).slice(0, 2).map((c) => c.label.toLowerCase()).join(", ")}…` : "rent, bills, salaries: none entered" },
          ...(run ? [{ label: "Profit after running costs", value: rs(lines[lines.length - 1].v), sub: `${pct(share(lines[lines.length - 1].v, k.net))} of sales` }] : []),
        ],
        charts: [],
        tables: [
          { title: "Profit & loss", note: `Food cost is what the recipes used, at cost price. Wastage, staff meals and running costs are separate costs.${r.running.total && !run ? " Running costs are left out because the report is filtered to one channel or order type." : ""}`, head: ["", "Amount", "% of sales"], fmt: ["txt", "rs", "pct"], rows: lines.map((l) => [l.label + (l.note ? ` (${l.note})` : ""), R(l.v), P(share(l.v, k.net))]) },
          {
            title: "Month by month",
            note: run ? "Net profit = profit − refunds − wastage − staff meals − running costs." : undefined,
            head: ["Month", "Orders", "Sales after discounts", "Discounts", "Food", "Packaging", "Royalty", "Charity", "App fees", "Profit", "Margin", "Stock bought", "Wastage", "Staff meals", "Running costs", ...(run ? ["Net profit"] : [])],
            fmt: ["txt", "num", "rs", "rs", "rs", "rs", "rs", "rs", "rs", "rs", "pct", "rs", "rs", "rs", "rs", ...(run ? (["rs"] as Fmt[]) : [])],
            rows: r.months.map((m) => [monthLabel(m.month), N(m.orders), R(m.net), R(m.discount), R(m.food), R(m.pack), R(m.royalty), R(m.charity), R(m.platform), R(m.profit), P(share(m.profit, m.net)), R(m.purchases), R(m.waste), R(m.staffFood), R(m.running), ...(run ? [R(netAfter(m))] : [])]),
            total: ["Total", N(sum((m) => m.orders)), R(sum((m) => m.net)), R(sum((m) => m.discount)), R(sum((m) => m.food)), R(sum((m) => m.pack)), R(sum((m) => m.royalty)), R(sum((m) => m.charity)), R(sum((m) => m.platform)), R(sum((m) => m.profit)), P(share(sum((m) => m.profit), sum((m) => m.net))), R(purchases), R(sum((m) => m.waste)), R(sum((m) => m.staffFood)), R(sum((m) => m.running)), ...(run ? [R(sum(netAfter))] : [])],
          },
          ...(r.running.cats.length
            ? [
                { title: "Running costs by type", note: "From Admin → Expenses. Shop-wide: they don't follow the channel or order-type filters.", head: ["Type", "Payments", "Amount", "Share"], fmt: ["txt", "num", "rs", "pct"] as Fmt[], rows: [...r.running.cats].sort((a, b) => b.amount - a.amount).map((c) => [c.label, N(c.count), R(c.amount), P(share(c.amount, r.running.total))]), total: ["Total", N(r.running.cats.reduce((a, c) => a + c.count, 0)), R(r.running.total), P(1)] },
                { title: "Running costs paid", head: ["Date", "Type", "What", "Paid from", "Amount", "Note"], fmt: ["txt", "txt", "txt", "txt", "rs", "txt"] as Fmt[], rows: r.running.list.map((e) => [shortDate(e.date), e.category, e.what, e.paidFrom, R(e.amount), e.note ?? ""]) },
              ]
            : []),
          ...(r.apps.length
            ? [
                {
                  title: "Uber / PickMe orders",
                  note: "Sales at the app prices. “The app kept” is the real figure where staff typed the payout, else the usual commission %.",
                  head: ["App", "Orders", "Sales on the app", "The app kept", "Kept %", "We got", "Payouts typed", "Food & packaging", "Profit"],
                  fmt: ["txt", "num", "rs", "rs", "pct", "rs", "txt", "rs", "rs"] as Fmt[],
                  rows: r.apps.map((a) => [a.channel === "UBER" ? "Uber Eats" : "PickMe Food", N(a.orders), R(a.sales), R(a.kept), P(share(a.kept, a.sales)), R(a.got), `${a.typed} of ${a.orders}`, R(a.cost), R(a.profit)]),
                },
              ]
            : []),
          {
            title: "Money set aside (all time)",
            note: "What each sector has collected since the start, what's been paid out of it, and what's still held.",
            head: ["Sector", "Collected", "Paid out", "Still held"],
            fmt: ["txt", "rs", "rs", "rs"],
            rows: r.balances.map((b) => [b.label, R(b.collected), R(b.paidOut), R(b.balance)]),
          },
          ...(r.payoutList.length ? [{ title: "Payouts recorded in this period", head: ["Date", "From", "Amount", "Note"], fmt: ["txt", "txt", "rs", "txt"] as Fmt[], rows: r.payoutList.map((x) => [shortDate(x.date), SECTOR_LABEL[x.sector] ?? x.sector, R(x.amount), x.note ?? ""]) }] : []),
          ...(r.cashMoves.length ? [{ title: "Cash drawer in & out", head: ["", "Reason", "Times", "Amount"], fmt: ["txt", "txt", "num", "rs"] as Fmt[], rows: r.cashMoves.map((c) => [c.type === "OUT" ? "Out" : "In", c.reason, N(c.count), R(c.amount)]) }] : []),
        ],
      });
    }

    if (id === "products") {
      const sold = r.products.filter((x) => x.qty > 0);
      const slow = [...r.products].filter((x) => x.kind !== "COMBO" || x.qty > 0).sort((a, b) => a.qty - b.qty || a.sales - b.sales).slice(0, 12);
      out.push({
        id,
        title: "Products",
        intro: "What sells fast, what sits still, and what people add or pair.",
        tiles: [
          { label: "Items sold", value: num(k.items) },
          { label: "Different items sold", value: num(sold.length), sub: `of ${num(r.products.length)} on the menu` },
          { label: "Pizzas changed", value: pct(share(r.extras.changed, r.extras.preset)), sub: "had something added or removed" },
          { label: "Build-your-own pizzas", value: num(r.extras.customPizzas) },
        ],
        charts: [
          { title: "Fastest movers (number sold)", fmt: "num", rows: [...sold].sort((a, b) => b.qty - a.qty).slice(0, 10).map((x) => ({ label: x.name, value: x.qty })) },
          { title: "Sales by menu section", fmt: "rs", rows: r.categories.slice(0, 10).map((c) => ({ label: c.name, value: c.sales })) },
        ],
        tables: [
          {
            title: "Every item",
            note: "A items bring 80% of sales (never run out), B the next 15%, C the last 5%.",
            head: ["Item", "Section", "Sold", "Sales", "Share", "Kept after costs", "Before", "Group"],
            fmt: ["txt", "txt", "num", "rs", "pct", "pct", "num", "txt"],
            rows: r.products.map((x) => [x.name, x.category, N(x.qty), R(x.sales), P(share(x.sales, r.products.reduce((a, y) => a + y.sales, 0))), x.sales ? P(x.margin) : "-", r.compareRange ? N(x.prevQty) : "-", x.abc]),
          },
          { title: "Slowest movers", note: "Items on the menu that sold least. New items may just need time.", head: ["Item", "Section", "Sold", "Last sold", "Days on menu"], fmt: ["txt", "txt", "num", "txt", "num"], rows: slow.map((x) => [x.name, x.category, N(x.qty), x.lastSold ? shortDate(x.lastSold) : "Not in this period", N(x.daysOnMenu)]) },
          { title: "Pizza sizes", head: ["Size", "Sold", "Sales"], fmt: ["txt", "num", "rs"], rows: r.sizes.map((s) => [s.name, N(s.qty), R(s.sales)]) },
          ...(r.crusts.length ? [{ title: "Crusts", head: ["Crust", "Sold"], fmt: ["txt", "num"] as Fmt[], rows: r.crusts.map((s) => [s.name, N(s.qty)]) }] : []),
          ...(r.extras.added.length ? [{ title: "Toppings people add", head: ["Topping", "Pizzas"], fmt: ["txt", "num"] as Fmt[], rows: r.extras.added.map((s) => [s.name, N(s.qty)]) }] : []),
          ...(r.extras.removed.length ? [{ title: "Toppings people take off", head: ["Topping", "Pizzas"], fmt: ["txt", "num"] as Fmt[], rows: r.extras.removed.map((s) => [s.name, N(s.qty)]) }] : []),
          ...(r.extras.custom.length ? [{ title: "Favourite picks in build-your-own", head: ["Topping", "Pizzas"], fmt: ["txt", "num"] as Fmt[], rows: r.extras.custom.map((s) => [s.name, N(s.qty)]) }] : []),
          ...(r.pairs.length ? [{ title: "Often bought together", head: ["Item", "With", "Orders"], fmt: ["txt", "txt", "num"] as Fmt[], rows: r.pairs.map((x) => [x.a, x.b, N(x.orders)]) }] : []),
          ...(r.catPairs.length ? [{ title: "Menu sections bought together", head: ["Section", "With", "Orders", "Share of orders"], fmt: ["txt", "txt", "num", "pct"] as Fmt[], rows: r.catPairs.map((x) => [x.a, x.b, N(x.orders), P(share(x.orders, k.orders))]) }] : []),
        ],
      });
    }

    if (id === "customers") {
      const c = r.customers;
      const beh = c.behaviour;
      const bRow = (label: string, f: (b: (typeof beh)[number]) => Cell) => [label, ...beh.map(f)];
      out.push({
        id,
        title: "Customers",
        intro: "Who comes back, how often, what they choose and how they order.",
        tiles: [
          { label: "Customers who ordered", value: num(c.active), sub: `${num(c.newCount)} new · ${num(c.returningCount)} returning` },
          { label: "Ordered 2+ times", value: pct(share(c.repeatInRange, c.active)), sub: "in this period" },
          { label: "Come back after", value: c.gapMedian != null ? days(Math.max(1, Math.round(c.gapMedian))) : "-", sub: "typical gap" },
          { label: "Orders without a phone", value: pct(share(k.anon, k.orders)), sub: "walk-ins we can't follow up" },
        ],
        charts: [
          { title: "How many times each customer ordered", fmt: "num", rows: c.freq.map((f) => ({ label: f.label, value: f.customers })) },
          { title: "Time between a customer's orders", fmt: "num", rows: c.gaps.map((g) => ({ label: g.label, value: g.count })) },
        ],
        tables: [
          { title: "Customer groups (whole customer base)", note: "Based on how recently and how often each customer has ordered.", head: ["Group", "Who", "Customers", "Spent (all time)", "What to do"], fmt: ["txt", "txt", "num", "rs", "txt"], rows: c.segments.map((s) => [s.label, s.rule, N(s.count), R(s.spent), s.action]) },
          {
            title: "New vs returning customers",
            head: ["", "First orders", "Repeat orders"],
            fmt: ["txt", "txt", "txt"],
            rows: [
              bRow("Orders", (b) => N(b.orders)),
              bRow("Average bill", (b) => R(b.avg)),
              bRow("Delivery", (b) => P(share(b.delivery, b.orders))),
              bRow("Takeaway", (b) => P(share(b.takeaway, b.orders))),
              bRow("Dine-in", (b) => P(share(b.dineIn, b.orders))),
              bRow("Website / QR", (b) => P(share(b.online, b.orders))),
              bRow("Counter", (b) => P(share(b.counter, b.orders))),
              bRow("Uber / PickMe", (b) => P(share(b.apps, b.orders))),
              bRow("Used a discount", (b) => P(share(b.discounted, b.orders))),
            ].map((row) => row.map((x) => (typeof x === "object" && x ? fmtCell(x) : x))) as Cell[][],
          },
          { title: "What new customers try first", head: ["Item", "Sold"], fmt: ["txt", "num"], rows: c.firstItems.map((x) => [x.name, N(x.qty)]) },
          { title: "What returning customers order again", head: ["Item", "Sold"], fmt: ["txt", "num"], rows: c.repeatItems.map((x) => [x.name, N(x.qty)]) },
          {
            title: "Top customers in this period",
            note: "Phone numbers are partly hidden so this report is safe to share.",
            head: ["Customer", "Phone", "Orders", "Spent", "Avg bill", "Orders every", "Favourite", "Usually", "Last order"],
            fmt: ["txt", "txt", "num", "rs", "rs", "txt", "txt", "txt", "txt"],
            rows: c.top.map((t) => [t.name, t.phone, N(t.orders), R(t.spent), R(t.avg), t.everyDays != null ? days(Math.max(1, Math.round(t.everyDays))) : "first time", t.favourite ?? "", [t.channel, t.type].filter(Boolean).join(", "), shortDate(t.lastOrder)]),
          },
          {
            title: "Coming back month after month",
            note: "Customers grouped by the month of their first order; each column shows how many ordered again that many months later.",
            head: ["First order", "Customers", "Month 1", "Month 2", "Month 3", "Month 4", "Month 5"],
            fmt: ["txt", "num", "txt", "txt", "txt", "txt", "txt"],
            rows: c.cohorts.map((h) => [monthLabel(h.cohort), N(h.size), ...h.months.slice(1).map((v) => (v == null ? "" : `${v} (${pct(share(v, h.size))})`))]),
          },
          {
            title: "Rewards & loyalty",
            head: ["", "Count", "Points"],
            fmt: ["txt", "num", "num"],
            rows: [
              ...r.rewards.map((x) => [({ EARN: "Points earned", REDEEM: "Points spent", WELCOME: "Welcome points", BIRTHDAY: "Birthday points", ADJUST: "Adjusted by staff", EXPIRE: "Points expired", REVERSAL: "Reversed (cancelled orders)" } as Record<string, string>)[x.reason] ?? x.reason, N(x.txns), N(x.points)] as Cell[]),
              ["Stamps given", N(r.stamps.given), null],
              ["Free-item vouchers earned", N(r.stamps.vouchersIssued), null],
              ["Free-item vouchers used", N(r.stamps.vouchersUsed), null],
              ["Stamp comeback discounts", "", fmtValue(k.comeback, "rs")],
            ],
          },
          {
            title: "Reviews",
            note: r.reviews.count ? `${num(r.reviews.count)} reviews, average ${r.reviews.avg?.toFixed(1)} out of 5.` : "No reviews in this period.",
            head: ["Stars", "Reviews"],
            fmt: ["txt", "num"],
            rows: [5, 4, 3, 2, 1].map((s) => [`${s} star${s > 1 ? "s" : ""}`, N(r.reviews.dist[s - 1])]),
          },
          ...(r.reviews.tags.length ? [{ title: "What reviewers said (quick tags)", head: ["Tag", "Times", ""], fmt: ["txt", "num", "txt"] as Fmt[], rows: r.reviews.tags.map((t) => [t.tag, N(t.count), t.good ? "good" : "needs work"]) }] : []),
          ...(r.reviews.comments.length ? [{ title: "Comments (lowest ratings first)", head: ["Stars", "Comment", "From", "Date"], fmt: ["num", "txt", "txt", "txt"] as Fmt[], rows: r.reviews.comments.map((x) => [N(x.rating), x.comment, x.name ?? "", shortDate(x.date)]) }] : []),
        ],
      });
    }

    if (id === "stock") {
      const inv = r.inventory;
      const value = inv.reduce((s, i) => s + i.valueNow, 0);
      const used = inv.reduce((s, i) => s + i.usedValue, 0);
      const low = inv.filter((i) => i.lowStock > 0 && i.stockNow <= i.lowStock);
      const bought = r.purchases.reduce((s, x) => s + x.total, 0);
      const bySup = new Map<string, { n: number; total: number; unpaid: number }>();
      for (const x of r.purchases) {
        const s = bySup.get(x.supplier) ?? { n: 0, total: 0, unpaid: 0 };
        s.n++;
        s.total += x.total;
        if (!x.paid) s.unpaid += x.total;
        bySup.set(x.supplier, s);
      }
      const SPEED: Record<string, string> = { fast: "Fast (≤ 7 days left)", steady: "Steady", slow: "Slow (45+ days left)", idle: "Not used" };
      out.push({
        id,
        title: "Stock",
        intro: "What we have, what we used, bought and threw away, and how long it will last.",
        tiles: [
          { label: "Stock value now", value: rs(value) },
          { label: "Used in this period", value: rs(used), sub: "at cost" },
          { label: "Bought", value: rs(bought), sub: `${num(r.purchases.length)} bills` },
          { label: "Thrown away", value: rs(waste), sub: `${pct(share(waste, used), 1)} of what was used` },
        ],
        bullets: low.length ? [`Low right now: ${low.map((i) => i.name).join(", ")}.`] : ["Nothing is below its low-stock level right now."],
        charts: [{ title: "Most used (value at cost)", fmt: "rs", rows: [...inv].sort((a, b) => b.usedValue - a.usedValue).slice(0, 10).map((i) => ({ label: i.name, value: i.usedValue })) }],
        tables: [
          {
            title: "Every stock item",
            note: "Sold = used by orders. Staff meals = eaten by the team. Days left = stock now ÷ average daily use (both) in this period.",
            head: ["Item", "Unit", "Start", "Bought", "Sold", "Staff meals", "Wasted", "End", "Now", "Value now", "Days left", "Speed"],
            fmt: ["txt", "txt", "num", "num", "num", "num", "num", "num", "num", "rs", "num", "txt"],
            rows: inv.map((i) => [i.name, i.unit, N(i.opening), N(i.bought), N(i.used), N(i.staffMeals), N(i.wasted), N(i.closing), N(i.stockNow), R(i.valueNow), i.coverDays != null ? N(i.coverDays) : "-", SPEED[i.speed]]),
          },
          { title: "Bought from each supplier", head: ["Supplier", "Bills", "Total", "Not paid yet"], fmt: ["txt", "num", "rs", "rs"], rows: [...bySup.entries()].sort((a, b) => b[1].total - a[1].total).map(([s, x]) => [s, N(x.n), R(x.total), R(x.unpaid)]) },
          ...(r.purchases.length ? [{ title: "Supplier bills", head: ["Date", "Supplier", "Invoice", "Total", "Paid"], fmt: ["txt", "txt", "txt", "rs", "txt"] as Fmt[], rows: r.purchases.map((x) => [shortDate(x.date), x.supplier, x.invoice ?? "", R(x.total), x.paid ? "Yes" : "Not yet"]) }] : []),
          ...(r.wasteList.length ? [{ title: "Wastage log", head: ["When", "Item", "Amount", "Value", "Why", "By"], fmt: ["txt", "txt", "txt", "rs", "txt", "txt"] as Fmt[], rows: r.wasteList.map((w) => [dateTime(w.date), w.name, `${num(w.qty)} ${w.unit}`, R(w.value), w.note ?? "", w.staff ?? ""]) }] : []),
        ],
      });
    }

    if (id === "team") {
      const people = r.staff.filter((s) => s.orders || s.shifts || s.deliveries || s.wasteEntries || s.meals || s.active);
      const t = r.timing;
      out.push({
        id,
        title: "Team",
        intro: "Who took orders, ran shifts and delivered, and how fast the kitchen was.",
        tiles: [
          { label: "Kitchen time", value: mins(t.prepAvg), sub: `average · ${t.ontimeShare != null ? pct(t.ontimeShare) : "-"} within ${t.target} min` },
          { label: "Online orders accepted in", value: mins(t.acceptAvg), sub: "average" },
          { label: "Rider time", value: mins(t.rideAvg), sub: "pick-up to door" },
          { label: "Cash drawer", value: rs(r.shifts.reduce((s, x) => s + (x.diff ?? 0), 0)), sub: "over (+) / short (−)" },
        ],
        charts: [{ title: "Average kitchen minutes by hour", fmt: "dec", kind: "columns", rows: t.hours.filter((h) => h.n > 0).map((h) => ({ label: hourLabel(h.h), value: h.prep ?? 0 })) }],
        tables: [
          {
            title: "Staff",
            head: ["Name", "Role", "Orders taken", "Sales", "Avg bill", "Manual discounts", "Shifts", "Hours", "Cash +/−", "Deliveries", "Ride time", "Staff meals"],
            fmt: ["txt", "txt", "num", "rs", "rs", "txt", "num", "dec", "rs", "num", "min", "txt"],
            rows: people.map((s) => [s.name + (s.active ? "" : " (left)"), ROLE_LABEL[s.role] ?? (s.role === "ONLINE" ? "-" : s.role), N(s.orders), R(s.sales), R(s.avg), s.manualDiscounts ? `${s.manualDiscounts} · ${rs(s.manualDiscountValue)}` : "-", N(s.shifts), D(s.hours), R(s.cashDiff), N(s.deliveries), M(s.deliveryMins), s.meals ? `${s.meals} · ${rs(s.mealCost)}` : "-"]),
          },
          ...(r.staffFood.list.length
            ? [{ title: "Staff meals", note: `${num(r.staffFood.meals)} meals · ${rs(r.staffFood.cost)} at cost (food ${rs(r.staffFood.food)}, packaging ${rs(r.staffFood.packaging)}) · ${rs(r.staffFood.value)} at menu prices.`, head: ["When", "No.", "Who ate", "What", "Cost", "Menu value", "Recorded by"], fmt: ["txt", "txt", "txt", "txt", "rs", "rs", "txt"] as Fmt[], rows: r.staffFood.list.map((x) => [dateTime(x.date), `#${x.number}`, x.who, x.items, R(x.cost), R(x.value), x.by ?? ""]) }]
            : []),
          {
            title: "Shifts",
            head: ["Opened", "By", "Hours", "Orders", "Sales", "Cash expected", "Cash counted", "Over / short"],
            fmt: ["txt", "txt", "dec", "num", "rs", "rs", "rs", "rs"],
            rows: r.shifts.map((s) => [dateTime(s.opened), s.staff, D(s.hours), N(s.orders), R(s.sales), R(s.expected), R(s.counted), s.diff == null ? (s.closed ? "-" : "Still open") : R(s.diff)]),
          },
          { title: "Kitchen speed by hour", head: ["Hour", "Orders timed", "Average minutes", `Within ${t.target} min`], fmt: ["txt", "num", "dec", "pct"], rows: t.hours.filter((h) => h.n > 0).map((h) => [hourLabel(h.h), N(h.n), D(h.prep), P(share(h.ontime, h.n))]) },
        ],
      });
    }

    if (id === "giving") {
      const roy = r.balances.find((b) => b.key === "ROYALTY");
      const cha = r.balances.find((b) => b.key === "CHARITY");
      out.push({
        id,
        title: "Royalty & charity",
        intro: `Set aside from every pizza and item sold${r.charityCause ? `. Charity goes to: ${r.charityCause}` : ""}.`,
        tiles: [
          { label: "Royalty this period", value: rs(k.royalty), sub: `${rs(r.payoutsInRange.ROYALTY ?? 0)} paid` },
          { label: "Royalty still owed", value: rs(roy?.balance ?? 0), sub: "all time" },
          { label: "Charity this period", value: rs(k.charity), sub: `${rs(r.payoutsInRange.CHARITY ?? 0)} donated` },
          { label: "Charity still to give", value: rs(cha?.balance ?? 0), sub: "all time" },
        ],
        charts: [{ title: "Charity by what was sold", fmt: "rs", rows: r.giving.filter((g) => g.charity > 0).sort((a, b) => b.charity - a.charity).map((g) => ({ label: g.group, value: g.charity })) }],
        tables: [
          { title: "By what was sold", head: ["", "Sold", "Royalty", "Charity", "Sales"], fmt: ["txt", "num", "rs", "rs", "rs"], rows: r.giving.map((g) => [g.group, N(g.qty), R(g.royalty), R(g.charity), R(g.sales)]), total: ["Total", N(r.giving.reduce((a, g) => a + g.qty, 0)), R(k.royalty), R(k.charity), R(r.giving.reduce((a, g) => a + g.sales, 0))] },
          { title: "Month by month", head: ["Month", "Royalty collected", "Royalty paid", "Charity collected", "Charity donated"], fmt: ["txt", "rs", "rs", "rs", "rs"], rows: r.months.map((m) => [monthLabel(m.month), R(m.royalty), R(m.payouts.ROYALTY ?? 0), R(m.charity), R(m.payouts.CHARITY ?? 0)]) },
          ...(r.payoutList.some((x) => x.sector === "ROYALTY" || x.sector === "CHARITY")
            ? [{ title: "Payments made", head: ["Date", "", "Amount", "Note"], fmt: ["txt", "txt", "rs", "txt"] as Fmt[], rows: r.payoutList.filter((x) => x.sector === "ROYALTY" || x.sector === "CHARITY").map((x) => [shortDate(x.date), x.sector === "ROYALTY" ? "Royalty" : "Charity", R(x.amount), x.note ?? ""]) }]
            : []),
        ],
      });
    }
  }
  return out;
}

export function reportTitle(r: Report) {
  return `${r.businessName} report · ${r.range.label}`;
}
export function reportSubtitle(r: Report) {
  return `${filterSummary(r.filters)}${r.compareRange ? ` · compared with ${r.compareRange.label}` : ""}`;
}
export function fileName(r: Report, ext: string) {
  return `HungryBar-report-${r.range.from}${r.range.to !== r.range.from ? `-to-${r.range.to}` : ""}.${ext}`;
}
export { PAY_STATUS_LABEL };
