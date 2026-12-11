// Owner reports: every number on /admin/reports (and in its PDF / Excel downloads) comes from here.
// Heavy lifting is done in Postgres; this file only shapes the results.
//
// What counts as a sale: orders that were accepted (not PENDING) and not CANCELLED, by the time
// they were placed (Colombo time). Channel / order-type filters apply to order-based numbers only;
// stock, purchases, shifts and the customer-base segments always cover the whole business.
import { Prisma } from "@prisma/client";
import { catOf, EXPENSE_CATS, paidLabel } from "./expenseCats";
import { db } from "./db";
import type { Channel, Compare, IngredientRow, Kpis, MonthRow, OType, ProductRow, Report, ReportFilters, Segment, ShiftRow, StaffRow, TopCustomer } from "./reportTypes";
import { CHANNEL_LABEL, maskPhone, monthLabel, PAY_LABEL, rangeLabel, TYPE_LABEL } from "./reportTypes";
import { REVIEW_TAGS } from "./reviewTags";
import { sectorBalances } from "./sectors";
import { getSetting } from "./settings";
import { addDays, colomboDateKey, startOfColomboDay } from "./time";

type Range = { from: string; to: string; start: Date; end: Date };

const CHANNELS: Channel[] = ["WEB", "QR", "POS", "UBER", "PICKME"];
const TYPES: OType[] = ["DELIVERY", "TAKEAWAY", "DINE_IN"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 1100;

const n = (v: unknown) => (v == null ? 0 : Number(v));
const nn = (v: unknown) => (v == null ? null : Number(v));
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v == null ? null : new Date(String(v)).toISOString());

