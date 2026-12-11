// Shared by the server report builder (src/lib/reports.ts) and the browser (screens, PDF, Excel).
// Nothing in here touches the database.

export type Channel = "WEB" | "QR" | "POS" | "UBER" | "PICKME";
export type OType = "DELIVERY" | "TAKEAWAY" | "DINE_IN";
export type Compare = "prev" | "year" | "none";

export const CHANNEL_LABEL: Record<Channel, string> = { WEB: "Website / app", QR: "Table QR", POS: "Counter (POS)", UBER: "Uber Eats", PICKME: "PickMe Food" };
export const TYPE_LABEL: Record<OType, string> = { DELIVERY: "Delivery", TAKEAWAY: "Takeaway", DINE_IN: "Dine-in" };
export const PAY_LABEL: Record<string, string> = { CASH: "Cash", CARD: "Card", PAYHERE: "Paid online", UBER: "Uber (paid by app)", PICKME: "PickMe (paid by app)" };
export const PAY_STATUS_LABEL: Record<string, string> = { PAID: "Paid", UNPAID: "Not paid yet", REFUNDED: "Refunded", FAILED: "Failed" };
export const ROLE_LABEL: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager", CASHIER: "Cashier", KITCHEN: "Kitchen", RIDER: "Rider" };
export const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 days" },
  { key: "mtd", label: "This month" },
  { key: "lm", label: "Last month" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
  { key: "ytd", label: "This year" },
] as const;

export interface ReportFilters {
  preset: string; // a PRESETS key, "m:YYYY-MM" for a month, or "custom"
  from: string; // YYYY-MM-DD (Colombo)
  to: string;
  channel: Channel | null;
  type: OType | null;
  compare: Compare;
}

export interface Kpis {
  orders: number;
  gross: number; // menu prices before discounts
  discount: number;
  net: number; // food & drink sales after discounts
  delivery: number; // delivery fees charged
  total: number; // what customers paid, delivery included
  refunds: number;
  food: number;
  pack: number;
  royalty: number;
  charity: number;
  platform: number;
  profit: number;
  comeback: number; // stamp-card comeback discounts (part of discount)
  items: number;
  customers: number; // different customers we know (phone or account)
  newCustomers: number;
  anon: number; // orders with no phone number
  cancelled: number;
  cancelledValue: number;
}

export interface Named {
  key: string;
  label: string;
  orders: number;
  value: number; // sales after discounts
  extra?: number;
}

export interface ProductRow {
  id: string;
  name: string;
  category: string;
  kind: string;
  qty: number;
  sales: number;
  orders: number;
  food: number;
  other: number; // packaging + royalty + charity
  margin: number; // what's left from the line after those, as a share of sales
  prevQty: number;
  prevSales: number;
  abc: "A" | "B" | "C" | "-";
  lastSold: string | null; // ISO
  daysOnMenu: number | null;
}

export interface IngredientRow {
  id: string;
  name: string;
  unit: string;
  category: string;
  packaging: boolean;
  supplier: string | null;
  stockNow: number;
  lowStock: number;
  cost: number; // per unit
  opening: number;
  closing: number;
  used: number;
  bought: number;
  wasted: number;
  adjusted: number;
  usedValue: number;
  wasteValue: number;
  staffMeals: number; // eaten by the team (staff meals), in the item's unit
  staffMealValue: number;
  valueNow: number;
  perDay: number;
  coverDays: number | null;
  speed: "fast" | "steady" | "slow" | "idle";
}

export interface StaffRow {
  id: string;
  name: string;
  role: string;
  active: boolean;
  orders: number;
  sales: number;
  avg: number;
  manualDiscounts: number;
  manualDiscountValue: number;
  shifts: number;
  hours: number;
  cashDiff: number; // counted − expected, over closed shifts
  deliveries: number;
  deliveryMins: number | null;
  wasteEntries: number;
  wasteValue: number;
  meals: number; // staff meals this person ate
  mealCost: number;
}

export interface ShiftRow {
  id: string;
  staff: string;
  opened: string;
  closed: string | null;
  hours: number;
  orders: number;
  sales: number;
  openingCash: number;
  cashIn: number;
  cashOut: number;
  expected: number | null;
  counted: number | null;
  diff: number | null;
}

