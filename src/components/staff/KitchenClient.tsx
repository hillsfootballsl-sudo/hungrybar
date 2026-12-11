"use client";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PizzaArt } from "@/components/PizzaArt";
import { SopPopup, type SopPopupItem } from "@/components/sop/SopPopup";
import { lineBuild, type KitchenStep } from "@/lib/build";
import { buildImageURL, buildSpec } from "@/lib/buildPaint";
import { type ItemRoute, type KitchenSection, type SecState, sectionState, sectionsIn } from "@/lib/kot";
import type { Ticket } from "@/lib/orderView";
import type { SopBook } from "@/lib/sop";
import type { CartLine, Catalog } from "@/lib/types";
import { beep, elapsed, ring, SoundBanner, useSoundUnlock, useWakeLock } from "./ui";

type KTicket = Ticket & { routes: Record<string, ItemRoute[]> };
const ALL = "all";
const SAVED = "hb_kitchen_section";

const STATE_CHIP: Record<SecState, string> = { new: "bg-white/10 text-cream/80", doing: "bg-mustard text-char", ready: "bg-basil text-white" };
const STATE_ICON: Record<SecState, string> = { new: "⏳", doing: "🔥", ready: "✅" };

const FLAG: Record<string, { label: string; cls: string }> = {
  extra: { label: "EXTRA", cls: "bg-mustard text-char" },
  no: { label: "NO", cls: "bg-tomato text-white" },
  less: { label: "LESS", cls: "bg-sky-400 text-char" },
  swap: { label: "CHANGED", cls: "bg-fuchsia-400 text-char" },
};

/** Making steps, one per line, changes in colour so nobody misses them */
function Steps({ steps }: { steps: KitchenStep[] }) {
  return (
    <ol className="mt-1.5 space-y-1 rounded-lg bg-black/30 p-2">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-2 text-[15px] leading-snug">
          <span className="w-14 shrink-0 pt-0.5 text-[11px] font-bold uppercase tracking-wide text-cream/45">{s.step}</span>
          <span className={`min-w-0 flex-1 font-semibold ${s.flag === "no" ? "text-tomato-300 line-through decoration-2" : ""}`}>
            {s.flag && <span className={`mr-1.5 inline-block rounded px-1.5 text-[11px] font-extrabold no-underline ${FLAG[s.flag].cls}`}>{FLAG[s.flag].label}</span>}
            {(s.flag === "no" ? s.text.replace(/^NO /, "") : s.text).replace(/(\d) (g|ml|pcs?)\b/g, "$1\u00a0$2")}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Drawn picture of a built juice / sub / sandwich */
function BuildThumb({ catalog, line }: { catalog: Catalog; line: CartLine }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const p = catalog.products.find((x) => x.id === line.productId);
    if (!p?.build) return;
    const t = setTimeout(() => setSrc(buildImageURL(buildSpec(catalog, p, lineBuild(p, line)), 160)), 0);
    return () => clearTimeout(t);
  }, [catalog, line]);
  return src ? <img src={src} alt="" className="h-14 w-14 shrink-0 object-contain" /> : <span className="w-14 shrink-0" />;
}

