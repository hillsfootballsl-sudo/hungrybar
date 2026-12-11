"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Bars, BLUE, Columns, HeatMap, ShadeCell, Split, Tile } from "./ReportCharts";
import { DownloadSheet } from "./DownloadSheet";
import { buildSections, fmtCell, pnlLines, runningOf, SECTION_LIST, SECTOR_COLORS, type SectionId, type XTable } from "@/lib/reportExport";
import type { Report } from "@/lib/reportTypes";
import { CHANNEL_LABEL, change, changePts, dayLabel, days, filterSummary, highlights, hourLabel, mins, monthLabel, num, pct, PRESETS, rs, share, shortDate, TYPE_LABEL } from "@/lib/reportTypes";

const TABS = SECTION_LIST;

export function ReportsView({ report: r, months, today, initialTab }: { report: Report; months: string[]; today: string; initialTab: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<SectionId>((TABS.some((t) => t.id === initialTab) ? initialTab : "overview") as SectionId);
  const [dl, setDl] = useState(false);
  const f = r.filters;
  const [from, setFrom] = useState(f.from);
  const [to, setTo] = useState(f.to);
  const [custom, setCustom] = useState(f.preset === "custom");
  const sections = useMemo(() => buildSections(r, [tab]), [r, tab]);
  const sec = sections[0];

  function go(next: Record<string, string | null>) {
    const cur: Record<string, string | null> = { p: f.preset, from: f.preset === "custom" ? f.from : null, to: f.preset === "custom" ? f.to : null, ch: f.channel, ty: f.type, cmp: f.compare === "prev" ? null : f.compare, tab };
    const all = { ...cur, ...next };
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(all)) if (v) q.set(k, v);
    start(() => router.push(`/admin/reports?${q.toString()}`, { scroll: false }));
  }
  function pickTab(t: SectionId) {
    setTab(t);
    const u = new URL(window.location.href);
    u.searchParams.set("tab", t);
    window.history.replaceState(null, "", u.toString());
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-tomato">Owner only</p>
          <h1 className="font-condensed text-4xl uppercase leading-none">Reports</h1>
          <p className="mt-1 text-sm text-char-500">
            <b className="text-char">{r.range.label}</b> · {filterSummary(f)}
            {r.compareRange && <> · compared with {r.compareRange.label}</>}
          </p>
        </div>
        <button onClick={() => setDl(true)} className="btn-dark">
          <span aria-hidden>⬇</span> PDF / Excel
        </button>
      </div>

      {/* Filters: one row above everything they change */}
      <div className="card mb-4 p-3">
        <div className="grid [&>*]:min-w-0 grid-cols-2 gap-2 md:grid-cols-4">
          <div>
            <label htmlFor="rf-period" className="label">Period</label>
            <select id="rf-period"
              className="input"
              value={custom ? "custom" : f.preset}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "custom") return setCustom(true);
                setCustom(false);
                go({ p: v, from: null, to: null });
              }}
            >
              {PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              <optgroup label="Month accounts">
                {months.map((m) => <option key={m} value={`m:${m}`}>{monthLabel(m, true)}</option>)}
              </optgroup>
              <option value="custom">Choose dates…</option>
            </select>
          </div>
          <div>
            <label htmlFor="rf-channel" className="label">Channel</label>
            <select id="rf-channel" className="input" value={f.channel ?? ""} onChange={(e) => go({ ch: e.target.value || null })}>
              <option value="">All channels</option>
              {Object.entries(CHANNEL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rf-type" className="label">Order type</label>
            <select id="rf-type" className="input" value={f.type ?? ""} onChange={(e) => go({ ty: e.target.value || null })}>
              <option value="">All order types</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rf-compare" className="label">Compare with</label>
            <select id="rf-compare" className="input" value={f.compare} onChange={(e) => go({ cmp: e.target.value === "prev" ? null : e.target.value })}>
              <option value="prev">The period before</option>
              <option value="year">Same dates last year</option>
              <option value="none">Don&apos;t compare</option>
            </select>
          </div>
        </div>
        {custom && (
          <form
            className="mt-2 flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              go({ p: "custom", from, to });
            }}
          >
            <div>
              <label htmlFor="rf-from" className="label">From</label>
              <input id="rf-from" type="date" className="input w-auto" value={from} max={today} onChange={(e) => setFrom(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="rf-to" className="label">To</label>
              <input id="rf-to" type="date" className="input w-auto" value={to} max={today} onChange={(e) => setTo(e.target.value)} required />
            </div>
            <button className="btn-primary">Show</button>
          </form>
        )}
        {(f.channel || f.type) && <p className="mt-2 text-xs text-char-400">Channel and order-type filters apply to sales, products, customers and team orders. Stock, bills, shifts and customer groups always cover the whole business.</p>}
      </div>

      {/* Tabs */}
      <div className="no-scrollbar -mx-4 mb-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => pickTab(t.id)} className={`shrink-0 rounded-lg px-3.5 py-2 text-sm font-bold ${tab === t.id ? "bg-char text-cream" : "bg-white text-char-500 hover:bg-char-50"}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className={`transition-opacity ${pending ? "pointer-events-none opacity-50" : ""}`} aria-busy={pending}>
        <p className="mb-3 text-sm text-char-500">{sec.intro}</p>
        {tab === "overview" && <Overview r={r} />}
        {tab === "sales" && <Sales r={r} tables={sec.tables} />}
        {tab === "money" && <Money r={r} tables={sec.tables} />}
        {tab === "products" && <Products r={r} tables={sec.tables} />}
        {tab === "customers" && <Customers r={r} tables={sec.tables} />}
        {tab === "stock" && <Stock r={r} tables={sec.tables} />}
        {tab === "team" && <Team r={r} tables={sec.tables} />}
        {tab === "giving" && <Giving r={r} tables={sec.tables} />}
        <p className="mt-6 text-center text-xs text-char-300">Made {shortDate(r.generatedAt)} · sales count accepted orders by the time they were placed; cancelled orders are left out.</p>
      </div>

      {dl && <DownloadSheet r={r} current={tab} onClose={() => setDl(false)} />}
    </div>
  );
}

// ───────────────── shared bits ─────────────────

function Box({ title, sub, children, className = "" }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-4 ${className}`}>
      <h2 className="font-bold">{title}</h2>
      {sub && <p className="mb-3 mt-0.5 text-xs text-char-400">{sub}</p>}
      {!sub && <div className="mb-3" />}
      {children}
    </section>
  );
}

const RIGHT = new Set(["rs", "num", "pct", "dec", "min"]);
function TableView({ t, limit = 12 }: { t: XTable; limit?: number }) {
  const [all, setAll] = useState(false);
  const rows = all ? t.rows : t.rows.slice(0, limit);
  return (
    <section className="card overflow-hidden">
      <div className="px-4 pt-4">
        <h2 className="font-bold">{t.title}</h2>
        {t.note && <p className="mt-0.5 text-xs text-char-400">{t.note}</p>}
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-char-100 bg-char-50/60 text-xs uppercase tracking-wide text-char-400">
              {t.head.map((h, i) => <th key={i} className={`whitespace-nowrap px-3 py-2 font-bold ${RIGHT.has(t.fmt[i]) ? "text-right" : "text-left"}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-char-50">
            {rows.length === 0 && <tr><td colSpan={t.head.length} className="px-3 py-3 text-char-400">Nothing in this period</td></tr>}
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((c, j) => {
                  const v = fmtCell(c);
                  return <td key={j} className={`px-3 py-2 ${RIGHT.has(t.fmt[j]) ? "whitespace-nowrap text-right tabular-nums" : v.length <= 14 ? "whitespace-nowrap" : "min-w-[9rem]"} ${j === 0 ? "font-bold" : ""}`}>{v}</td>;
                })}
              </tr>
            ))}
          </tbody>
          {t.total && (
            <tfoot>
              <tr className="border-t-2 border-char-200 font-bold">
                {t.total.map((c, j) => <td key={j} className={`px-3 py-2 ${RIGHT.has(t.fmt[j]) ? "whitespace-nowrap text-right tabular-nums" : ""}`}>{fmtCell(c)}</td>)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {t.rows.length > limit ? (
        <button onClick={() => setAll((a) => !a)} className="w-full border-t border-char-50 py-2.5 text-sm font-bold text-tomato">
          {all ? "Show less" : `Show all ${t.rows.length} rows`}
        </button>
      ) : (
        <div className="h-2" />
      )}
    </section>
  );
}
function Tables({ tables, skip = [] }: { tables: XTable[]; skip?: string[] }) {
  const list = tables.filter((t) => !skip.includes(t.title));
  return (
    <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
      {list.map((t) => (
        <div key={t.title} className={t.head.length > 5 ? "xl:col-span-2" : ""}>
          <TableView t={t} />
        </div>
      ))}
    </div>
  );
}
const grid4 = "grid [&>*]:min-w-0 grid-cols-2 gap-3 lg:grid-cols-4";

// ───────────────── tabs ─────────────────

function Overview({ r }: { r: Report }) {
  const k = r.kpis;
  const p = r.prev;
  const avg = k.orders ? k.total / k.orders : 0;
  const pAvg = p && p.orders ? p.total / p.orders : undefined;
  return (
    <div>
      <div className={grid4}>
        <Tile label="Sales after discounts" value={rs(k.net)} delta={change(k.net, p?.net)} sub={`${rs(k.total)} billed incl. delivery`} />
        <Tile label="Orders" value={num(k.orders)} delta={change(k.orders, p?.orders)} sub={`${num(k.orders / Math.max(1, r.range.days))} a day`} />
        <Tile label="Average bill" value={rs(avg)} delta={change(avg, pAvg)} />
        <Tile label="Profit" value={rs(k.profit)} delta={change(k.profit, p?.profit)} sub={`${pct(share(k.profit, k.net))} of sales`} />
        <Tile label="Customers" value={num(k.customers)} delta={change(k.customers, p?.customers)} sub={`${num(k.newCustomers)} new`} />
        <Tile label="Items sold" value={num(k.items)} delta={change(k.items, p?.items)} />
        <Tile label="Food cost" value={pct(share(k.food, k.net), 1)} sub="of sales" delta={p ? changePts(share(k.food, k.net), share(p.food, p.net)) : null} upIsGood={false} />
        <Tile label="Discounts given" value={rs(k.discount)} delta={change(k.discount, p?.discount)} upIsGood={false} sub={`${pct(share(k.discount, k.gross), 1)} of menu prices`} />
      </div>

      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Box title="In plain words" sub="The main things this report shows.">
          <ul className="space-y-2 text-[15px] leading-snug">
            {highlights(r).map((h, i) => (
              <li key={i} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-tomato" />{h}</li>
            ))}
          </ul>
        </Box>
        <Box title="Where the money from sales went" sub="Out of sales after discounts. Delivery fees go to riders and aren't counted here.">
          <Split
            label="Money split"
            fmt={rs}
            parts={[
              { label: "Food cost", value: k.food, color: SECTOR_COLORS.FOOD },
              { label: "Packaging", value: k.pack, color: SECTOR_COLORS.PACKAGING },
              { label: "Royalty", value: k.royalty, color: SECTOR_COLORS.ROYALTY },
              { label: "Charity", value: k.charity, color: SECTOR_COLORS.CHARITY, dark: true },
              { label: "Uber/PickMe fee", value: k.platform, color: SECTOR_COLORS.PLATFORM },
              { label: "Profit", value: Math.max(0, k.profit), color: SECTOR_COLORS.PROFIT },
            ]}
          />
        </Box>
      </div>

      <Box title={r.trendUnit === "day" ? "Sales after discounts, per day" : "Sales after discounts, per month"} className="mt-4">
        <Columns label="Sales over time" fmt={rs} data={r.trend.map((t) => ({ x: t.k, label: r.trendUnit === "day" ? dayLabel(t.k) : monthLabel(t.k), y: t.net, sub: `${num(t.orders)} orders` }))} />
      </Box>
      {p && r.compareRange && <Tables tables={buildSections(r, ["overview"])[0].tables} />}
    </div>
  );
}

function Sales({ r, tables }: { r: Report; tables: XTable[] }) {
  const k = r.kpis;
  const [measure, setMeasure] = useState<"net" | "orders">("net");
  return (
    <div>
      <div className={grid4}>
        <Tile label="Sales after discounts" value={rs(k.net)} delta={change(k.net, r.prev?.net)} />
        <Tile label="Orders" value={num(k.orders)} delta={change(k.orders, r.prev?.orders)} sub={`${num(k.orders / Math.max(1, r.range.days))} a day`} />
        <Tile label="Delivery fees charged" value={rs(k.delivery)} />
        <Tile label="Cancelled" value={num(k.cancelled)} sub={rs(k.cancelledValue)} delta={change(k.cancelled, r.prev?.cancelled)} upIsGood={false} />
      </div>
      <Box title={r.trendUnit === "day" ? "Day by day" : "Month by month"} className="mt-4">
        <div className="mb-2 flex gap-1 text-xs font-bold">
          {(["net", "orders"] as const).map((m) => (
            <button key={m} onClick={() => setMeasure(m)} className={`rounded-full px-3 py-1 ${measure === m ? "bg-char text-cream" : "bg-char-50 text-char-500"}`}>{m === "net" ? "Sales" : "Orders"}</button>
          ))}
        </div>
        <Columns label="Sales over time" fmt={measure === "net" ? rs : num} data={r.trend.map((t) => ({ x: t.k, label: r.trendUnit === "day" ? dayLabel(t.k) : monthLabel(t.k), y: measure === "net" ? t.net : t.orders, sub: measure === "net" ? `${num(t.orders)} orders` : rs(t.net) }))} />
      </Box>
      <Box title="Busiest times" sub="Orders by day of the week and hour. Darker = busier. Use it for staff rosters and prep." className="mt-4">
        <HeatMap cells={r.heat} fmt={rs} />
      </Box>
      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Box title="Sales by channel" sub="Where the orders came from.">
          <Bars fmt={rs} rows={r.channels.map((c) => ({ label: c.label, value: c.value, sub: `${num(c.orders)} orders · ${pct(share(c.value, k.net))}` }))} />
        </Box>
        <Box title="Sales by order type">
          <Bars fmt={rs} rows={r.types.map((c) => ({ label: c.label, value: c.value, sub: `${num(c.orders)} orders · ${pct(share(c.value, k.net))}` }))} />
        </Box>
      </div>
      <Tables tables={tables} skip={["Day by day", "Month by month"]} />
    </div>
  );
}

function Money({ r, tables }: { r: Report; tables: XTable[] }) {
  const k = r.kpis;
  const waste = r.inventory.reduce((s, i) => s + i.wasteValue, 0);
  const run = runningOf(r);
  const lines = pnlLines(k, waste, r.staffFood, run);
  const net = run && run.total > 0 ? lines[lines.length - 1].v : null;
  const bought = r.months.reduce((a, m) => a + m.purchases, 0);
  const unpaid = r.months.reduce((a, m) => a + m.unpaidBills, 0);
  const cashOut = r.months.reduce((a, m) => a + m.cashOut, 0);
  return (
    <div>
      <div className={grid4}>
        <Tile label="Sales after discounts" value={rs(k.net)} delta={change(k.net, r.prev?.net)} />
        <Tile label="Profit" value={rs(k.profit)} delta={change(k.profit, r.prev?.profit)} sub={`${pct(share(k.profit, k.net))} margin`} />
        <Tile label="Running costs" value={rs(r.running.total)} sub={r.running.total ? `rent, bills, salaries… ${run ? "" : "(not in the P&L: filtered)"}` : "none entered: Admin → Expenses"} />
        {net != null ? (
          <Tile label="Profit after running costs" value={rs(net)} sub={`${pct(share(net, k.net))} of sales`} />
        ) : (
          <Tile label="Stock bought" value={rs(bought)} sub={unpaid ? `${rs(unpaid)} not paid yet` : "all paid"} />
        )}
      </div>
      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Box title="Profit & loss" sub={`Food cost is what the recipes used, at cost price. Wastage, staff meals and running costs (Admin → Expenses) are separate costs.${r.running.total && !run ? " Running costs are left out while the report is filtered to one channel or order type." : ""}`}>
          <table className="w-full text-sm">
            <tbody>
              {lines.map((l, i) => (
                <tr key={i} className={l.kind === "total" ? "border-t-2 border-char text-base font-extrabold" : l.kind === "sub" ? "border-t border-char-200 font-bold" : ""}>
                  <td className={`py-1.5 pr-2 ${l.kind === "less" ? "pl-3 text-char-500" : ""}`}>
                    {l.kind === "less" ? "− " : ""}{l.label}
                    {l.note && <span className="block text-xs font-normal text-char-400">{l.note}</span>}
                  </td>
                  <td className="whitespace-nowrap py-1.5 text-right tabular-nums">{rs(Math.abs(l.v))}</td>
                  <td className="w-16 whitespace-nowrap py-1.5 text-right text-xs tabular-nums text-char-400">{pct(share(Math.abs(l.v), k.net), 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
        <Box title="Other money out in this period" sub="Not part of the profit above. Bills pay for stock that will be used over time.">
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span>Supplier bills</span><b className="tabular-nums">{rs(bought)}</b></li>
            <li className="flex justify-between pl-3 text-char-500"><span>of which not paid yet</span><span className="tabular-nums">{rs(unpaid)}</span></li>
            <li className="flex justify-between pl-3 text-char-500"><span>all supplier bills unpaid today</span><span className="tabular-nums">{rs(r.unpaidBillsAll)}</span></li>
            <li className="flex justify-between"><span>Paid out of the cash drawer</span><b className="tabular-nums">{rs(cashOut)}</b></li>
            {Object.entries(r.payoutsInRange).map(([s, v]) => (
              <li key={s} className="flex justify-between"><span>{s === "ROYALTY" ? "Royalty paid" : s === "CHARITY" ? "Charity donated" : `Paid from ${s.toLowerCase()}`}</span><b className="tabular-nums">{rs(v)}</b></li>
            ))}
          </ul>
        </Box>
      </div>
      <Tables tables={tables} skip={["Profit & loss"]} />
    </div>
  );
}

function Products({ r, tables }: { r: Report; tables: XTable[] }) {
  const sold = r.products.filter((p) => p.qty > 0);
  const fast = [...sold].sort((a, b) => b.qty - a.qty).slice(0, 10);
  const slow = [...r.products].sort((a, b) => a.qty - b.qty || a.sales - b.sales).slice(0, 10);
  const movers = r.compareRange ? r.products.filter((p) => p.prevQty + p.qty >= 5).map((p) => ({ p, d: p.qty - p.prevQty })) : [];
  const up = movers.filter((m) => m.d > 0).sort((a, b) => b.d - a.d).slice(0, 6);
  const down = movers.filter((m) => m.d < 0).sort((a, b) => a.d - b.d).slice(0, 6);
  const abc = (g: string) => r.products.filter((p) => p.abc === g).length;
  return (
    <div>
      <div className={grid4}>
        <Tile label="Items sold" value={num(r.kpis.items)} delta={change(r.kpis.items, r.prev?.items)} />
        <Tile label="Menu items that sold" value={`${num(sold.length)} of ${num(r.products.length)}`} />
        <Tile label="Pizzas changed by customer" value={pct(share(r.extras.changed, r.extras.preset))} sub="something added or removed" />
        <Tile label="Build-your-own pizzas" value={num(r.extras.customPizzas)} />
      </div>
      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Box title="Fastest movers" sub="Most sold in this period.">
          <Bars fmt={num} rows={fast.map((p) => ({ label: p.name, value: p.qty, sub: rs(p.sales) }))} />
        </Box>
        <Box title="Slowest movers" sub="Least sold. Check if they need a push, a better photo, or a spot off the menu.">
          <ul className="divide-y divide-char-50 text-sm">
            {slow.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0"><b className="block truncate">{p.name}</b><span className="text-xs text-char-400">{p.category}{p.daysOnMenu != null && p.daysOnMenu < 30 ? ` · new (${p.daysOnMenu} days on menu)` : ""}</span></span>
                <span className="shrink-0 text-right tabular-nums"><b>{num(p.qty)}</b><span className="block text-xs text-char-400">{p.lastSold ? `last ${shortDate(p.lastSold)}` : "none this period"}</span></span>
              </li>
            ))}
          </ul>
        </Box>
        {r.compareRange && (
          <Box title="Growing and dropping" sub={`Number sold vs ${r.compareRange.label}.`}>
            <div className="grid [&>*]:min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-bold uppercase text-basil-600">▲ Growing</p>
                <ul className="space-y-1 text-sm">{up.length ? up.map(({ p, d }) => <li key={p.id} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><b className="shrink-0 tabular-nums">+{num(d)}</b></li>) : <li className="text-char-400">Nothing yet</li>}</ul>
              </div>
              <div>
                <p className="mb-1 text-xs font-bold uppercase text-tomato-700">▼ Dropping</p>
                <ul className="space-y-1 text-sm">{down.length ? down.map(({ p, d }) => <li key={p.id} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><b className="shrink-0 tabular-nums">{num(d)}</b></li>) : <li className="text-char-400">Nothing</li>}</ul>
              </div>
            </div>
          </Box>
        )}
        <Box title="Sales by menu section">
          <Bars fmt={rs} rows={r.categories.map((c) => ({ label: c.name, value: c.sales, sub: `${num(c.qty)} sold` }))} />
        </Box>
        <Box title="What matters most (A-B-C)" sub="Sorting items by how much of sales they bring.">
          <ul className="space-y-2 text-sm">
            <li><b>A · {abc("A")} items</b> bring 80% of sales. Never let these run out, and keep their quality spot on.</li>
            <li><b>B · {abc("B")} items</b> bring the next 15%. Good to promote.</li>
            <li><b>C · {abc("C")} items</b> bring the last 5%. Candidates to rework or drop.</li>
            <li className="text-char-400">{r.products.filter((p) => p.sales <= 0).length} menu items sold nothing in this period.</li>
          </ul>
        </Box>
        <Box title="Toppings people add" sub={`On ${num(r.extras.changed)} of ${num(r.extras.preset)} menu pizzas, customers changed the toppings.`}>
          <Bars fmt={num} rows={r.extras.added.slice(0, 8).map((x) => ({ label: `+ ${x.name}`, value: x.qty }))} empty="No extra toppings yet" />
          {r.extras.removed.length > 0 && (
            <p className="mt-3 text-xs text-char-500">Most often taken off: {r.extras.removed.slice(0, 5).map((x) => `${x.name} (${x.qty})`).join(", ")}</p>
          )}
        </Box>
      </div>
      <Tables tables={tables} skip={["Slowest movers", "Toppings people add", "Toppings people take off"]} />
    </div>
  );
}

function Customers({ r, tables }: { r: Report; tables: XTable[] }) {
  const c = r.customers;
  const k = r.kpis;
  const maxCohort = Math.max(0, ...c.cohorts.flatMap((h) => h.months.slice(1).map((v) => (v == null || !h.size ? 0 : v / h.size))));
  const segTone: Record<string, string> = { regulars: "border-basil", returning: "border-basil/60", new: "border-sky-400", cooling: "border-mustard", at_risk: "border-tomato", one_time: "border-char-200", lost: "border-char-300" };
  return (
    <div>
      <div className={grid4}>
        <Tile label="Customers who ordered" value={num(c.active)} sub={`${num(c.newCount)} new · ${num(c.returningCount)} returning`} delta={change(k.customers, r.prev?.customers)} />
        <Tile label="Ordered 2+ times" value={pct(share(c.repeatInRange, c.active))} sub={`${num(c.repeatInRange)} customers in this period`} />
        <Tile label="Typical time to come back" value={c.gapMedian != null ? days(Math.max(1, Math.round(c.gapMedian))) : "-"} sub={c.gapAvg != null ? `average ${days(Math.round(c.gapAvg))}` : undefined} />
        <Tile label="Orders without a phone" value={pct(share(k.anon, k.orders))} sub="walk-ins we can't follow up" />
      </div>

      <Box title="Customer groups" sub={`All ${num(c.base)} customers, by how recently and how often they order. ${num(c.marketing)} agreed to receive offers.`} className="mt-4">
        <div className="grid [&>*]:min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {c.segments.map((s) => (
            <div key={s.key} className={`rounded-xl border-l-4 bg-cream-100/60 p-3 ${segTone[s.key] ?? ""}`} style={{ background: "#faf8f5" }}>
              <p className="flex items-baseline justify-between gap-2"><b>{s.label}</b><span className="text-xl font-extrabold tabular-nums">{num(s.count)}</span></p>
              <p className="text-xs text-char-400">{s.rule}</p>
              <p className="mt-1.5 text-xs text-char-600">{s.action}</p>
              {s.count > 0 && <p className="mt-1 text-[11px] text-char-400">Spent {rs(s.spent)} · {s.avgOrders.toFixed(1)} orders each</p>}
            </div>
          ))}
        </div>
      </Box>

      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Box title="New and returning" sub="Share of known customers' spending in this period.">
          <Split label="New vs returning" fmt={rs} parts={[{ label: "Returning customers", value: c.returningSpend, color: BLUE }, { label: "New customers", value: c.newSpend, color: "#f47230" }]} />
        </Box>
        <Box title="How many times each customer ordered" sub="In this period.">
          <Bars fmt={num} rows={c.freq.map((x) => ({ label: x.label, value: x.customers, sub: pct(share(x.customers, c.active)) }))} />
        </Box>
        <Box title="How long until they come back" sub="Gap between a customer's order and their one before.">
          <Bars fmt={num} rows={c.gaps.map((g) => ({ label: g.label, value: g.count, sub: pct(share(g.count, c.gaps.reduce((a, x) => a + x.count, 0))) }))} />
        </Box>
        <Box title="Coming back month after month" sub="Of the customers whose first order was in each month, the share who ordered again 1, 2, 3… months later.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-separate border-spacing-[2px] text-xs">
              <thead><tr className="text-char-400"><th className="text-left">First order</th><th className="text-right">People</th>{[1, 2, 3, 4, 5].map((m) => <th key={m}>+{m} mo</th>)}</tr></thead>
              <tbody>
                {c.cohorts.map((h) => (
                  <tr key={h.cohort}>
                    <td className="whitespace-nowrap font-bold">{monthLabel(h.cohort)}</td>
                    <td className="text-right tabular-nums">{num(h.size)}</td>
                    {h.months.slice(1).map((v, i) => (
                      <ShadeCell key={i} v={v == null || !h.size ? null : v / h.size} max={maxCohort}>{v == null || !h.size ? "" : pct(v / h.size)}</ShadeCell>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Box>
        <Box title="What new customers try first">
          <Bars fmt={num} rows={c.firstItems.map((x) => ({ label: x.name, value: x.qty }))} />
        </Box>
        <Box title="What returning customers order again">
          <Bars fmt={num} rows={c.repeatItems.map((x) => ({ label: x.name, value: x.qty }))} />
        </Box>
        <Box title="Reviews" sub={r.reviews.count ? `${num(r.reviews.count)} reviews in this period` : "No reviews in this period"}>
          {r.reviews.count > 0 && (
            <>
              <p className="text-3xl font-extrabold">{r.reviews.avg?.toFixed(1)} <span className="text-base font-bold text-mustard">★</span><span className="text-sm font-normal text-char-400"> out of 5</span></p>
              <div className="mt-2">
                <Bars fmt={num} color="#f2a600" max={Math.max(...r.reviews.dist)} rows={[5, 4, 3, 2, 1].map((s) => ({ label: `${s} ★`, value: r.reviews.dist[s - 1], sub: pct(share(r.reviews.dist[s - 1], r.reviews.count)) }))} />
              </div>
              {r.reviews.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.reviews.tags.map((t) => <span key={t.tag} className={`rounded-full px-2.5 py-1 text-xs font-bold ${t.good ? "bg-basil/10 text-basil-600" : "bg-tomato-50 text-tomato-700"}`}>{t.good ? "👍" : "👎"} {t.tag} · {t.count}</span>)}
                </div>
              )}
            </>
          )}
        </Box>
        <Box title="Comments" sub="Lowest ratings first, so problems are easy to spot.">
          {r.reviews.comments.length === 0 ? <p className="text-sm text-char-400">No written comments</p> : (
            <ul className="max-h-80 space-y-2 overflow-y-auto text-sm">
              {r.reviews.comments.map((x, i) => (
                <li key={i} className="rounded-lg bg-char-50/70 p-2.5"><span className="font-bold text-mustard">{"★".repeat(x.rating)}</span><span className="text-char-200">{"★".repeat(5 - x.rating)}</span> <span className="text-xs text-char-400">{x.name ?? "Customer"} · {shortDate(x.date)}</span><p className="mt-0.5">{x.comment}</p></li>
              ))}
            </ul>
          )}
        </Box>
      </div>
      <Tables tables={tables} skip={["Customer groups (whole customer base)", "Coming back month after month", "What new customers try first", "What returning customers order again", "Reviews", "Comments (lowest ratings first)", "What reviewers said (quick tags)"]} />
    </div>
  );
}

function Stock({ r, tables }: { r: Report; tables: XTable[] }) {
  const inv = r.inventory;
  const value = inv.reduce((s, i) => s + i.valueNow, 0);
  const used = inv.reduce((s, i) => s + i.usedValue, 0);
  const waste = inv.reduce((s, i) => s + i.wasteValue, 0);
  const bought = r.purchases.reduce((s, x) => s + x.total, 0);
  const urgent = inv.filter((i) => (i.lowStock > 0 && i.stockNow <= i.lowStock) || (i.coverDays != null && i.coverDays <= 3)).sort((a, b) => (a.coverDays ?? 999) - (b.coverDays ?? 999));
  const slow = inv.filter((i) => (i.speed === "slow" || i.speed === "idle") && i.valueNow > 0).sort((a, b) => b.valueNow - a.valueNow).slice(0, 8);
  return (
    <div>
      <div className={grid4}>
        <Tile label="Stock value now" value={rs(value)} sub="at cost price" />
        <Tile label="Used in this period" value={rs(used)} sub="at cost" />
        <Tile label="Bought" value={rs(bought)} sub={`${num(r.purchases.length)} supplier bills`} />
        <Tile label="Thrown away" value={rs(waste)} sub={`${pct(share(waste, used), 1)} of what was used`} />
      </div>
      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Box title="Order soon" sub="Below the low-stock level, or about 3 days or less left at this period's pace.">
          {urgent.length === 0 ? <p className="text-sm text-basil-600">All good. Nothing is running low. ✓</p> : (
            <ul className="divide-y divide-char-50 text-sm">
              {urgent.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0"><b className="block truncate">⚠️ {i.name}</b><span className="text-xs text-char-400">{i.supplier ?? "No supplier set"}</span></span>
                  <span className="shrink-0 text-right tabular-nums"><b>{num(Math.max(0, i.stockNow))} {i.unit}</b><span className="block text-xs text-char-400">{i.coverDays != null ? `~${Math.floor(i.coverDays)} days left` : "not used lately"}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Box>
        <Box title="Most used" sub="Ingredients and packaging used in this period, at cost.">
          <Bars fmt={rs} rows={[...inv].sort((a, b) => b.usedValue - a.usedValue).slice(0, 8).map((i) => ({ label: i.name, value: i.usedValue, sub: `${num(i.used)} ${i.unit}` }))} />
        </Box>
        <Box title="Slow moving" sub="Money sitting on the shelf: 45+ days of stock at this pace, or not used at all.">
          {slow.length === 0 ? <p className="text-sm text-char-400">Nothing is sitting still.</p> : (
            <Bars fmt={rs} rows={slow.map((i) => ({ label: i.name, value: i.valueNow, sub: i.coverDays != null ? `${Math.round(i.coverDays)} days` : "not used" }))} />
          )}
        </Box>
        <Box title="Wastage" sub={`${num(r.wasteList.length)} entries in this period.`}>
          <Bars fmt={rs} rows={[...inv].filter((i) => i.wasteValue > 0).sort((a, b) => b.wasteValue - a.wasteValue).slice(0, 8).map((i) => ({ label: i.name, value: i.wasteValue, sub: `${num(i.wasted)} ${i.unit}` }))} empty="Nothing thrown away 👌" />
        </Box>
      </div>
      <Tables tables={tables} />
    </div>
  );
}

function Team({ r, tables }: { r: Report; tables: XTable[] }) {
  const t = r.timing;
  const diff = r.shifts.reduce((s, x) => s + (x.diff ?? 0), 0);
  const riders = r.staff.filter((s) => s.deliveries > 0);
  const takers = r.staff.filter((s) => s.orders > 0);
  return (
    <div>
      <div className={grid4}>
        <Tile label="Kitchen time" value={mins(t.prepAvg)} sub={t.ontimeShare != null ? `${pct(t.ontimeShare)} within ${t.target} min` : undefined} />
        <Tile label="Online orders accepted in" value={mins(t.acceptAvg)} sub="average wait" />
        <Tile label="Rider: pick-up to door" value={mins(t.rideAvg)} sub={t.deliveryTotalAvg != null ? `order to door ${mins(t.deliveryTotalAvg)}` : undefined} />
        <Tile label="Cash drawer" value={`${diff < 0 ? "−" : diff > 0 ? "+" : ""}${rs(Math.abs(diff))}`} sub={diff === 0 ? "matched on every shift" : diff < 0 ? "short in total" : "over in total"} />
      </div>
      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Box title="Who took the orders" sub="Sales after discounts. Website, QR and app orders come in without a cashier.">
          <Bars fmt={rs} rows={takers.sort((a, b) => b.sales - a.sales).map((s) => ({ label: s.name, value: s.sales, sub: `${num(s.orders)} orders` }))} />
        </Box>
        <Box title="Deliveries by our riders">
          <Bars fmt={num} rows={riders.map((s) => ({ label: s.name, value: s.deliveries, sub: s.deliveryMins != null ? `~${Math.round(s.deliveryMins)} min ride` : "" }))} empty="No deliveries by our own riders" />
        </Box>
      </div>
      <Box title="Kitchen minutes by hour" sub={`From accepted to ready. Target: ${t.target} minutes.`} className="mt-4">
        <Columns label="Kitchen minutes by hour" fmt={(n) => `${n.toFixed(1)} min`} data={t.hours.filter((h) => h.n > 0).map((h) => ({ x: String(h.h), label: hourLabel(h.h), y: h.prep ?? 0, sub: `${num(h.n)} orders · ${pct(share(h.ontime, h.n))} on time` }))} />
      </Box>
      <Tables tables={tables} skip={["Kitchen speed by hour"]} />
    </div>
  );
}

function Giving({ r, tables }: { r: Report; tables: XTable[] }) {
  const k = r.kpis;
  const roy = r.balances.find((b) => b.key === "ROYALTY");
  const cha = r.balances.find((b) => b.key === "CHARITY");
  return (
    <div>
      <div className={grid4}>
        <Tile label="Royalty this period" value={rs(k.royalty)} sub={`${rs(r.payoutsInRange.ROYALTY ?? 0)} paid in this period`} delta={change(k.royalty, r.prev?.royalty)} />
        <Tile label="Royalty still owed" value={rs(roy?.balance ?? 0)} sub="all time, today" />
        <Tile label="Charity this period" value={rs(k.charity)} sub={`${rs(r.payoutsInRange.CHARITY ?? 0)} donated in this period`} delta={change(k.charity, r.prev?.charity)} />
        <Tile label="Charity still to give" value={rs(cha?.balance ?? 0)} sub="all time, today" />
      </div>
      <div className="mt-4 grid [&>*]:min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Box title="Charity by what was sold" sub={r.charityCause ? `Goes to: ${r.charityCause}` : "Rs 50 / 75 / 100 per 1, 2 and 4-person pizza; Rs 20 per juice and sub; 3.8% on the rest."}>
          <Bars fmt={rs} color="#f2a600" rows={r.giving.filter((g) => g.charity > 0).sort((a, b) => b.charity - a.charity).map((g) => ({ label: g.group, value: g.charity, sub: `${num(g.qty)} sold` }))} />
        </Box>
        <Box title="Royalty by what was sold">
          <Bars fmt={rs} color="#1baf7a" rows={r.giving.filter((g) => g.royalty > 0).sort((a, b) => b.royalty - a.royalty).map((g) => ({ label: g.group, value: g.royalty, sub: `${num(g.qty)} sold` }))} empty="No royalty in this period" />
        </Box>
      </div>
      <Tables tables={tables} />
    </div>
  );
}