export interface MonthRow {
  month: string; // YYYY-MM
  orders: number;
  gross: number;
  discount: number;
  net: number;
  delivery: number;
  total: number;
  refunds: number;
  food: number;
  pack: number;
  royalty: number;
  charity: number;
  platform: number;
  profit: number;
  purchases: number;
  unpaidBills: number;
  waste: number;
  staffFood: number;
  staffMeals: number;
  cashOut: number;
  cashIn: number;
  payouts: Record<string, number>;
  /** running costs from Admin → Expenses (rent, bills, salaries…) */
  running: number;
  runningCats: Record<string, number>;
}

export interface Segment {
  key: string;
  label: string;
  rule: string;
  action: string;
  count: number;
  spent: number;
  avgOrders: number;
}

export interface TopCustomer {
  name: string;
  phone: string; // masked
  orders: number;
  spent: number;
  avg: number;
  lifetimeOrders: number;
  firstOrder: string;
  lastOrder: string;
  everyDays: number | null; // average days between their orders
  favourite: string | null;
  channel: string | null;
  type: string | null;
  points: number | null;
}

export interface Report {
  generatedAt: string;
  filters: ReportFilters;
  range: { from: string; to: string; days: number; label: string };
  compareRange: { from: string; to: string; label: string } | null;
  businessName: string;
  kpis: Kpis;
  prev: Kpis | null;
  trend: { k: string; orders: number; net: number; profit: number; customers: number }[];
  trendUnit: "day" | "month";
  heat: { d: number; h: number; n: number; v: number }[];
  channels: Named[];
  types: Named[];
  payments: { method: string; status: string; orders: number; total: number }[];
  zones: { zone: string; courier: string | null; orders: number; fees: number; courierCost: number; costed: number; km: number | null }[];
  promos: { code: string; orders: number; discount: number; sales: number }[];
  cancels: { reason: string; orders: number; value: number }[];
  basket: { size: number; orders: number; avg: number }[];
  products: ProductRow[];
  categories: { name: string; qty: number; sales: number; prevSales: number }[];
  sizes: { name: string; qty: number; sales: number }[];
  crusts: { name: string; qty: number }[];
  extras: { added: { name: string; qty: number }[]; removed: { name: string; qty: number }[]; custom: { name: string; qty: number }[]; preset: number; changed: number; customPizzas: number; withNote: number };
  pairs: { a: string; b: string; orders: number }[];
  catPairs: { a: string; b: string; orders: number }[];
  months: MonthRow[];
  giving: { group: string; qty: number; royalty: number; charity: number; sales: number }[];
  payoutsInRange: Record<string, number>;
  balances: { key: string; label: string; collected: number; paidOut: number; balance: number }[];
  payoutList: { date: string; sector: string; amount: number; note: string | null }[];
  charityCause: string;
  inventory: IngredientRow[];
  purchases: { date: string; supplier: string; invoice: string | null; total: number; paid: boolean }[];
  unpaidBillsAll: number;
  wasteList: { date: string; name: string; qty: number; unit: string; value: number; note: string | null; staff: string | null }[];
  /** food eaten by the team: an expense, like wastage (not part of sales) */
  staffFood: { meals: number; cost: number; food: number; packaging: number; value: number; list: { date: string; number: number; who: string; items: string; cost: number; value: number; by: string | null }[] };
  /** running costs (Admin → Expenses): rent, bills, salaries, marketing… shop-wide, not filtered by channel or order type */
  running: { total: number; cats: { key: string; label: string; icon: string; amount: number; count: number }[]; list: { date: string; category: string; what: string; note: string | null; paidFrom: string; amount: number }[] };
  /** Uber / PickMe orders: sales on the app, what the app kept, and how many real payouts were typed in */
  apps: { channel: string; orders: number; sales: number; kept: number; got: number; typed: number; cost: number; profit: number }[];
  staff: StaffRow[];
  shifts: ShiftRow[];
  cashMoves: { type: string; reason: string; count: number; amount: number }[];
  timing: { hours: { h: number; n: number; prep: number | null; ontime: number }[]; prepAvg: number | null; prepMedian: number | null; ontimeShare: number | null; acceptAvg: number | null; rideAvg: number | null; deliveryTotalAvg: number | null; target: number };
  customers: {
    base: number;
    signups: number;
    marketing: number;
    active: number;
    newCount: number;
    returningCount: number;
    newSpend: number;
    returningSpend: number;
    repeatInRange: number; // customers with 2+ orders inside the range
    freq: { label: string; customers: number }[];
    gaps: { label: string; count: number }[];
    gapAvg: number | null;
    gapMedian: number | null;
    cohorts: { cohort: string; size: number; months: (number | null)[] }[];
    segments: Segment[];
    top: TopCustomer[];
    firstItems: { name: string; qty: number }[];
    repeatItems: { name: string; qty: number }[];
    behaviour: { group: "new" | "returning"; orders: number; avg: number; delivery: number; takeaway: number; dineIn: number; online: number; counter: number; apps: number; discounted: number }[];
  };
  rewards: { reason: string; txns: number; points: number }[];
  stamps: { given: number; vouchersIssued: number; vouchersUsed: number };
  reviews: { count: number; avg: number | null; dist: number[]; tags: { tag: string; count: number; good: boolean }[]; comments: { rating: number; comment: string; name: string | null; date: string }[] };
}