export function KitchenClient({ catalog, book, staffName }: { catalog: Catalog; book: SopBook; staffName: string }) {
  const [orders, setOrders] = useState<KTicket[]>([]);
  const [sections, setSections] = useState<KitchenSection[]>([]);
  const [section, setSection] = useState<string>(ALL);
  const [now, setNow] = useState(Date.now());
  const [sound, setSound] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [howTo, setHowTo] = useState<SopPopupItem | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const soundOn = useSoundUnlock();
  useWakeLock();

  // each tablet remembers its section; ?s=pizza in the address picks one too
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("s");
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(SAVED);
    } catch {}
    if (q || saved) setSection(q || saved || ALL);
  }, []);
  const choose = (id: string) => {
    setSection(id);
    seen.current = null; // don't ring for everything already waiting in the new section
    try {
      localStorage.setItem(SAVED, id);
    } catch {}
    const u = new URL(window.location.href);
    if (id === ALL) u.searchParams.delete("s");
    else u.searchParams.set("s", id);
    window.history.replaceState(null, "", u);
  };

  const mine = useCallback((o: KTicket) => section === ALL || sectionsIn(o).includes(section), [section]);

  const load = useCallback(async () => {
    const r = await fetch("/api/staff/orders?scope=kitchen");
    if (r.status === 401) return (window.location.href = `/staff/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    if (!r.ok) return;
    const j = (await r.json()) as { orders: KTicket[]; sections: KitchenSection[] };
    setOrders(j.orders);
    setSections(j.sections ?? []);
    // ring for new orders that have something for this screen
    const ids = new Set(j.orders.filter((o) => mine(o) && (section === ALL ? o.status === "CONFIRMED" : sectionState(o, section) === "new" && o.status !== "READY")).map((o) => o.id));
    if (seen.current && sound && [...ids].some((id) => !seen.current!.has(id))) ring();
    seen.current = ids;
  }, [sound, section, mine]);
  useEffect(() => {
    void load();
    const t = setInterval(load, 4000);
    const c = setInterval(() => setNow(Date.now()), 15000);
    return () => {
      clearInterval(t);
      clearInterval(c);
    };
  }, [load]);

  // a saved section that no longer exists (renamed in settings) falls back to everything
  useEffect(() => {
    if (sections.length && section !== ALL && !sections.some((s) => s.id === section)) choose(ALL);
  }, [sections]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = async (o: KTicket, body: object, optimistic: (x: KTicket) => KTicket) => {
    setErr(null);
    setOrders((os) => os.map((x) => (x.id === o.id ? optimistic(x) : x)));
    const r = await fetch(`/api/staff/orders/${o.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) setErr(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't save that. Try again");
    void load();
  };
  const move = (o: KTicket, status: Ticket["status"]) => post(o, { status }, (x) => ({ ...x, status }));
  const mark = (o: KTicket, action: "start" | "ready" | "undo") =>
    post(o, { section: { id: section, action } }, (x) => {
      const k = { ...x.kitchen };
      const t = new Date().toISOString();
      if (action === "undo") k[section] = k[section]?.ready ? { start: k[section]?.start } : {};
      else k[section] = { start: k[section]?.start ?? t, ...(action === "ready" ? { ready: t } : {}) };
      return { ...x, kitchen: k };
    });

  const later = (o: KTicket) => o.scheduledFor && new Date(o.scheduledFor).getTime() - now > 40 * 60000;
  const name = (id: string) => sections.find((s) => s.id === id)?.name ?? id;
  const list = orders.filter(mine);
  const cols = useMemo(() => {
    if (section === ALL)
      return [
        { id: "new", title: "New", color: "bg-tomato", list: list.filter((o) => o.status === "CONFIRMED" && !later(o)) },
        { id: "doing", title: "Making", color: "bg-mustard text-char", list: list.filter((o) => o.status === "PREPARING") },
        { id: "ready", title: "Ready / pickup", color: "bg-basil", list: list.filter((o) => o.status === "READY").slice(-12) },
      ];
    const st = (o: KTicket) => sectionState(o, section);
    const readyAt = (o: KTicket) => o.kitchen?.[section]?.ready ?? o.readyAt ?? "";
    return [
      { id: "new", title: "New", color: "bg-tomato", list: list.filter((o) => st(o) === "new" && !later(o)) },
      { id: "doing", title: "Making", color: "bg-mustard text-char", list: list.filter((o) => st(o) === "doing") },
      { id: "ready", title: "Done", color: "bg-basil", list: list.filter((o) => st(o) === "ready").sort((a, b) => readyAt(a).localeCompare(readyAt(b))).slice(-12) },
    ];
  }, [list, section, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const scheduled = list.filter((o) => (section === ALL ? o.status === "CONFIRMED" : sectionState(o, section) === "new") && later(o));
  const multi = sections.length > 1;

  return (
    <div className="flex h-[100dvh] flex-col bg-char-800 text-cream">
      {sound && <SoundBanner on={soundOn} />}
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 px-4 py-2">
        <a href="/staff" className="flex shrink-0 items-center gap-1.5 rounded-lg py-1 pr-2 hover:bg-white/10" title="Staff app home" aria-label="Staff app home">
          <Image src="/brand/logo.png" alt="" width={40} height={40} />
          <span className="text-lg leading-none" aria-hidden>⌂</span>
        </a>
        <span className="font-display text-xl uppercase">{section === ALL ? "Kitchen" : name(section)}</span>
        <span className="text-sm text-cream/50">{staffName}</span>
        {scheduled.length > 0 && <span className="rounded-lg bg-white/10 px-3 py-1 text-sm">⏰ {scheduled.length} scheduled later</span>}
        <div className="ml-auto flex items-center gap-2">
          <a href={`/kitchen/sop${section !== ALL ? `?s=${encodeURIComponent(section)}` : ""}`} className="rounded-lg bg-cream px-3 py-2 text-sm font-bold text-char">📖 Recipes</a>
          <button onClick={() => { setSound((s) => !s); beep(1); }} className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold">{sound ? "🔔 Sound on" : "🔕 Muted"}</button>
          <button onClick={() => document.documentElement.requestFullscreen?.()} className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold" aria-label="Full screen">⛶</button>
        </div>
        {multi && (
          <nav aria-label="Kitchen section" className="no-scrollbar -mx-1 flex w-full gap-1.5 overflow-x-auto px-1">
            {[{ id: ALL, name: "All sections" }, ...sections].map((s) => (
              <button
                key={s.id}
                onClick={() => choose(s.id)}
                aria-pressed={section === s.id}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-bold transition ${section === s.id ? "bg-cream text-char" : "bg-white/10 text-cream/80 hover:bg-white/15"}`}
              >
                {s.name}
                {s.id !== ALL && <span className="ml-1.5 opacity-60">{orders.filter((o) => sectionsIn(o).includes(s.id) && sectionState(o, s.id) !== "ready").length || ""}</span>}
              </button>
            ))}
          </nav>
        )}
      </header>
      {howTo && <SopPopup item={howTo} catalog={catalog} book={book} onClose={() => setHowTo(null)} />}
      {err && (
        <button onClick={() => setErr(null)} className="bg-tomato px-4 py-2 text-left text-sm font-bold">
          ⚠ {err}
        </button>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden p-3 md:grid-cols-3">
        {cols.map((c) => (
          <section key={c.id} className="flex min-h-0 flex-col rounded-2xl bg-white/5">
            <h2 className={`flex items-center justify-between rounded-t-2xl px-4 py-2 font-condensed text-2xl uppercase ${c.color}`}>
              {c.title} <span className="font-display">{c.list.length}</span>
            </h2>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
              {c.list.length === 0 && <p className="py-6 text-center text-sm text-cream/35">Nothing here</p>}
              {c.list.map((o) => {
                const mins = Math.floor((now - new Date(o.confirmedAt ?? o.createdAt).getTime()) / 60000);
                const urgency = c.id === "ready" ? "border-basil" : mins >= 20 ? "border-tomato animate-pulse" : mins >= 12 ? "border-mustard" : "border-white/20";
                const secs = sectionsIn(o);
                const items = o.items.flatMap((i) => {
                  const routes = o.routes?.[i.id] ?? [];
                  if (section === ALL) return [{ i, parts: undefined as string[] | undefined, where: routes.map((r) => r.section) }];
                  const r = routes.find((x) => x.section === section);
                  return r ? [{ i, parts: r.parts, where: [section] }] : [];
                });
                const elsewhere = section === ALL ? [] : secs.filter((x) => x !== section);
                return (
                  <article key={o.id} className={`rounded-xl border-4 bg-char p-3 ${urgency}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-display text-3xl leading-none">#{1000 + o.number}</p>
                        <p className="mt-1 text-sm font-bold uppercase tracking-wide text-mustard">
                          {o.type === "DINE_IN" ? (o.table ? `🍽️ Table ${o.table}` : "🍽️ Dine-in") : o.type === "DELIVERY" ? `🛵 ${o.channel === "UBER" ? "Uber" : o.channel === "PICKME" ? "PickMe" : "Delivery"}` : "🛍️ Takeaway"}
                        </p>
                      </div>
                      <span className="rounded-lg bg-white/10 px-2 py-1 font-display text-lg">{elapsed(o.confirmedAt ?? o.createdAt, now)}</span>
                    </div>
                    <ul className="mt-3 space-y-3">
                      {items.map(({ i, parts, where }) => {
                        const line = i.line as CartLine | null;
                        const built = !!line && i.kind === "ITEM" && !!catalog.products.find((x) => x.id === line.productId)?.build;
                        return (
                          <li key={i.id}>
                            <button
                              type="button"
                              onClick={() => setHowTo({ orderNo: String(1000 + o.number), name: i.name, quantity: i.quantity, note: i.note ?? null, line: line, parts })}
                              className="group flex w-full gap-2 rounded-lg text-left transition hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-mustard"
                              aria-label={`How to make ${i.name}`}
                            >
                            {i.kind === "PIZZA" && line ? (
                              <PizzaArt catalog={catalog} sizeId={line.sizeId} crustId={line.crustId} toppings={line.toppings ?? {}} board={false} animate={false} scaleBySize={false} className="h-14 w-14 shrink-0" />
                            ) : built && line ? (
                              <BuildThumb catalog={catalog} line={line} />
                            ) : (
                              <span className="w-14 shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-lg font-bold leading-tight">
                                <span className="text-tomato-300">{i.quantity}×</span> {i.name}
                                {section === ALL && multi && where.length > 0 && <span className="ml-2 align-middle text-[11px] font-bold uppercase text-cream/40">{where.map(name).join(" + ")}</span>}
                              </p>
                              {parts && <p className="text-sm font-bold text-mustard">Make: {parts.join(", ")}</p>}
                              {(i.sizeName || i.crustName) && !i.steps?.length && <p className="text-sm text-cream/70">{[i.sizeName, i.crustName].filter(Boolean).join(" · ")}</p>}
                              {i.steps?.length ? <Steps steps={i.steps} /> : !parts && i.summary && <p className="text-sm font-bold text-mustard">{i.summary}</p>}
                              {i.note && <p className="mt-1 rounded bg-tomato px-1.5 py-0.5 text-sm font-bold">⚠ {i.note}</p>}
                              <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold text-cream/70 group-hover:bg-cream group-hover:text-char">📖 How to make</span>
                            </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    {o.note && <p className="mt-2 rounded bg-white/10 p-2 text-sm">📝 {o.note}</p>}
                    {/* how the rest of the order is getting on */}
                    {multi && (section === ALL ? secs.length > 1 : elsewhere.length > 0) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-bold">
                        <span className="text-cream/45">{section === ALL ? "Sections:" : "Also at:"}</span>
                        {(section === ALL ? secs : elsewhere).map((x) => {
                          const st = sectionState(o, x);
                          return (
                            <span key={x} className={`rounded-full px-2 py-0.5 ${STATE_CHIP[st]}`}>
                              {STATE_ICON[st]} {name(x)}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    <div className="mt-3">
                      {section === ALL ? (
                        <>
                          {c.id === "new" && <button onClick={() => move(o, "PREPARING")} className="h-12 w-full rounded-xl bg-mustard font-bold text-char">🔥 Start</button>}
                          {c.id === "doing" && <button onClick={() => move(o, "READY")} className="h-12 w-full rounded-xl bg-basil font-bold">✅ Whole order ready</button>}
                          {c.id === "ready" && <p className="text-center text-sm text-cream/60">Waiting for {o.type === "DELIVERY" ? "rider" : "pickup"}</p>}
                        </>
                      ) : (
                        <>
                          {c.id === "new" && <button onClick={() => mark(o, "start")} className="h-12 w-full rounded-xl bg-mustard font-bold text-char">🔥 Start</button>}
                          {c.id === "doing" && <button onClick={() => mark(o, "ready")} className="h-12 w-full rounded-xl bg-basil font-bold">✅ {name(section)} done</button>}
                          {c.id === "ready" &&
                            (o.status === "READY" ? (
                              <p className="text-center text-sm text-cream/60">Order ready · waiting for {o.type === "DELIVERY" ? "rider" : "pickup"}</p>
                            ) : (
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm text-cream/60">Done here · waiting for {elsewhere.filter((x) => sectionState(o, x) !== "ready").map(name).join(", ") || "the counter"}</p>
                                <button onClick={() => mark(o, "undo")} className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold">Undo</button>
                              </div>
                            ))}
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
