"use client";
// Small, quiet charts for the owner reports. One hue (blue) for single-series bars, a one-hue
// ramp for heat maps, and the money-sector colours for "where the money went".
import { useEffect, useRef, useState } from "react";
import { DOW, hourLabel } from "@/lib/reportTypes";

export const BLUE = "#257de0";
const RAMP = ["#eef5fd", "#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];

/** Stat tile: label, value, and an optional change vs the comparison period */
export function Tile({ label, value, sub, delta, upIsGood = true, hint }: { label: string; value: React.ReactNode; sub?: React.ReactNode; delta?: { up: boolean; text: string } | null; upIsGood?: boolean; hint?: string }) {
  const good = delta ? (delta.up === upIsGood || delta.text === "new") : null;
  return (
    <div className="card p-3.5" title={hint}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-char-400">{label}</p>
      <p className="mt-1 text-xl font-extrabold leading-tight text-char sm:text-2xl">{value}</p>
      {(sub || delta) && (
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-char-400">
          {delta && <span className={`font-bold ${good ? "text-basil-600" : "text-tomato-700"}`}>{delta.text}</span>}
          {sub && <span>{sub}</span>}
        </p>
      )}
    </div>
  );
}

/** Ranked bars: a name, a thin bar and a figure per row (bars all start at the same place) */
export function Bars({ rows, fmt, color = BLUE, max: maxIn, empty = "Nothing to show yet" }: { rows: { label: string; value: number; sub?: string; right?: string }[]; fmt: (n: number) => string; color?: string; max?: number; empty?: string }) {
  const max = maxIn ?? Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-char-400">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={i}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-bold text-char-600">{r.label}</span>
            <span className="shrink-0 tabular-nums font-bold">{r.right ?? fmt(r.value)}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-2 flex-1 rounded-full bg-char-50">
              {r.value > 0 && max > 0 && <div className="h-2 rounded-full" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, background: color }} />}
            </div>
            {r.sub && <span className="w-24 shrink-0 text-right text-[11px] text-char-400">{r.sub}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One whole split into parts: a tall segmented bar with a legend underneath */
export function Split({ parts, fmt, label }: { parts: { label: string; value: number; color: string; dark?: boolean }[]; fmt: (n: number) => string; label: string }) {
  const shown = parts.filter((p) => p.value > 0);
  const total = shown.reduce((s, p) => s + p.value, 0);
  if (!total) return <p className="text-sm text-char-400">Nothing to show yet</p>;
  return (
    <div>
      <div className="flex h-7 gap-[2px] overflow-hidden rounded" role="img" aria-label={`${label}: ${shown.map((p) => `${p.label} ${fmt(p.value)}`).join(", ")}`}>
        {shown.map((p) => {
          const w = (p.value / total) * 100;
          return (
            <div key={p.label} title={`${p.label}: ${fmt(p.value)} (${w.toFixed(0)}%)`} className="flex min-w-[3px] items-center overflow-hidden rounded-[4px] px-1.5 text-[11px] font-bold" style={{ width: `${w}%`, background: p.color, color: p.dark ? "#0b0b0b" : "#fff" }}>
              {w >= 9 ? `${Math.round(w)}%` : ""}
            </div>
          );
        })}
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {shown.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color }} /><span>{p.label}</span></span>
            <span className="shrink-0 tabular-nums font-bold">{fmt(p.value)} <span className="font-normal text-char-400">· {((p.value / total) * 100).toFixed(0)}%</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Day of week × hour of day, darker = busier */
export function HeatMap({ cells, fmt }: { cells: { d: number; h: number; n: number; v: number }[]; fmt: (n: number) => string }) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const hours = cells.length ? [...new Set(cells.map((c) => c.h))].sort((a, b) => a - b) : [];
  if (!hours.length) return <p className="text-sm text-char-400">No orders yet</p>;
  const lo = hours[0];
  const hi = hours[hours.length - 1];
  const span = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const get = (d: number, h: number) => cells.find((c) => c.d === d && c.h === h);
  const max = Math.max(...cells.map((c) => c.n));
  const step = (n: number) => (n <= 0 ? -1 : Math.min(RAMP.length - 1, Math.floor((n / max) * (RAMP.length - 1) + 0.5)));
  const order = [1, 2, 3, 4, 5, 6, 0];
  const cur = hover ? get(hover.d, hover.h) : null;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-xs text-char-400">
        <span>{hover ? <span className="font-bold text-char">{DOW[hover.d]} {hourLabel(hover.h)}–{hourLabel((hover.h + 1) % 24)}: {cur?.n ?? 0} orders · {fmt(cur?.v ?? 0)}</span> : "Tap or hover a square for the numbers"}</span>
        <button onClick={() => setTable((t) => !t)} className="shrink-0 font-bold underline">{table ? "Show chart" : "Table"}</button>
      </div>
      {table ? (
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-xs tabular-nums">
            <thead><tr className="text-char-400"><th className="py-1 text-left">Hour</th>{order.map((d) => <th key={d} className="px-1 text-right">{DOW[d]}</th>)}</tr></thead>
            <tbody>
              {span.map((h) => (
                <tr key={h} className="border-t border-char-50"><td className="py-1">{hourLabel(h)}</td>{order.map((d) => <td key={d} className="px-1 text-right">{get(d, h)?.n ?? 0}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="grid min-w-[520px] gap-[2px]" style={{ gridTemplateColumns: `36px repeat(${span.length}, minmax(0, 1fr))` }} onMouseLeave={() => setHover(null)}>
            <span />
            {span.map((h) => <span key={h} className="pb-1 text-center text-[10px] text-char-400">{h % 2 === lo % 2 ? hourLabel(h) : ""}</span>)}
            {order.map((d) => [
              <span key={`l${d}`} className="self-center text-[11px] font-bold text-char-400">{DOW[d]}</span>,
              ...span.map((h) => {
                const c = get(d, h);
                const s = step(c?.n ?? 0);
                return (
                  <button
                    key={`${d}-${h}`}
                    aria-label={`${DOW[d]} ${hourLabel(h)}: ${c?.n ?? 0} orders`}
                    onMouseEnter={() => setHover({ d, h })}
                    onFocus={() => setHover({ d, h })}
                    onClick={() => setHover({ d, h })}
                    className={`h-6 rounded-[3px] ${hover?.d === d && hover?.h === h ? "ring-2 ring-char" : ""}`}
                    style={{ background: s < 0 ? "#f3f3f3" : RAMP[s] }}
                  />
                );
              }),
            ])}
          </div>
          <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-char-400">
            Fewer {RAMP.map((c) => <span key={c} className="h-2.5 w-4 rounded-sm" style={{ background: c }} />)} More orders
          </div>
        </div>
      )}
    </div>
  );
}

/** Small table where each number cell is shaded by its value (cohorts) */
export function ShadeCell({ v, max, children }: { v: number | null; max: number; children: React.ReactNode }) {
  if (v == null) return <td className="bg-white text-center text-char-200">·</td>;
  const s = max > 0 ? Math.min(RAMP.length - 1, Math.floor((v / max) * (RAMP.length - 1) + 0.5)) : 0;
  return (
    <td className="text-center tabular-nums" style={{ background: RAMP[s], color: s >= 4 ? "#fff" : "#191919" }}>
      {children}
    </td>
  );
}

/** Columns over time; one series, with an optional table view */
export function Columns({ data, fmt, label }: { data: { x: string; label: string; y: number; sub?: string }[]; fmt: (n: number) => string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [table]);
  const H = 220, L = 46, B = 26, T = 12;
  const rawMax = Math.max(0, ...data.map((d) => d.y));
  const p = rawMax > 0 ? Math.pow(10, Math.floor(Math.log10(rawMax))) : 1;
  const max = rawMax > 0 ? Math.ceil(rawMax / p / 2) * 2 * p : 1;
  const slot = (W - L) / Math.max(1, data.length);
  const bw = Math.min(24, Math.max(2, slot - 2));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(Math.round(n)));
  const every = Math.ceil(data.length / Math.max(3, Math.floor(W / 80)));
  if (table)
    return (
      <div>
        <button onClick={() => setTable(false)} className="mb-2 text-xs font-bold text-char-400 underline">Show chart</button>
        <div className="max-h-72 overflow-y-auto text-sm">
          {data.map((d) => (
            <div key={d.x} className="flex justify-between border-b border-char-50 py-1 tabular-nums"><span>{d.label}</span><span><b>{fmt(d.y)}</b>{d.sub && <span className="text-char-400"> · {d.sub}</span>}</span></div>
          ))}
        </div>
      </div>
    );
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setTable(true)} className="absolute right-0 top-0 z-10 text-xs font-bold text-char-400 underline">Table</button>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="#e7e7e7" strokeWidth={1} />
            <text x={L - 6} y={y(max * f) + 4} textAnchor="end" fontSize={11} fill="#666">{short(max * f)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const h = Math.max(0, H - B - y(d.y));
          const cx = L + i * slot + slot / 2;
          const x = cx - bw / 2;
          const r = Math.min(4, bw / 2, h);
          return (
            <g key={d.x} onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)}>
              <rect x={L + i * slot} y={T} width={slot} height={H - T - B} fill="transparent" />
              {h > 0 && <path d={`M${x},${H - B} V${H - B - h + r} q0,-${r} ${r},-${r} H${x + bw - r} q${r},0 ${r},${r} V${H - B} Z`} fill={BLUE} opacity={hover == null || hover === i ? 1 : 0.4} />}
              {(i % every === 0 || i === data.length - 1) && (data.length - 1 - i >= every / 2 || i === data.length - 1) && (
                <text x={Math.min(cx, W - 2)} y={H - 8} textAnchor={cx > W - 24 ? "end" : "middle"} fontSize={11} fill="#666">{d.label}</text>
              )}
            </g>
          );
        })}
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="#c2c2c2" />
      </svg>
      {hover != null && data[hover] && (
        <div className="pointer-events-none absolute top-6 rounded-lg bg-char px-3 py-2 text-xs text-cream shadow-lg" style={{ left: `min(calc(${((L + hover * slot + slot) / W) * 100}% + 6px), calc(100% - 160px))` }}>
          <p className="font-bold">{data[hover].label}</p>
          <p>{fmt(data[hover].y)}</p>
          {data[hover].sub && <p className="text-cream/70">{data[hover].sub}</p>}
        </div>
      )}
    </div>
  );
}