// ───────────────── formatting (used by screens, PDF and Excel) ─────────────────

export const rs = (n: number) => (Math.round(n) < 0 ? "−Rs. " : "Rs. ") + Math.abs(Math.round(n)).toLocaleString("en-US");
export const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
export const num = (n: number) => Math.round(n).toLocaleString("en-US");
export const pct = (n: number, digits = 0) => (Number.isFinite(n) ? `${(n * 100).toFixed(digits)}%` : "-");
export const share = (a: number, b: number) => (b ? a / b : 0);

/** "▲ 12%" style change vs the comparison period; null when there's nothing to compare */
export function change(now: number, before: number | null | undefined) {
  if (before == null) return null;
  if (!before) return now ? { up: true, text: "new" } : null;
  const d = (now - before) / Math.abs(before);
  return { up: d >= 0, text: `${d >= 0 ? "▲" : "▼"} ${Math.abs(d * 100) >= 10 ? Math.round(Math.abs(d * 100)) : Math.abs(d * 100).toFixed(1)}%` };
}

/** Change in a percentage, in points: 36.6% → 38.0% is "▲ 1.4 pts" */
export function changePts(now: number, before: number | null | undefined) {
  if (before == null || !Number.isFinite(before) || !Number.isFinite(now)) return null;
  const d = (now - before) * 100;
  return { up: d >= 0, text: `${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)} pts` };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dayLabel(key: string, withYear = false) {
  const [y, m, d] = key.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}
export function monthLabel(key: string, long = false) {
  const [y, m] = key.split("-").map(Number);
  return long ? `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}` : `${MONTHS[m - 1]} ${y}`;
}
export function rangeLabel(from: string, to: string) {
  if (from === to) return dayLabel(from, true);
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  if (fy === ty && fm === tm) return `${Number(from.slice(8))} – ${dayLabel(to, true)}`;
  if (fy === ty) return `${dayLabel(from)} – ${dayLabel(to, true)}`;
  return `${dayLabel(from, true)} – ${dayLabel(to, true)}`;
}
export function hourLabel(h: number) {
  const ap = h >= 12 ? "pm" : "am";
  return `${h % 12 === 0 ? 12 : h % 12}${ap}`;
}
/** Colombo wall-clock parts of an instant (UTC+5:30, no daylight saving) */
function colombo(iso: string) {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
}
// built by hand so every browser and the PDF print the same "Sep" (some locales print "Sept")
export function dateTime(iso: string) {
  const c = colombo(iso);
  return `${c.d} ${MONTHS[c.m]}, ${c.h % 12 === 0 ? 12 : c.h % 12}:${String(c.mi).padStart(2, "0")} ${c.h >= 12 ? "pm" : "am"}`;
}
export function shortDate(iso: string) {
  const c = colombo(iso);
  return `${c.d} ${MONTHS[c.m]} ${c.y}`;
}
export function mins(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "-";
  return n >= 90 ? `${(n / 60).toFixed(1)} h` : `${Math.round(n)} min`;
}

export function filterSummary(f: ReportFilters) {
  const parts = [f.channel ? CHANNEL_LABEL[f.channel] : "All channels", f.type ? TYPE_LABEL[f.type] : "All order types"];
  return parts.join(" · ");
}

// ───────────────── plain-language highlights ─────────────────

export function highlights(r: Report): string[] {
  const out: string[] = [];
  const k = r.kpis;
  if (!k.orders) return ["No orders in this period with these filters."];
  const ch = change(k.net, r.prev?.net);
  out.push(`Sales after discounts were ${rs(k.net)} from ${num(k.orders)} orders${ch && r.compareRange ? ` (${ch.text} vs ${r.compareRange.label})` : ""}. The average bill was ${rs(k.total / k.orders)}.`);
  out.push(`After food, packaging, royalty, charity and app fees, ${rs(k.profit)} was left as profit (${pct(share(k.profit, k.net))} of sales).`);
  if (r.trend.length > 1) {
    const best = [...r.trend].sort((a, b) => b.net - a.net)[0];
    if (best.net > 0) out.push(`Best ${r.trendUnit === "day" ? "day" : "month"}: ${r.trendUnit === "day" ? dayLabel(best.k, true) : monthLabel(best.k, true)} with ${rs(best.net)} from ${num(best.orders)} orders.`);
  }
  const byHour = new Map<number, number>();
  for (const c of r.heat) byHour.set(c.h, (byHour.get(c.h) ?? 0) + c.n);
  const peak = [...byHour.entries()].sort((a, b) => b[1] - a[1])[0];
  const byDow = new Map<number, number>();
  for (const c of r.heat) byDow.set(c.d, (byDow.get(c.d) ?? 0) + c.n);
  const peakDay = [...byDow.entries()].sort((a, b) => b[1] - a[1])[0];
  if (peak && peakDay) out.push(`Busiest time is ${hourLabel(peak[0])}–${hourLabel((peak[0] + 1) % 24)}; busiest day of the week is ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][peakDay[0]]}.`);
  const top = [...r.products].sort((a, b) => b.qty - a.qty)[0];
  if (top) out.push(`Top seller: ${top.name} (${num(top.qty)} sold, ${rs(top.sales)}).`);
  const risers = r.products.filter((p) => p.prevQty >= 3 && p.qty > p.prevQty).sort((a, b) => b.qty / b.prevQty - a.qty / a.prevQty);
  if (risers[0] && r.compareRange) out.push(`Growing fastest: ${risers[0].name} (${num(risers[0].prevQty)} → ${num(risers[0].qty)}).`);
  const c = r.customers;
  if (c.active) out.push(`${num(c.active)} known customers ordered: ${num(c.newCount)} new and ${num(c.returningCount)} returning. Returning customers brought ${pct(share(c.returningSpend, c.newSpend + c.returningSpend))} of their sales.`);
  if (c.gapMedian != null) out.push(`Customers who come back usually return after about ${days(Math.max(1, Math.round(c.gapMedian)))}.`);
  const risk = c.segments.find((s) => s.key === "at_risk");
  if (risk && risk.count) out.push(`${num(risk.count)} regular customers haven't ordered for 2–4 months. A comeback offer could win them back.`);
  const low = r.inventory.filter((i) => i.lowStock > 0 && i.stockNow <= i.lowStock).length;
  if (low) out.push(`${low} stock item${low > 1 ? "s are" : " is"} at or below the low-stock level right now.`);
  const waste = r.inventory.reduce((s, i) => s + i.wasteValue, 0);
  if (waste > 0) out.push(`Wastage cost ${rs(waste)} (${pct(share(waste, k.food), 1)} of food cost).`);
  if (r.staffFood.meals > 0) out.push(`${num(r.staffFood.meals)} staff meal${r.staffFood.meals > 1 ? "s" : ""} cost ${rs(r.staffFood.cost)} at cost price (${rs(r.staffFood.value)} at menu prices).`);
  if (r.running.total > 0) out.push(`Running costs (rent, bills, salaries…) were ${rs(r.running.total)}: ${pct(share(r.running.total, k.net))} of sales.`);
  const untyped = r.apps.reduce((a, x) => a + x.orders - x.typed, 0);
  if (untyped > 0) out.push(`${num(untyped)} Uber / PickMe order${untyped > 1 ? "s have" : " has"} no payout typed in yet, so the usual commission % is used for ${untyped > 1 ? "them" : "it"}.`);
  const diff = r.shifts.reduce((s, x) => s + (x.diff ?? 0), 0);
  if (r.shifts.some((s) => s.diff != null && Math.abs(s.diff) >= 1)) out.push(`Cash drawer ${diff < 0 ? "short" : "over"} by ${rs(Math.abs(diff))} in total across closed shifts.`);
  if (k.cancelled) out.push(`${num(k.cancelled)} order${k.cancelled > 1 ? "s were" : " was"} cancelled (${rs(k.cancelledValue)}).`);
  return out;
}

/** "0771234567" → "077 ••• 4567"; keeps reports safe to share */
export function maskPhone(p: string | null | undefined) {
  if (!p) return "";
  const d = p.replace(/\D/g, "");
  const local = d.startsWith("94") ? "0" + d.slice(2) : d;
  return local.length >= 7 ? `${local.slice(0, 3)} ••• ${local.slice(-4)}` : local;
}