function daysBetween(from: string, to: string) {
  return Math.round((startOfColomboDay(to).getTime() - startOfColomboDay(from).getTime()) / 86400000) + 1;
}
function monthStart(key: string) {
  return key.slice(0, 7) + "-01";
}
function monthEnd(key: string) {
  const [y, m] = key.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return addDays(next, -1);
}
function shiftYear(key: string, by: number) {
  const [y, m, d] = key.split("-").map(Number);
  const yy = y + by;
  const last = Number(monthEnd(`${yy}-${String(m).padStart(2, "0")}-01`).slice(8));
  return `${yy}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
function mkRange(from: string, to: string): Range {
  return { from, to, start: startOfColomboDay(from), end: startOfColomboDay(addDays(to, 1)) };
}

/** Read the filters from the page URL (?p=…&from=…&to=…&ch=…&ty=…&cmp=…) */
export function parseFilters(sp: Record<string, string | string[] | undefined>): ReportFilters {
  const get = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : undefined;
  };
  const today = colomboDateKey();
  let preset = get("p") ?? "mtd";
  let from = monthStart(today);
  let to = today;
  const lmEnd = addDays(monthStart(today), -1);
  switch (preset) {
    case "today":
      from = to = today;
      break;
    case "yesterday":
      from = to = addDays(today, -1);
      break;
    case "7d":
      from = addDays(today, -6);
      break;
    case "30d":
      from = addDays(today, -29);
      break;
    case "90d":
      from = addDays(today, -89);
      break;
    case "lm":
      from = monthStart(lmEnd);
      to = lmEnd;
      break;
    case "ytd":
      from = today.slice(0, 4) + "-01-01";
      break;
    case "custom": {
      const f = get("from");
      const t = get("to");
      if (f && t && DAY.test(f) && DAY.test(t)) {
        [from, to] = f <= t ? [f, t] : [t, f];
        if (to > today) to = today;
        if (from > to) from = to;
        if (daysBetween(from, to) > MAX_DAYS) from = addDays(to, -(MAX_DAYS - 1));
      } else preset = "mtd";
      break;
    }
    default:
      if (/^m:\d{4}-\d{2}$/.test(preset)) {
        from = preset.slice(2) + "-01";
        to = monthEnd(from);
        if (from > today) {
          preset = "mtd";
          from = monthStart(today);
          to = today;
        } else if (to > today) to = today;
      } else preset = "mtd";
  }
  const ch = get("ch");
  const ty = get("ty");
  const cmp = get("cmp");
  return {
    preset,
    from,
    to,
    channel: CHANNELS.includes(ch as Channel) ? (ch as Channel) : null,
    type: TYPES.includes(ty as OType) ? (ty as OType) : null,
    compare: (["prev", "year", "none"] as Compare[]).includes(cmp as Compare) ? (cmp as Compare) : "prev",
  };
}

function compareRange(f: ReportFilters): Range | null {
  if (f.compare === "none") return null;
  if (f.compare === "year") return mkRange(shiftYear(f.from, -1), shiftYear(f.to, -1));
  if (f.from.slice(8) === "01" && f.from.slice(0, 7) === f.to.slice(0, 7)) {
    const pm = monthStart(addDays(f.from, -1));
    // a whole month: the whole month before
    if (f.to === monthEnd(f.from)) return mkRange(pm, monthEnd(pm));
    // part of a month (e.g. "this month" so far): the same days of the month before
    const end = Math.min(Number(f.to.slice(8)), Number(monthEnd(pm).slice(8)));
    return mkRange(pm, `${pm.slice(0, 8)}${String(end).padStart(2, "0")}`);
  }
  const days = daysBetween(f.from, f.to);
  return mkRange(addDays(f.from, -days), addDays(f.from, -1));
}

// ───────────────── SQL pieces ─────────────────

const OK = Prisma.sql`o.status NOT IN ('CANCELLED','PENDING')`;
const K = Prisma.sql`COALESCE(o."customerId", o."customerPhone")`;
const LOCAL = Prisma.sql`((o."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Colombo')`;
const localOf = (col: string) => Prisma.raw(`((${col} AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Colombo')`);

function where(r: Range, f: ReportFilters, status: "ok" | "cancelled" = "ok") {
  return Prisma.sql`${status === "ok" ? OK : Prisma.sql`o.status = 'CANCELLED'`} AND o."createdAt" >= ${r.start} AND o."createdAt" < ${r.end}${
    f.channel ? Prisma.sql` AND o.channel::text = ${f.channel}` : Prisma.empty
  }${f.type ? Prisma.sql` AND o.type::text = ${f.type}` : Prisma.empty}`;
}
const inRange = (col: string, r: Range) => Prisma.sql`${Prisma.raw(col)} >= ${r.start} AND ${Prisma.raw(col)} < ${r.end}`;

const DUPS = Prisma.sql`(SELECT name FROM "Product" GROUP BY name HAVING COUNT(*) > 1)`;
/** Item name for lists; adds the menu section when two items share a name (needs p = Product, c = Category) */
const NM = Prisma.sql`(COALESCE(p.name, oi.name) || CASE WHEN p.name IN ${DUPS} THEN ' (' || COALESCE(c.name, '') || ')' ELSE '' END)`;

type Row = Record<string, unknown>;
const q = (s: Prisma.Sql) => db.$queryRaw<Row[]>(s);

async function kpis(r: Range, f: ReportFilters): Promise<Kpis> {
  const W = where(r, f);
  const [row] = await q(Prisma.sql`
    WITH o AS (SELECT * FROM "Order" o WHERE ${W}),
         c AS (SELECT o.total FROM "Order" o WHERE ${where(r, f, "cancelled")}),
         ks AS (SELECT DISTINCT ${K} AS k FROM o WHERE ${K} IS NOT NULL),
         before AS (SELECT DISTINCT ${K} AS k FROM "Order" o WHERE ${OK} AND o."createdAt" < ${r.start} AND ${K} IS NOT NULL)
    SELECT COUNT(*)::int AS orders,
      COALESCE(SUM(o.subtotal),0)::float8 AS gross, COALESCE(SUM(o.discount),0)::float8 AS discount,
      COALESCE(SUM(o."deliveryFee"),0)::float8 AS delivery, COALESCE(SUM(o.total),0)::float8 AS total,
      COALESCE(SUM(o.total) FILTER (WHERE o."paymentStatus" = 'REFUNDED'),0)::float8 AS refunds,
      COALESCE(SUM(o."foodCost"),0)::float8 AS food, COALESCE(SUM(o."packagingCost"),0)::float8 AS pack,
      COALESCE(SUM(o.royalty),0)::float8 AS royalty, COALESCE(SUM(o.charity),0)::float8 AS charity,
      COALESCE(SUM(o."platformFee"),0)::float8 AS platform, COALESCE(SUM(o.profit),0)::float8 AS profit,
      COALESCE(SUM(o."comebackDiscount"),0)::float8 AS comeback,
      COUNT(*) FILTER (WHERE ${K} IS NULL)::int AS anon,
      (SELECT COALESCE(SUM(quantity),0)::int FROM "OrderItem" WHERE "orderId" IN (SELECT id FROM o)) AS items,
      (SELECT COUNT(*)::int FROM ks) AS customers,
      (SELECT COUNT(*)::int FROM ks LEFT JOIN before b USING (k) WHERE b.k IS NULL) AS "newCustomers",
      (SELECT COUNT(*)::int FROM c) AS cancelled,
      (SELECT COALESCE(SUM(total),0)::float8 FROM c) AS "cancelledValue"
    FROM o`);
  const k = Object.fromEntries(Object.entries(row).map(([a, b]) => [a, n(b)])) as unknown as Kpis;
  k.net = k.gross - k.discount;
  return k;
}

// ───────────────── the report ─────────────────

export async function buildReport(f: ReportFilters): Promise<Report> {
  const r = mkRange(f.from, f.to);
  const cr = compareRange(f);
  const W = where(r, f);
  const days = daysBetween(f.from, f.to);
  const unit: "day" | "month" = days <= 92 ? "day" : "month";
  const now = new Date();
  const asOf = new Date(Math.min(now.getTime(), r.end.getTime()));
  const asOfS = asOf.getTime() / 1000;
  const cohortStart = (() => {
    let m = monthStart(f.to);
    for (let i = 0; i < 5; i++) m = monthStart(addDays(m, -1));
    return m;
  })();

  const [
    k,
    prev,
    trendRows,
    heat,
    dims,
    zones,
    promos,
    cancels,
    basket,
    prodRows,
    prevProd,
    menu,
    sizeRows,
    giving,
    extraRows,
    extraTotals,
    pairRows,
    monthRows,
    otherMonth,
    payoutList,
    balances,
    inv,
    purchases,
    unpaidAll,
    wasteList,
    staffList,
    takers,
    riders,
    shifts,
    cashMoves,
    timingRows,
    wasteByStaff,
    custRange,
    segments,
    gaps,
    cohorts,
    top,
    firstRepeat,
    behaviour,
    base,
    rewards,
    reviewDist,
    reviewTags,
    reviewComments,
    charitySet,
    orderSet,
    shop,
    mealsInRange,
    expenseList,
    appRows,
  ] = await Promise.all([
    kpis(r, f),
    cr ? kpis(cr, f) : Promise.resolve(null),
    q(Prisma.sql`SELECT to_char(${LOCAL}, ${unit === "day" ? "YYYY-MM-DD" : "YYYY-MM"}) AS k, COUNT(*)::int AS orders, SUM(o.subtotal - o.discount)::float8 AS net, SUM(o.profit)::float8 AS profit, COUNT(DISTINCT ${K})::int AS customers
      FROM "Order" o WHERE ${W} GROUP BY 1 ORDER BY 1`),
    q(Prisma.sql`SELECT EXTRACT(DOW FROM ${LOCAL})::int AS d, EXTRACT(HOUR FROM ${LOCAL})::int AS h, COUNT(*)::int AS n, SUM(o.subtotal - o.discount)::float8 AS v
      FROM "Order" o WHERE ${W} GROUP BY 1, 2`),
    q(Prisma.sql`SELECT o.channel::text AS ch, o.type::text AS ty, o."paymentMethod"::text AS pm, o."paymentStatus"::text AS ps,
        COUNT(*)::int AS n, SUM(o.subtotal - o.discount)::float8 AS net, SUM(o.total)::float8 AS total, SUM(o."platformFee")::float8 AS platform
      FROM "Order" o WHERE ${W} GROUP BY GROUPING SETS ((o.channel), (o.type), (o."paymentMethod", o."paymentStatus"))`),
    q(Prisma.sql`SELECT COALESCE(z.name, CASE WHEN o.channel IN ('UBER','PICKME') THEN 'Uber / PickMe orders' ELSE 'No area chosen' END) AS zone,
        CASE WHEN o.channel IN ('UBER','PICKME') THEN 'APP' ELSE o.courier END AS courier,
        COUNT(*)::int AS n, SUM(o."deliveryFee")::float8 AS fees, COALESCE(SUM(o."courierCost"),0)::float8 AS cost, COUNT(o."courierCost")::int AS costed, AVG(o."distanceKm")::float8 AS km
      FROM "Order" o LEFT JOIN "DeliveryZone" z ON z.id = o."zoneId" WHERE ${W} AND o.type = 'DELIVERY' GROUP BY 1, 2 ORDER BY 3 DESC`),
    q(Prisma.sql`SELECT upper(o."promoCode") AS code, COUNT(*)::int AS n, SUM(GREATEST(0, o.discount - o."comebackDiscount"))::float8 AS disc, SUM(o.subtotal - o.discount)::float8 AS net
      FROM "Order" o WHERE ${W} AND o."promoCode" IS NOT NULL GROUP BY 1 ORDER BY 2 DESC`),
    q(Prisma.sql`SELECT COALESCE(NULLIF(trim(o."cancelReason"), ''), 'No reason given') AS reason, COUNT(*)::int AS n, SUM(o.total)::float8 AS v
      FROM "Order" o WHERE ${where(r, f, "cancelled")} GROUP BY 1 ORDER BY 2 DESC LIMIT 12`),
    q(Prisma.sql`SELECT LEAST(x.cnt, 5)::int AS b, COUNT(*)::int AS n, AVG(x.total)::float8 AS avg FROM (
        SELECT o.id, o.total, SUM(oi.quantity) AS cnt FROM "Order" o JOIN "OrderItem" oi ON oi."orderId" = o.id WHERE ${W} GROUP BY o.id, o.total) x GROUP BY 1 ORDER BY 1`),
    q(Prisma.sql`SELECT COALESCE(oi."productId", 'custom-' || oi.kind::text) AS id, oi.kind::text AS kind, MAX(COALESCE(p.name, oi.name)) AS name,
        MAX(COALESCE(c.name, CASE oi.kind WHEN 'PIZZA' THEN 'Build your own' WHEN 'COMBO' THEN 'Deals & combos' ELSE 'Other' END)) AS cat,
        SUM(oi.quantity)::int AS qty, SUM(oi."lineTotal")::float8 AS sales, COUNT(DISTINCT oi."orderId")::int AS orders,
        SUM(oi."foodCost")::float8 AS food, SUM(oi."packagingCost" + oi.royalty + oi.charity)::float8 AS other, MAX(o."createdAt") AS last
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" LEFT JOIN "Product" p ON p.id = oi."productId" LEFT JOIN "Category" c ON c.id = p."categoryId"
      WHERE ${W} GROUP BY 1, 2`),
    cr
      ? q(Prisma.sql`SELECT COALESCE(oi."productId", 'custom-' || oi.kind::text) AS id, SUM(oi.quantity)::int AS qty, SUM(oi."lineTotal")::float8 AS sales
          FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" WHERE ${where(cr, f)} GROUP BY 1`)
      : Promise.resolve([] as Row[]),
    db.product.findMany({ where: { active: true, category: { active: true } }, select: { id: true, name: true, kind: true, createdAt: true, category: { select: { name: true } } } }),
    q(Prisma.sql`SELECT GROUPING(oi."sizeName") AS gs, oi."sizeName" AS size, oi."crustName" AS crust, SUM(oi.quantity)::int AS qty, SUM(oi."lineTotal")::float8 AS sales
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" WHERE ${W} AND oi.kind = 'PIZZA' GROUP BY GROUPING SETS ((oi."sizeName"), (oi."crustName"))`),
    q(Prisma.sql`SELECT CASE oi.kind WHEN 'PIZZA' THEN 'Pizza · ' || COALESCE(oi."sizeName", 'other size') WHEN 'COMBO' THEN 'Deals & combos' ELSE COALESCE(c.name, 'Other items') END AS grp,
        MIN(oi.kind::text) AS kind, SUM(oi.quantity)::int AS qty, SUM(oi.royalty)::float8 AS royalty, SUM(oi.charity)::float8 AS charity, SUM(oi."lineTotal")::float8 AS sales
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" LEFT JOIN "Product" p ON p.id = oi."productId" LEFT JOIN "Category" c ON c.id = p."categoryId"
      WHERE ${W} GROUP BY 1 ORDER BY 2 DESC, 6 DESC`),
    q(Prisma.sql`SELECT CASE WHEN oi."productId" IS NULL THEN 'custom' WHEN tok LIKE '+%' THEN 'add' WHEN tok LIKE 'No %' THEN 'remove' ELSE 'other' END AS kind,
        regexp_replace(regexp_replace(tok, '^([+]|No |Less )', ''), '^[0-9]+× ', '') AS name, SUM(oi.quantity)::int AS qty
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" CROSS JOIN LATERAL regexp_split_to_table(oi.summary, ' · ') AS tok
      WHERE ${W} AND oi.kind = 'PIZZA' AND oi."lineTotal" > 0 AND COALESCE(oi.summary, '') <> '' GROUP BY 1, 2`),
    q(Prisma.sql`SELECT COALESCE(SUM(oi.quantity) FILTER (WHERE oi."productId" IS NOT NULL), 0)::int AS preset,
        COALESCE(SUM(oi.quantity) FILTER (WHERE oi."productId" IS NOT NULL AND COALESCE(oi.summary, '') <> ''), 0)::int AS changed,
        COALESCE(SUM(oi.quantity) FILTER (WHERE oi."productId" IS NULL), 0)::int AS custom,
        COALESCE(SUM(oi.quantity) FILTER (WHERE COALESCE(oi.note, '') <> ''), 0)::int AS noted
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" WHERE ${W} AND oi.kind = 'PIZZA' AND oi."lineTotal" > 0`),
    q(Prisma.sql`WITH it AS (
        SELECT DISTINCT oi."orderId" AS oid, ${NM} AS nm,
          COALESCE(c.name, CASE oi.kind WHEN 'PIZZA' THEN 'Build your own' WHEN 'COMBO' THEN 'Deals & combos' ELSE 'Other' END) AS cat
        FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" LEFT JOIN "Product" p ON p.id = oi."productId" LEFT JOIN "Category" c ON c.id = p."categoryId"
        WHERE ${W} AND oi."lineTotal" > 0),
      ic AS (SELECT DISTINCT oid, cat FROM it)
      (SELECT 'p' AS t, a.nm AS a, b.nm AS b, COUNT(*)::int AS n FROM it a JOIN it b ON a.oid = b.oid AND a.nm < b.nm GROUP BY 2, 3 ORDER BY 4 DESC LIMIT 12)
      UNION ALL
      (SELECT 'c' AS t, a.cat AS a, b.cat AS b, COUNT(*)::int AS n FROM ic a JOIN ic b ON a.oid = b.oid AND a.cat < b.cat GROUP BY 2, 3 ORDER BY 4 DESC LIMIT 10)`),
    q(Prisma.sql`SELECT to_char(${LOCAL}, 'YYYY-MM') AS m, COUNT(*)::int AS orders, SUM(o.subtotal)::float8 AS gross, SUM(o.discount)::float8 AS discount,
        SUM(o."deliveryFee")::float8 AS delivery, SUM(o.total)::float8 AS total, COALESCE(SUM(o.total) FILTER (WHERE o."paymentStatus" = 'REFUNDED'), 0)::float8 AS refunds,
        SUM(o."foodCost")::float8 AS food, SUM(o."packagingCost")::float8 AS pack, SUM(o.royalty)::float8 AS royalty, SUM(o.charity)::float8 AS charity,
        SUM(o."platformFee")::float8 AS platform, SUM(o.profit)::float8 AS profit
      FROM "Order" o WHERE ${W} GROUP BY 1 ORDER BY 1`),
    q(Prisma.sql`
      SELECT to_char(${localOf('pu."date"')}, 'YYYY-MM') AS m, 'purchases' AS k, NULL::text AS s, SUM(pu.total)::float8 AS v FROM "Purchase" pu WHERE ${inRange('pu."date"', r)} GROUP BY 1
      UNION ALL SELECT to_char(${localOf('pu."date"')}, 'YYYY-MM'), 'unpaid', NULL, SUM(pu.total)::float8 FROM "Purchase" pu WHERE ${inRange('pu."date"', r)} AND NOT pu.paid GROUP BY 1
      UNION ALL SELECT to_char(${localOf('m."createdAt"')}, 'YYYY-MM'), 'waste', NULL, SUM(-m.change * COALESCE(m."unitCost", i."costPerUnit"))::float8
        FROM "StockMovement" m JOIN "Ingredient" i ON i.id = m."ingredientId" WHERE m.reason = 'WASTAGE' AND ${inRange('m."createdAt"', r)} GROUP BY 1
      UNION ALL SELECT to_char(${localOf('sm."createdAt"')}, 'YYYY-MM'), 'meals', NULL, SUM(sm.cost)::float8 FROM "StaffMeal" sm WHERE sm."removedAt" IS NULL AND ${inRange('sm."createdAt"', r)} GROUP BY 1
      UNION ALL SELECT to_char(${localOf('sm."createdAt"')}, 'YYYY-MM'), 'mealsn', NULL, COUNT(*)::float8 FROM "StaffMeal" sm WHERE sm."removedAt" IS NULL AND ${inRange('sm."createdAt"', r)} GROUP BY 1
      UNION ALL SELECT to_char(${localOf('se."date"')}, 'YYYY-MM'), 'payout', se.sector::text, SUM(se.amount)::float8 FROM "SectorEntry" se WHERE ${inRange('se."date"', r)} GROUP BY 1, 3
      UNION ALL SELECT to_char(${localOf('ex."date"')}, 'YYYY-MM'), 'expense', ex.category, SUM(ex.amount)::float8 FROM "Expense" ex WHERE ${inRange('ex."date"', r)} GROUP BY 1, 3
      UNION ALL SELECT to_char(${localOf('cm."createdAt"')}, 'YYYY-MM'), CASE WHEN cm.type = 'OUT' THEN 'cashout' ELSE 'cashin' END, NULL, SUM(cm.amount)::float8
        FROM "CashMovement" cm WHERE ${inRange('cm."createdAt"', r)} GROUP BY 1, 2`),
    db.sectorEntry.findMany({ where: { date: { gte: r.start, lt: r.end } }, orderBy: { date: "desc" }, take: 60 }),
    sectorBalances(),
    q(Prisma.sql`SELECT i.id, i.name, i.unit, i.category, i."isPackaging" AS pack, i.stock, i."lowStock" AS low, i."costPerUnit" AS cost, s.name AS supplier,
        COALESCE(SUM(m.change), 0)::float8 AS after_start,
        COALESCE(SUM(m.change) FILTER (WHERE m."createdAt" >= ${r.end}), 0)::float8 AS after_end,
        COALESCE(-SUM(m.change) FILTER (WHERE (m.reason = 'SALE' OR (m.reason = 'VOID' AND m."mealId" IS NULL)) AND m."createdAt" < ${r.end}), 0)::float8 AS used,
        COALESCE(-SUM(m.change * COALESCE(m."unitCost", i."costPerUnit")) FILTER (WHERE (m.reason = 'SALE' OR (m.reason = 'VOID' AND m."mealId" IS NULL)) AND m."createdAt" < ${r.end}), 0)::float8 AS used_value,
        COALESCE(-SUM(m.change) FILTER (WHERE (m.reason = 'STAFF_MEAL' OR (m.reason = 'VOID' AND m."mealId" IS NOT NULL)) AND m."createdAt" < ${r.end}), 0)::float8 AS meal_used,
        COALESCE(-SUM(m.change * COALESCE(m."unitCost", i."costPerUnit")) FILTER (WHERE (m.reason = 'STAFF_MEAL' OR (m.reason = 'VOID' AND m."mealId" IS NOT NULL)) AND m."createdAt" < ${r.end}), 0)::float8 AS meal_value,
        COALESCE(SUM(m.change) FILTER (WHERE m.reason = 'PURCHASE' AND m."createdAt" < ${r.end}), 0)::float8 AS bought,
        COALESCE(-SUM(m.change) FILTER (WHERE m.reason = 'WASTAGE' AND m."createdAt" < ${r.end}), 0)::float8 AS wasted,
        COALESCE(-SUM(m.change * COALESCE(m."unitCost", i."costPerUnit")) FILTER (WHERE m.reason = 'WASTAGE' AND m."createdAt" < ${r.end}), 0)::float8 AS waste_value,
        COALESCE(SUM(m.change) FILTER (WHERE m.reason IN ('ADJUSTMENT', 'OPENING') AND m."createdAt" < ${r.end}), 0)::float8 AS adjusted
      FROM "Ingredient" i LEFT JOIN "Supplier" s ON s.id = i."supplierId" LEFT JOIN "StockMovement" m ON m."ingredientId" = i.id AND m."createdAt" >= ${r.start}
      WHERE i.active GROUP BY i.id, s.name ORDER BY i.name`),
    db.purchase.findMany({ where: { date: { gte: r.start, lt: r.end } }, orderBy: { date: "desc" }, take: 300, select: { date: true, invoiceNo: true, total: true, paid: true, supplier: { select: { name: true } } } }),
    db.purchase.aggregate({ where: { paid: false }, _sum: { total: true } }),
    q(Prisma.sql`SELECT m."createdAt" AS at, i.name, i.unit, -m.change AS qty, (-m.change * COALESCE(m."unitCost", i."costPerUnit"))::float8 AS v, m.note, st.name AS staff
      FROM "StockMovement" m JOIN "Ingredient" i ON i.id = m."ingredientId" LEFT JOIN "Staff" st ON st.id = m."staffId"
      WHERE m.reason = 'WASTAGE' AND ${inRange('m."createdAt"', r)} ORDER BY m."createdAt" DESC LIMIT 40`),
    db.staff.findMany({ select: { id: true, name: true, role: true, active: true }, orderBy: [{ active: "desc" }, { name: "asc" }] }),
    q(Prisma.sql`SELECT o."staffId" AS id, COUNT(*)::int AS n, SUM(o.subtotal - o.discount)::float8 AS net, SUM(o.total)::float8 AS total,
        COUNT(*) FILTER (WHERE o.discount > 0 AND o."promoCode" IS NULL AND o."comebackDiscount" = 0)::int AS manual,
        COALESCE(SUM(o.discount) FILTER (WHERE o."promoCode" IS NULL AND o."comebackDiscount" = 0), 0)::float8 AS manual_v
      FROM "Order" o WHERE ${W} GROUP BY 1`),
    q(Prisma.sql`SELECT o."riderId" AS id, COUNT(*)::int AS n,
        (AVG(EXTRACT(EPOCH FROM (o."completedAt" - o."pickedUpAt")) / 60) FILTER (WHERE o."completedAt" > o."pickedUpAt" AND o."completedAt" - o."pickedUpAt" < interval '4 hours'))::float8 AS mins
      FROM "Order" o WHERE ${W} AND o."riderId" IS NOT NULL GROUP BY 1`),
    q(Prisma.sql`WITH sh AS (SELECT * FROM "Shift" s WHERE ${inRange('s."openedAt"', r)} ORDER BY s."openedAt" DESC LIMIT 400),
        so AS (SELECT o."shiftId" AS sid, COUNT(*)::int AS n, SUM(o.total)::float8 AS v FROM "Order" o
          WHERE ${OK} AND o."createdAt" >= ${new Date(r.start.getTime() - 86400000)} AND o."createdAt" < ${new Date(r.end.getTime() + 86400000)} AND o."shiftId" IN (SELECT id FROM sh) GROUP BY 1),
        cm AS (SELECT c."shiftId" AS sid, COALESCE(SUM(c.amount) FILTER (WHERE c.type = 'IN'), 0)::float8 AS cin, COALESCE(SUM(c.amount) FILTER (WHERE c.type = 'OUT'), 0)::float8 AS cout
          FROM "CashMovement" c WHERE c."shiftId" IN (SELECT id FROM sh) GROUP BY 1)
      SELECT sh.id, sh."staffId" AS sid, sh."openedAt" AS opened, sh."closedAt" AS closed, sh."openingCash" AS open_cash, sh."closingCash" AS counted, sh."expectedCash" AS expected,
        COALESCE(cm.cin, 0) AS cin, COALESCE(cm.cout, 0) AS cout, COALESCE(so.n, 0) AS orders, COALESCE(so.v, 0) AS sales
      FROM sh LEFT JOIN so ON so.sid = sh.id LEFT JOIN cm ON cm.sid = sh.id ORDER BY sh."openedAt" DESC`),
    q(Prisma.sql`SELECT type, reason, COUNT(*)::int AS n, SUM(amount)::float8 AS v FROM "CashMovement" cm WHERE ${inRange('cm."createdAt"', r)} GROUP BY 1, 2 ORDER BY 4 DESC`),
    getSetting("orders").then((os) =>
      q(Prisma.sql`WITH t AS (
          SELECT EXTRACT(HOUR FROM ${LOCAL})::int AS h, o.channel::text AS ch, o.type::text AS ty,
            CASE WHEN o."readyAt" >= o."confirmedAt" AND o."readyAt" - o."confirmedAt" < interval '3 hours' THEN EXTRACT(EPOCH FROM (o."readyAt" - o."confirmedAt")) / 60 END AS prep,
            CASE WHEN o."confirmedAt" >= o."createdAt" AND o."confirmedAt" - o."createdAt" < interval '2 hours' THEN EXTRACT(EPOCH FROM (o."confirmedAt" - o."createdAt")) / 60 END AS accept,
            CASE WHEN o."completedAt" > o."pickedUpAt" AND o."completedAt" - o."pickedUpAt" < interval '4 hours' THEN EXTRACT(EPOCH FROM (o."completedAt" - o."pickedUpAt")) / 60 END AS ride,
            CASE WHEN o."completedAt" > o."createdAt" AND o."completedAt" - o."createdAt" < interval '5 hours' THEN EXTRACT(EPOCH FROM (o."completedAt" - o."createdAt")) / 60 END AS whole
          FROM "Order" o WHERE ${W})
        SELECT h, COUNT(prep)::int AS n, AVG(prep)::float8 AS prep, (percentile_cont(0.5) WITHIN GROUP (ORDER BY prep))::float8 AS med,
          COUNT(*) FILTER (WHERE prep <= ${os.prepMinutes})::int AS ontime,
          (AVG(accept) FILTER (WHERE ch IN ('WEB', 'QR')))::float8 AS accept, AVG(ride)::float8 AS ride, (AVG(whole) FILTER (WHERE ty = 'DELIVERY'))::float8 AS whole, ${os.prepMinutes}::int AS target
        FROM t GROUP BY ROLLUP (h)`),
    ),
    q(Prisma.sql`SELECT m."staffId" AS id, COUNT(*)::int AS n, SUM(-m.change * COALESCE(m."unitCost", i."costPerUnit"))::float8 AS v
      FROM "StockMovement" m JOIN "Ingredient" i ON i.id = m."ingredientId" WHERE m.reason = 'WASTAGE' AND ${inRange('m."createdAt"', r)} GROUP BY 1`),
    // customers who ordered in the range, with their history up to the end of it
    q(Prisma.sql`WITH agg AS (SELECT ${K} AS k, MIN(o."createdAt") AS first FROM "Order" o WHERE ${OK} AND ${K} IS NOT NULL AND o."createdAt" < ${r.end} GROUP BY 1),
        inr AS (SELECT ${K} AS k, COUNT(*)::int AS n, SUM(o.total)::float8 AS spent FROM "Order" o WHERE ${W} AND ${K} IS NOT NULL GROUP BY 1)
      SELECT (agg.first >= ${r.start}) AS is_new, LEAST(inr.n, 10)::int AS b, COUNT(*)::int AS c, SUM(inr.spent)::float8 AS spent, SUM(inr.n)::int AS orders
      FROM inr JOIN agg USING (k) GROUP BY 1, 2`),
    // whole customer base, grouped by how recently and how often they order
    q(Prisma.sql`WITH agg AS (SELECT ${K} AS k, COUNT(*)::int AS n, SUM(o.total)::float8 AS spent, (${asOfS}::float8 - EXTRACT(EPOCH FROM MAX(o."createdAt"))) / 86400 AS rec
          FROM "Order" o WHERE ${OK} AND ${K} IS NOT NULL AND o."createdAt" < ${asOf} GROUP BY 1)
      SELECT CASE
          WHEN rec <= 30 AND n >= 4 THEN 'regulars'
          WHEN rec <= 30 AND n >= 2 THEN 'returning'
          WHEN rec <= 30 THEN 'new'
          WHEN rec <= 60 AND n >= 2 THEN 'cooling'
          WHEN rec <= 120 AND n >= 2 THEN 'at_risk'
          WHEN rec <= 120 THEN 'one_time'
          ELSE 'lost' END AS seg,
        COUNT(*)::int AS c, SUM(spent)::float8 AS spent, AVG(n)::float8 AS avg_n
      FROM agg GROUP BY 1`),
    q(Prisma.sql`WITH h AS (SELECT o."createdAt" AS t, LAG(o."createdAt") OVER (PARTITION BY ${K} ORDER BY o."createdAt") AS prev
          FROM "Order" o WHERE ${OK} AND ${K} IS NOT NULL AND o."createdAt" < ${r.end}),
        g AS (SELECT EXTRACT(EPOCH FROM (t - prev))::float8 / 86400 AS d FROM h WHERE prev IS NOT NULL AND t >= ${r.start}),
        gb AS (SELECT d, CASE WHEN d < 1 THEN 0 WHEN d <= 7 THEN 1 WHEN d <= 14 THEN 2 WHEN d <= 30 THEN 3 WHEN d <= 60 THEN 4 WHEN d <= 90 THEN 5 ELSE 6 END AS b FROM g)
      SELECT b, COUNT(*)::int AS n, AVG(d)::float8 AS avg, (percentile_cont(0.5) WITHIN GROUP (ORDER BY d))::float8 AS med
      FROM gb GROUP BY ROLLUP (b)`),
    q(Prisma.sql`WITH h AS (SELECT ${K} AS k, date_trunc('month', ${LOCAL}) AS m FROM "Order" o WHERE ${OK} AND ${K} IS NOT NULL AND o."createdAt" < ${r.end}),
        fm AS (SELECT k, MIN(m) AS c FROM h GROUP BY k),
        a AS (SELECT DISTINCT h.k, fm.c, ((EXTRACT(YEAR FROM h.m) - EXTRACT(YEAR FROM fm.c)) * 12 + EXTRACT(MONTH FROM h.m) - EXTRACT(MONTH FROM fm.c))::int AS off FROM h JOIN fm USING (k))
      SELECT to_char(c, 'YYYY-MM') AS cohort, off, COUNT(*)::int AS n FROM a WHERE c >= ${cohortStart}::date GROUP BY 1, 2 ORDER BY 1, 2`),
    q(Prisma.sql`WITH agg AS (SELECT ${K} AS k, MIN(o."createdAt") AS first, MAX(o."createdAt") AS last, COUNT(*)::int AS n_all FROM "Order" o WHERE ${OK} AND ${K} IS NOT NULL AND o."createdAt" < ${r.end} GROUP BY 1),
        inr AS (SELECT ${K} AS k, COUNT(*)::int AS n, SUM(o.total)::float8 AS spent, MAX(o."customerId") AS cid, MAX(o."customerName") AS cname, MAX(o."customerPhone") AS phone,
            mode() WITHIN GROUP (ORDER BY o.channel::text) AS ch, mode() WITHIN GROUP (ORDER BY o.type::text) AS ty
          FROM "Order" o WHERE ${W} AND ${K} IS NOT NULL GROUP BY 1 ORDER BY 3 DESC LIMIT 25)
      SELECT inr.*, agg.first, agg.last, agg.n_all, c.name AS name, c.phone AS cphone, c.points,
        (SELECT x.nm FROM (SELECT ${NM} AS nm, SUM(oi.quantity) AS qn FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" LEFT JOIN "Product" p ON p.id = oi."productId" LEFT JOIN "Category" c ON c.id = p."categoryId"
          WHERE ${W} AND ${K} = inr.k AND oi."lineTotal" > 0 GROUP BY 1 ORDER BY 2 DESC LIMIT 1) x) AS fav
      FROM inr JOIN agg USING (k) LEFT JOIN "Customer" c ON c.id = inr.cid ORDER BY inr.spent DESC`),
    q(Prisma.sql`WITH f AS (SELECT DISTINCT ON (${K}) o.id FROM "Order" o WHERE ${OK} AND ${K} IS NOT NULL ORDER BY ${K}, o."createdAt")
      SELECT (f.id IS NOT NULL) AS first, ${NM} AS nm, SUM(oi.quantity)::int AS qty
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" LEFT JOIN f ON f.id = o.id LEFT JOIN "Product" p ON p.id = oi."productId" LEFT JOIN "Category" c ON c.id = p."categoryId"
      WHERE ${W} AND ${K} IS NOT NULL AND oi."lineTotal" > 0 GROUP BY 1, 2`),
    q(Prisma.sql`WITH f AS (SELECT DISTINCT ON (${K}) o.id FROM "Order" o WHERE ${OK} AND ${K} IS NOT NULL ORDER BY ${K}, o."createdAt")
      SELECT (f.id IS NOT NULL) AS first, COUNT(*)::int AS n, AVG(o.total)::float8 AS avg,
        COUNT(*) FILTER (WHERE o.type = 'DELIVERY')::int AS delivery, COUNT(*) FILTER (WHERE o.type = 'TAKEAWAY')::int AS takeaway, COUNT(*) FILTER (WHERE o.type = 'DINE_IN')::int AS dine,
        COUNT(*) FILTER (WHERE o.channel IN ('WEB', 'QR'))::int AS online, COUNT(*) FILTER (WHERE o.channel = 'POS')::int AS counter, COUNT(*) FILTER (WHERE o.channel IN ('UBER', 'PICKME'))::int AS apps,
        COUNT(*) FILTER (WHERE o.discount > 0)::int AS disc
      FROM "Order" o LEFT JOIN f ON f.id = o.id WHERE ${W} AND ${K} IS NOT NULL GROUP BY 1`),
    q(Prisma.sql`SELECT (SELECT COUNT(*) FROM "Customer")::int AS base,
        (SELECT COUNT(*) FROM "Customer" c WHERE ${inRange('c."createdAt"', r)})::int AS signups,
        (SELECT COUNT(*) FROM "Customer" WHERE "marketingOk")::int AS marketing,
        (SELECT COUNT(*) FROM "Stamp" s WHERE ${inRange('s."createdAt"', r)})::int AS stamps,
        (SELECT COUNT(*) FROM "StampVoucher" v WHERE ${inRange('v."createdAt"', r)})::int AS vissued,
        (SELECT COUNT(*) FROM "StampVoucher" v WHERE ${inRange('v."usedAt"', r)})::int AS vused`),
    q(Prisma.sql`SELECT reason::text AS reason, COUNT(*)::int AS n, COALESCE(SUM(change), 0)::int AS pts FROM "PointsTxn" t WHERE ${inRange('t."createdAt"', r)} GROUP BY 1`),
    q(Prisma.sql`SELECT rv.rating, COUNT(*)::int AS n FROM "Review" rv JOIN "Order" o ON o.id = rv."orderId" WHERE ${W} GROUP BY 1`),
    q(Prisma.sql`SELECT t AS tag, COUNT(*)::int AS n FROM "Review" rv JOIN "Order" o ON o.id = rv."orderId" CROSS JOIN LATERAL unnest(rv.tags) AS t WHERE ${W} GROUP BY 1 ORDER BY 2 DESC`),
    q(Prisma.sql`SELECT rv.rating, rv.comment, rv."createdAt" AS at, COALESCE(c.name, o."customerName") AS name
      FROM "Review" rv JOIN "Order" o ON o.id = rv."orderId" LEFT JOIN "Customer" c ON c.id = rv."customerId"
      WHERE ${W} AND COALESCE(trim(rv.comment), '') <> '' ORDER BY rv.rating ASC, rv."createdAt" DESC LIMIT 15`),
    getSetting("charity"),
    getSetting("orders"),
    getSetting("shop"),
    // staff meals: an expense like wastage (not sales); removed ones are left out
    db.staffMeal.findMany({ where: { createdAt: { gte: r.start, lt: r.end }, removedAt: null }, orderBy: { createdAt: "desc" }, take: 2000 }),
    // running costs (Admin → Expenses): shop-wide, so they don't follow the channel / order-type filters
    db.expense.findMany({ where: { date: { gte: r.start, lt: r.end } }, orderBy: { date: "desc" }, take: 2000, include: { bill: { select: { name: true } } } }),
    // Uber / PickMe: what the apps kept and paid, and how many payouts staff typed in
    q(Prisma.sql`SELECT o.channel::text AS ch, COUNT(*)::int AS n, SUM(o.total)::float8 AS sales, SUM(o."platformFee")::float8 AS kept,
        COUNT(o."platformPayout")::int AS typed, SUM(o.total - o."platformFee")::float8 AS got,
        SUM(o."foodCost" + o."packagingCost")::float8 AS cost, SUM(o.profit)::float8 AS profit
      FROM "Order" o WHERE ${W} AND o.channel IN ('UBER','PICKME') GROUP BY 1 ORDER BY 1`),
  ]);

  // ── trend (every day / month present, even with no orders) ──
  const tmap = new Map(trendRows.map((t) => [String(t.k), t]));
  const trend: Report["trend"] = [];
  if (unit === "day") {
    for (let d = f.from; d <= f.to && trend.length < 400; d = addDays(d, 1)) {
      const t = tmap.get(d);
      trend.push({ k: d, orders: n(t?.orders), net: n(t?.net), profit: n(t?.profit), customers: n(t?.customers) });
    }
  } else {
    for (let m = f.from.slice(0, 7); m <= f.to.slice(0, 7) && trend.length < 60; m = addDays(monthEnd(m + "-01"), 1).slice(0, 7)) {
      const t = tmap.get(m);
      trend.push({ k: m, orders: n(t?.orders), net: n(t?.net), profit: n(t?.profit), customers: n(t?.customers) });
    }
  }

  // ── dimensions ──
  const channels = dims
    .filter((d) => d.ch)
    .map((d) => ({ key: String(d.ch), label: CHANNEL_LABEL[d.ch as Channel] ?? String(d.ch), orders: n(d.n), value: n(d.net), extra: n(d.platform) }))
    .sort((a, b) => b.value - a.value);
  const types = dims
    .filter((d) => d.ty)
    .map((d) => ({ key: String(d.ty), label: TYPE_LABEL[d.ty as OType] ?? String(d.ty), orders: n(d.n), value: n(d.net) }))
    .sort((a, b) => b.value - a.value);
  const payments = dims
    .filter((d) => d.pm)
    .map((d) => ({ method: PAY_LABEL[String(d.pm)] ?? String(d.pm), status: String(d.ps), orders: n(d.n), total: n(d.total) }))
    .sort((a, b) => b.total - a.total);

  // ── products ──
  const prevMap = new Map(prevProd.map((p) => [String(p.id), p]));
  const menuMap = new Map(menu.map((m) => [m.id, m]));
  const products: ProductRow[] = prodRows.map((p) => {
    const sales = n(p.sales);
    const pv = prevMap.get(String(p.id));
    const m = menuMap.get(String(p.id));
    return {
      id: String(p.id),
      name: String(p.name).replace(/^🎁\s*/, ""),
      category: String(p.cat),
      kind: String(p.kind),
      qty: n(p.qty),
      sales,
      orders: n(p.orders),
      food: n(p.food),
      other: n(p.other),
      margin: sales > 0 ? (sales - n(p.food) - n(p.other)) / sales : 0,
      prevQty: n(pv?.qty),
      prevSales: n(pv?.sales),
      abc: "-",
      lastSold: iso(p.last),
      daysOnMenu: m ? Math.max(0, Math.floor((now.getTime() - m.createdAt.getTime()) / 86400000)) : null,
    };
  });
  // menu items that sold nothing in the period still belong in the list (they're the slowest movers)
  const sold = new Set(products.map((p) => p.id));
  for (const m of menu) {
    if (sold.has(m.id)) continue;
    const pv = prevMap.get(m.id);
    const daysOnMenu = Math.floor((now.getTime() - m.createdAt.getTime()) / 86400000);
    products.push({ id: m.id, name: m.name, category: m.category.name, kind: m.kind, qty: 0, sales: 0, orders: 0, food: 0, other: 0, margin: 0, prevQty: n(pv?.qty), prevSales: n(pv?.sales), abc: "-", lastSold: null, daysOnMenu });
  }
  const seen = new Map<string, number>();
  for (const p of products) seen.set(p.name, (seen.get(p.name) ?? 0) + 1);
  for (const p of products) if ((seen.get(p.name) ?? 0) > 1) p.name = `${p.name} (${p.category})`;
  products.sort((a, b) => b.sales - a.sales || b.qty - a.qty);
  const salesTotal = products.reduce((s, p) => s + p.sales, 0);
  let cum = 0;
  for (const p of products) {
    if (p.sales <= 0) continue;
    cum += p.sales;
    p.abc = cum / salesTotal <= 0.8 || cum === p.sales ? "A" : cum / salesTotal <= 0.95 ? "B" : "C";
  }
  const catMap = new Map<string, { name: string; qty: number; sales: number; prevSales: number }>();
  for (const p of products) {
    const c = catMap.get(p.category) ?? { name: p.category, qty: 0, sales: 0, prevSales: 0 };
    c.qty += p.qty;
    c.sales += p.sales;
    c.prevSales += p.prevSales;
    catMap.set(p.category, c);
  }
  const categories = [...catMap.values()].filter((c) => c.qty || c.prevSales).sort((a, b) => b.sales - a.sales);

  const extras = {
    added: extraRows.filter((e) => e.kind === "add").map((e) => ({ name: String(e.name), qty: n(e.qty) })).sort((a, b) => b.qty - a.qty).slice(0, 12),
    removed: extraRows.filter((e) => e.kind === "remove").map((e) => ({ name: String(e.name), qty: n(e.qty) })).sort((a, b) => b.qty - a.qty).slice(0, 10),
    custom: extraRows.filter((e) => e.kind === "custom").map((e) => ({ name: String(e.name), qty: n(e.qty) })).sort((a, b) => b.qty - a.qty).slice(0, 12),
    preset: n(extraTotals[0]?.preset),
    changed: n(extraTotals[0]?.changed),
    customPizzas: n(extraTotals[0]?.custom),
    withNote: n(extraTotals[0]?.noted),
  };

  // ── month by month accounts ──
  const months: MonthRow[] = [];
  for (let m = f.from.slice(0, 7); m <= f.to.slice(0, 7) && months.length < 60; m = addDays(monthEnd(m + "-01"), 1).slice(0, 7)) {
    const o = monthRows.find((x) => x.m === m);
    const row: MonthRow = {
      month: m,
      orders: n(o?.orders),
      gross: n(o?.gross),
      discount: n(o?.discount),
      net: n(o?.gross) - n(o?.discount),
      delivery: n(o?.delivery),
      total: n(o?.total),
      refunds: n(o?.refunds),
      food: n(o?.food),
      pack: n(o?.pack),
      royalty: n(o?.royalty),
      charity: n(o?.charity),
      platform: n(o?.platform),
      profit: n(o?.profit),
      purchases: 0,
      unpaidBills: 0,
      waste: 0,
      staffFood: 0,
      staffMeals: 0,
      cashOut: 0,
      cashIn: 0,
      payouts: {},
      running: 0,
      runningCats: {},
    };
    for (const x of otherMonth.filter((x) => x.m === m)) {
      const v = n(x.v);
      if (x.k === "purchases") row.purchases += v;
      else if (x.k === "unpaid") row.unpaidBills += v;
      else if (x.k === "waste") row.waste += v;
      else if (x.k === "meals") row.staffFood += v;
      else if (x.k === "mealsn") row.staffMeals += v;
      else if (x.k === "cashout") row.cashOut += v;
      else if (x.k === "cashin") row.cashIn += v;
      else if (x.k === "payout") row.payouts[String(x.s)] = (row.payouts[String(x.s)] ?? 0) + v;
      else if (x.k === "expense") {
        row.running += v;
        row.runningCats[String(x.s)] = (row.runningCats[String(x.s)] ?? 0) + v;
      }
    }
    months.push(row);
  }
  const payoutsInRange: Record<string, number> = {};
  for (const m of months) for (const [s, v] of Object.entries(m.payouts)) payoutsInRange[s] = (payoutsInRange[s] ?? 0) + v;

  // ── stock ──
  const inventory: IngredientRow[] = inv.map((i) => {
    const stockNow = n(i.stock);
    const closing = stockNow - n(i.after_end);
    const opening = stockNow - n(i.after_start);
    const used = n(i.used);
    // days of cover counts what the team eats too: it empties the shelf just the same
    const perDay = (used + Math.max(0, n(i.meal_used))) / days;
    const coverDays = perDay > 0 ? Math.max(0, stockNow) / perDay : null;
    return {
      id: String(i.id),
      name: String(i.name),
      unit: String(i.unit),
      category: String(i.category),
      packaging: !!i.pack,
      supplier: i.supplier ? String(i.supplier) : null,
      stockNow,
      lowStock: n(i.low),
      cost: n(i.cost),
      opening,
      closing,
      used,
      bought: n(i.bought),
      wasted: n(i.wasted),
      adjusted: n(i.adjusted),
      usedValue: n(i.used_value),
      wasteValue: n(i.waste_value),
      staffMeals: n(i.meal_used),
      staffMealValue: n(i.meal_value),
      valueNow: Math.max(0, stockNow) * n(i.cost),
      perDay,
      coverDays,
      speed: used <= 0 ? "idle" : coverDays != null && coverDays <= 7 ? "fast" : coverDays != null && coverDays > 45 ? "slow" : "steady",
    };
  });

  // ── team ──
  const names = new Map(staffList.map((s) => [s.id, s.name]));
  const shiftRows: ShiftRow[] = shifts.map((s) => {
    const opened = s.opened as Date;
    const closed = (s.closed as Date | null) ?? null;
    const hours = Math.min(16, ((closed ?? now).getTime() - opened.getTime()) / 3600000);
    const expected = nn(s.expected);
    const counted = nn(s.counted);
    return {
      id: String(s.id),
      staff: names.get(String(s.sid)) ?? "Unknown",
      opened: opened.toISOString(),
      closed: closed ? closed.toISOString() : null,
      hours,
      orders: n(s.orders),
      sales: n(s.sales),
      openingCash: n(s.open_cash),
      cashIn: n(s.cin),
      cashOut: n(s.cout),
      expected,
      counted,
      diff: closed && expected != null && counted != null ? counted - expected : null,
    };
  });
  const staff: StaffRow[] = staffList.map((s) => {
    const t = takers.find((x) => x.id === s.id);
    const rd = riders.find((x) => x.id === s.id);
    const sh = shifts.filter((x) => x.sid === s.id);
    const shR = shiftRows.filter((x) => sh.some((y) => y.id === x.id));
    const w = wasteByStaff.find((x) => x.id === s.id);
    const ate = mealsInRange.filter((x) => x.staffId === s.id);
    return {
      id: s.id,
      name: s.name,
      role: s.role,
      active: s.active,
      orders: n(t?.n),
      sales: n(t?.net),
      avg: n(t?.n) ? n(t?.total) / n(t?.n) : 0,
      manualDiscounts: n(t?.manual),
      manualDiscountValue: n(t?.manual_v),
      shifts: shR.length,
      hours: shR.reduce((a, x) => a + x.hours, 0),
      cashDiff: shR.reduce((a, x) => a + (x.diff ?? 0), 0),
      deliveries: n(rd?.n),
      deliveryMins: nn(rd?.mins),
      wasteEntries: n(w?.n),
      wasteValue: n(w?.v),
      meals: ate.length,
      mealCost: ate.reduce((a, x) => a + x.cost, 0),
    };
  });
  const online = takers.find((x) => x.id == null);
  if (online && n(online.n)) staff.push({ id: "online", name: "Website, QR & app orders", role: "ONLINE", active: true, orders: n(online.n), sales: n(online.net), avg: n(online.total) / n(online.n), manualDiscounts: 0, manualDiscountValue: 0, shifts: 0, hours: 0, cashDiff: 0, deliveries: 0, deliveryMins: null, wasteEntries: 0, wasteValue: 0, meals: 0, mealCost: 0 });

  const tAll = timingRows.find((t) => t.h == null);
  const timing: Report["timing"] = {
    hours: timingRows.filter((t) => t.h != null).map((t) => ({ h: n(t.h), n: n(t.n), prep: nn(t.prep), ontime: n(t.ontime) })).sort((a, b) => a.h - b.h),
    prepAvg: nn(tAll?.prep),
    prepMedian: nn(tAll?.med),
    ontimeShare: tAll && n(tAll.n) ? n(tAll.ontime) / n(tAll.n) : null,
    acceptAvg: nn(tAll?.accept),
    rideAvg: nn(tAll?.ride),
    deliveryTotalAvg: nn(tAll?.whole),
    target: orderSet.prepMinutes,
  };

  // ── customers ──
  const FREQ = ["1 order", "2 orders", "3 orders", "4–5 orders", "6–9 orders", "10+ orders"];
  const freqIdx = (b: number) => (b <= 3 ? b - 1 : b <= 5 ? 3 : b <= 9 ? 4 : 5);
  const freq = FREQ.map((label) => ({ label, customers: 0 }));
  let newCount = 0,
    returningCount = 0,
    newSpend = 0,
    returningSpend = 0,
    repeatInRange = 0;
  for (const c of custRange) {
    freq[freqIdx(n(c.b))].customers += n(c.c);
    if (n(c.b) >= 2) repeatInRange += n(c.c);
    if (c.is_new) {
      newCount += n(c.c);
      newSpend += n(c.spent);
    } else {
      returningCount += n(c.c);
      returningSpend += n(c.spent);
    }
  }
  const GAP = ["Same day", "Within a week", "1–2 weeks", "2–4 weeks", "1–2 months", "2–3 months", "Over 3 months"];
  const gAll = gaps.find((g) => g.b == null);
  const SEG: Omit<Segment, "count" | "spent" | "avgOrders">[] = [
    { key: "regulars", label: "Regulars", rule: "4+ orders, last one within 30 days", action: "Keep them happy: thank-you treats, first look at new items." },
    { key: "returning", label: "Coming back", rule: "2–3 orders, last one within 30 days", action: "Nudge them to become regulars: stamp card reminders." },
    { key: "new", label: "New", rule: "First order within the last 30 days", action: "Make the second order easy: a welcome-back offer." },
    { key: "cooling", label: "Cooling off", rule: "2+ orders, last one 1–2 months ago", action: "A friendly reminder or a new-item message." },
    { key: "at_risk", label: "At risk", rule: "2+ orders, last one 2–4 months ago", action: "Send a comeback offer before they forget us." },
    { key: "one_time", label: "Tried once", rule: "1 order, 1–4 months ago", action: "Ask what we could do better; offer a second-try deal." },
    { key: "lost", label: "Lost", rule: "No order for over 4 months", action: "Big win-back offer, or let them go." },
  ];
  const segs: Segment[] = SEG.map((s) => {
    const x = segments.find((y) => y.seg === s.key);
    return { ...s, count: n(x?.c), spent: n(x?.spent), avgOrders: n(x?.avg_n) };
  });
  const cohortMap = new Map<string, (number | null)[]>();
  for (const c of cohorts) {
    const arr = cohortMap.get(String(c.cohort)) ?? [null, null, null, null, null, null];
    if (n(c.off) <= 5) arr[n(c.off)] = n(c.n);
    cohortMap.set(String(c.cohort), arr);
  }
  const cohortList = [...cohortMap.entries()].map(([cohort, arr]) => {
    const size = arr[0] ?? 0;
    // months that haven't happened yet stay empty
    const [cy, cm] = cohort.split("-").map(Number);
    const [ty, tm] = f.to.split("-").map(Number);
    const elapsed = (ty - cy) * 12 + (tm - cm);
    return { cohort, size, months: arr.map((v, i) => (i > elapsed ? null : v ?? 0)) };
  });
  const topCustomers: TopCustomer[] = top.map((t) => {
    const first = t.first as Date;
    const last = t.last as Date;
    const all = n(t.n_all);
    return {
      name: String(t.name ?? t.cname ?? "Customer"),
      phone: maskPhone(String(t.cphone ?? t.phone ?? "")),
      orders: n(t.n),
      spent: n(t.spent),
      avg: n(t.n) ? n(t.spent) / n(t.n) : 0,
      lifetimeOrders: all,
      firstOrder: first.toISOString(),
      lastOrder: last.toISOString(),
      everyDays: all > 1 ? (last.getTime() - first.getTime()) / 86400000 / (all - 1) : null,
      favourite: t.fav ? String(t.fav).replace(/^🎁\s*/, "") : null,
      channel: t.ch ? CHANNEL_LABEL[t.ch as Channel] ?? String(t.ch) : null,
      type: t.ty ? TYPE_LABEL[t.ty as OType] ?? String(t.ty) : null,
      points: t.points == null ? null : n(t.points),
    };
  });
  const itemsFor = (first: boolean) =>
    firstRepeat
      .filter((x) => !!x.first === first)
      .map((x) => ({ name: String(x.nm).replace(/^🎁\s*/, ""), qty: n(x.qty) }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);
  const beh = (["new", "returning"] as const).map((g) => {
    const x = behaviour.find((b) => !!b.first === (g === "new"));
    return { group: g, orders: n(x?.n), avg: n(x?.avg), delivery: n(x?.delivery), takeaway: n(x?.takeaway), dineIn: n(x?.dine), online: n(x?.online), counter: n(x?.counter), apps: n(x?.apps), discounted: n(x?.disc) };
  });

  const good = new Set<string>(REVIEW_TAGS.good);
  const dist = [1, 2, 3, 4, 5].map((s) => n(reviewDist.find((x) => n(x.rating) === s)?.n));
  const rCount = dist.reduce((a, b) => a + b, 0);
  const b0 = base[0] ?? {};

  return {
    generatedAt: now.toISOString(),
    filters: f,
    range: { from: f.from, to: f.to, days, label: f.from.slice(8) === "01" && f.to === monthEnd(f.from) ? monthLabel(f.from, true) : rangeLabel(f.from, f.to) },
    compareRange: cr ? { from: cr.from, to: cr.to, label: cr.from.slice(8) === "01" && cr.to === monthEnd(cr.from) ? monthLabel(cr.from, true) : rangeLabel(cr.from, cr.to) } : null,
    businessName: shop.name || "Hungry Bar",
    kpis: k,
    prev,
    trend,
    trendUnit: unit,
    heat: heat.map((h) => ({ d: n(h.d), h: n(h.h), n: n(h.n), v: n(h.v) })),
    channels,
    types,
    payments,
    zones: zones.map((z) => ({ zone: String(z.zone), courier: z.courier ? String(z.courier) : null, orders: n(z.n), fees: n(z.fees), courierCost: n(z.cost), costed: n(z.costed), km: nn(z.km) })),
    promos: promos.map((p) => ({ code: String(p.code), orders: n(p.n), discount: n(p.disc), sales: n(p.net) })),
    cancels: cancels.map((c) => ({ reason: String(c.reason), orders: n(c.n), value: n(c.v) })),
    basket: basket.map((b) => ({ size: n(b.b), orders: n(b.n), avg: n(b.avg) })),
    products,
    categories,
    sizes: sizeRows.filter((s) => n(s.gs) === 0).map((s) => ({ name: String(s.size ?? "Other"), qty: n(s.qty), sales: n(s.sales) })).sort((a, b) => b.qty - a.qty),
    crusts: sizeRows.filter((s) => n(s.gs) === 1).map((s) => ({ name: String(s.crust ?? "Not set"), qty: n(s.qty) })).sort((a, b) => b.qty - a.qty),
    extras,
    pairs: pairRows.filter((p) => p.t === "p").map((p) => ({ a: String(p.a).replace(/^🎁\s*/, ""), b: String(p.b).replace(/^🎁\s*/, ""), orders: n(p.n) })),
    catPairs: pairRows.filter((p) => p.t === "c").map((p) => ({ a: String(p.a), b: String(p.b), orders: n(p.n) })),
    months,
    giving: giving.map((g) => ({ group: String(g.grp), qty: n(g.qty), royalty: n(g.royalty), charity: n(g.charity), sales: n(g.sales) })),
    payoutsInRange,
    balances: balances.map((b) => ({ key: b.key, label: b.label, collected: b.collected, paidOut: b.paidOut, balance: b.balance })),
    payoutList: payoutList.map((p) => ({ date: p.date.toISOString(), sector: p.sector, amount: p.amount, note: p.note })),
    charityCause: charitySet.supports || charitySet.name || "",
    inventory,
    purchases: purchases.map((p) => ({ date: p.date.toISOString(), supplier: p.supplier?.name ?? "No supplier", invoice: p.invoiceNo, total: p.total, paid: p.paid })),
    unpaidBillsAll: unpaidAll._sum.total ?? 0,
    wasteList: wasteList.map((w) => ({ date: (w.at as Date).toISOString(), name: String(w.name), qty: n(w.qty), unit: String(w.unit), value: n(w.v), note: w.note ? String(w.note) : null, staff: w.staff ? String(w.staff) : null })),
    staffFood: {
      meals: mealsInRange.length,
      cost: mealsInRange.reduce((a, x) => a + x.cost, 0),
      food: mealsInRange.reduce((a, x) => a + x.foodCost, 0),
      packaging: mealsInRange.reduce((a, x) => a + x.packagingCost, 0),
      value: mealsInRange.reduce((a, x) => a + x.menuValue, 0),
      list: mealsInRange.slice(0, 60).map((x) => ({
        date: x.createdAt.toISOString(),
        number: x.number,
        who: x.staffName,
        items: ((x.items ?? []) as { quantity: number; name: string; sizeName?: string | null }[]).map((i) => `${i.quantity}× ${i.name}${i.sizeName ? ` (${i.sizeName})` : ""}`).join(", "),
        cost: x.cost,
        value: x.menuValue,
        by: x.byName,
      })),
    },
    running: {
      total: expenseList.reduce((a, e) => a + e.amount, 0),
      cats: EXPENSE_CATS.map((c) => {
        const xs = expenseList.filter((e) => e.category === c.key);
        return { key: c.key, label: c.label, icon: c.icon, amount: xs.reduce((a, e) => a + e.amount, 0), count: xs.length };
      }).filter((c) => c.count > 0),
      list: expenseList.slice(0, 200).map((e) => ({
        date: e.date.toISOString(),
        category: catOf(e.category).label,
        what: [e.bill?.name, e.payeeName && !e.bill?.name?.includes(e.payeeName) ? e.payeeName : null].filter(Boolean).join(" · ") || "-",
        note: e.note,
        paidFrom: paidLabel(e.paidFrom),
        amount: e.amount,
      })),
    },
    apps: appRows.map((a) => ({ channel: String(a.ch), orders: n(a.n), sales: n(a.sales), kept: n(a.kept), got: n(a.got), typed: n(a.typed), cost: n(a.cost), profit: n(a.profit) })),
    staff,
    shifts: shiftRows,
    cashMoves: cashMoves.map((c) => ({ type: String(c.type), reason: String(c.reason), count: n(c.n), amount: n(c.v) })),
    timing,
    customers: {
      base: n(b0.base),
      signups: n(b0.signups),
      marketing: n(b0.marketing),
      active: newCount + returningCount,
      newCount,
      returningCount,
      newSpend,
      returningSpend,
      repeatInRange,
      freq,
      gaps: GAP.map((label, i) => ({ label, count: n(gaps.find((g) => g.b != null && n(g.b) === i)?.n) })),
      gapAvg: nn(gAll?.avg),
      gapMedian: nn(gAll?.med),
      cohorts: cohortList,
      segments: segs,
      top: topCustomers,
      firstItems: itemsFor(true),
      repeatItems: itemsFor(false),
      behaviour: beh,
    },
    rewards: rewards.map((x) => ({ reason: String(x.reason), txns: n(x.n), points: n(x.pts) })),
    stamps: { given: n(b0.stamps), vouchersIssued: n(b0.vissued), vouchersUsed: n(b0.vused) },
    reviews: {
      count: rCount,
      avg: rCount ? dist.reduce((a, c, i) => a + c * (i + 1), 0) / rCount : null,
      dist,
      tags: reviewTags.map((t) => ({ tag: String(t.tag), count: n(t.n), good: good.has(String(t.tag)) })),
      comments: reviewComments.map((c) => ({ rating: n(c.rating), comment: String(c.comment), name: c.name ? String(c.name) : null, date: (c.at as Date).toISOString() })),
    },
  };
}
