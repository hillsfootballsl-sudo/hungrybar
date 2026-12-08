"use client";
import { useCallback, useEffect, useState } from "react";
import { type KitchenSettings, type KotRouting, MAIN, splitKot, withItems } from "@/lib/kot";
import type { Ticket } from "@/lib/orderView";
import {
  bluetoothSupported,
  connectBluetooth,
  getMode,
  getStationMode,
  MAIN_SLOT,
  onPrinterChange,
  type PrintMode,
  printerState,
  printOps,
  restoreBluetooth,
  setMode,
  setStationMode,
  type StationMode,
} from "@/lib/printer";
import { kotOps, type Op, receiptOps } from "@/lib/receipt";
import type { ReceiptTemplate, ShopSettings } from "@/lib/settings";

export interface PrintConfig {
  receipt: ReceiptTemplate;
  shop: ShopSettings;
  pointName: string;
  /** Kitchen sections. Without them every kitchen ticket goes to the main printer as one ticket. */
  kitchen?: KitchenSettings;
  routing?: KotRouting;
}

const NO_ROUTING: KotRouting = { category: {}, name: {}, reward: {}, customPizzaCategory: null };

interface SlotView {
  name: string | null;
  connected: boolean;
}
export interface StationView extends SlotView {
  id: string;
  title: string;
  mode: StationMode;
}

function readState(stations: KitchenSettings["stations"]) {
  return {
    ...printerState(MAIN_SLOT),
    mode: getMode() as PrintMode,
    stations: stations.map((s): StationView => ({ id: s.id, title: s.name, mode: getStationMode(s.id), ...printerState(s.id) })),
  };
}

export function usePrinter(cfg: PrintConfig, toast: (msg: string, bad?: boolean) => void) {
  const kitchen = cfg.kitchen;
  const split = !!kitchen?.splitKot && (kitchen?.stations.length ?? 0) > 0;
  const stations = split ? kitchen!.stations : [];
  const stationKey = stations.map((s) => `${s.id}:${s.name}`).join("|");

  const [state, setState] = useState(() => ({ name: null as string | null, connected: false, mode: "bluetooth" as PrintMode, stations: [] as StationView[] }));
  useEffect(() => {
    const upd = () => setState(readState(stations));
    upd();
    const off = onPrinterChange(upd);
    return () => {
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationKey]);

  // Quietly reconnect to the printers this tablet used before (where Chrome allows it)
  useEffect(() => {
    if (!bluetoothSupported()) return;
    if (getMode() === "bluetooth") void restoreBluetooth(MAIN_SLOT);
    for (const s of stations) if (getStationMode(s.id) === "bluetooth") void restoreBluetooth(s.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationKey]);

  // true when it printed, false when the printer failed (already shown as a toast)
  const run = useCallback(
    async (fn: () => Promise<void>): Promise<boolean> => {
      try {
        await fn();
        return true;
      } catch (e) {
        toast(`Printer: ${(e as Error).message}`, true);
        return false;
      }
    },
    [toast],
  );

  const paper = { paperWidth: cfg.receipt.paperWidth, logoWidth: 0 };

  const printReceipt = useCallback(
    (t: Ticket, opts: { drawer?: boolean } = {}) =>
      run(() =>
        printOps(receiptOps(t, cfg.receipt, cfg.shop, { pointName: cfg.pointName, openDrawer: opts.drawer }), {
          paperWidth: cfg.receipt.paperWidth,
          logoWidth: cfg.receipt.logoWidth,
          copies: cfg.receipt.copies,
        }),
      ),
    [cfg, run],
  );

  /**
   * Kitchen tickets. With sections on, each section's items go to that section's printer;
   * everything else (and sections set to "main printer") prints on the receipt printer.
   * If a section's own printer fails, its ticket is printed on the main printer instead.
   */
  const kotJob = useCallback(
    // extraMain: more tickets for the main printer (the receipt), sent with the main KOT as ONE job,
    // so RawBT / the print dialog opens once instead of twice
    async (t: Ticket, extraMain: Op[] = []) => {
        const groups = splitKot(t, kitchen ?? { splitKot: false, mainName: "Kitchen", stations: [] }, cfg.routing ?? NO_ROUTING);
        if (!groups.length && !extraMain.length) return;
        const titles = groups.map((g) => g.title);
        const plan = groups.map((g) => {
          const others = groups.length > 1 ? titles.filter((x) => x !== g.title) : [];
          const order = withItems(t, g.items);
          return {
            g,
            mode: (g.key === MAIN ? "main" : getStationMode(g.key)) as StationMode,
            ops: kotOps(order, { title: g.title, others }),
            offline: () => kotOps(order, { title: g.title, others, banner: `${g.title} printer offline` }),
          };
        });
        const repeat = (ops: Op[], n: number) => Array.from({ length: Math.max(1, n) }, () => ops).flat();

        // Own Bluetooth printers print at the same time as the main one; print dialogs one after another
        const own = plan.filter((p) => p.mode === "bluetooth");
        const ownRun = Promise.allSettled(own.map((p) => printOps(p.ops, { ...paper, copies: p.g.copies }, p.g.key)));
        const failed: typeof plan = [];
        let mainError: Error | null = null;
        const onMain = [...plan.filter((p) => p.mode === "main").flatMap((p) => repeat(p.ops, p.g.copies)), ...extraMain];
        if (onMain.length) await printOps(onMain, extraMain.length ? { ...paper, logoWidth: cfg.receipt.logoWidth } : paper).catch((e: Error) => void (mainError = e));
        for (const p of plan.filter((x) => x.mode === "browser")) await printOps(p.ops, { ...paper, copies: p.g.copies }, p.g.key).catch(() => failed.push(p));
        (await ownRun).forEach((r, i) => r.status === "rejected" && failed.push(own[i]));

        if (failed.length) {
          const names = failed.map((p) => p.g.title).join(", ");
          const back = failed.flatMap((p) => p.offline());
          const ok = await printOps(back, paper).then(
            () => true,
            () => false,
          );
          toast(ok ? `${names} printer not reachable: printed on the main printer instead` : `${names} printer not reachable and the main printer failed too`, true);
        }
        if (mainError) throw mainError;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cfg, toast],
  );
  const printKot = useCallback((t: Ticket) => run(() => kotJob(t)), [run, kotJob]);
  /** Kitchen tickets + the customer receipt in one go (accepted online orders) */
  const printOrder = useCallback(
    (t: Ticket) => {
      const r = receiptOps(t, cfg.receipt, cfg.shop, { pointName: cfg.pointName });
      return run(() => kotJob(t, Array.from({ length: Math.max(1, cfg.receipt.copies) }, () => r).flat()));
    },
    [cfg, run, kotJob],
  );

  const connect = useCallback(
    (slot: string = MAIN_SLOT) =>
      run(async () => {
        const name = await connectBluetooth(slot);
        toast(`Connected to ${name}`);
      }),
    [run, toast],
  );

  /** Small test ticket on one printer */
  const testSlot = useCallback(
    (slot: string, title: string) =>
      run(async () => {
        const ops: Op[] = [
          { t: "text", text: title.toUpperCase(), align: "center", bold: true, invert: true, size: 2 },
          { t: "text", text: "Test ticket", align: "center", bold: true },
          { t: "text", text: new Date().toLocaleString("en-GB", { timeZone: "Asia/Colombo" }), align: "center" },
          { t: "feed", n: 3 },
          { t: "cut" },
        ];
        await printOps(ops, paper, slot);
        toast(`Test sent to ${title}`);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cfg, run, toast],
  );

  return {
    state,
    printReceipt,
    printKot,
    printOrder,
    connect,
    testSlot,
    setMode,
    setStationMode,
    mainName: kitchen?.mainName || "Kitchen",
    split,
    supported: bluetoothSupported(),
  };
}

const MAIN_MODES = [
  ["bluetooth", "Bluetooth (BLE)", "Chrome on Android → printer directly"],
  ["rawbt", "RawBT app", "For classic Bluetooth printers (install RawBT)"],
  ["browser", "Print dialog", "USB / Wi-Fi printers"],
] as const;

const STATION_MODES: [StationMode, string][] = [
  ["bluetooth", "Its own Bluetooth printer"],
  ["main", "Main receipt printer"],
  ["browser", "Print dialog"],
  ["off", "Don't print"],
];

export function PrinterControl({ printer }: { printer: ReturnType<typeof usePrinter> }) {
  const [open, setOpen] = useState(false);
  const { state } = printer;
  const mainOk = state.mode !== "bluetooth" || state.connected;
  const btStations = state.stations.filter((s) => s.mode === "bluetooth");
  const stationsOk = btStations.every((s) => s.connected);
  const ok = mainOk && stationsOk;
  const label = !mainOk ? "Connect printer" : !stationsOk ? `Connect ${btStations.find((s) => !s.connected)!.title} printer` : printer.split ? `Printers (${1 + btStations.length})` : state.mode === "bluetooth" ? state.name ?? "Printer" : state.mode === "rawbt" ? "RawBT" : "Browser print";

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className={`flex max-w-[16rem] items-center gap-2 truncate rounded-lg px-3 py-2 text-sm font-bold ${ok ? "bg-white/10" : "animate-pulse bg-tomato"}`}>
        🖨️ <span className="truncate">{label}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-2 top-16 z-50 max-h-[80vh] overflow-y-auto rounded-xl border border-char-100 bg-white p-4 text-char shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-char-400">Main receipt printer</p>
            <p className="mb-2 text-xs text-char-400">Receipts{printer.split ? `, the ${printer.mainName} ticket and anything not in a section` : " and kitchen tickets"}</p>
            {MAIN_MODES.map(([m, t, d]) => (
              <label key={m} className="mb-1 flex cursor-pointer gap-2 rounded-lg p-2 hover:bg-cream-100">
                <input type="radio" checked={state.mode === m} onChange={() => printer.setMode(m)} className="mt-1 accent-tomato" />
                <span>
                  <span className="block text-sm font-bold">{t}</span>
                  <span className="text-xs text-char-400">{d}</span>
                </span>
              </label>
            ))}
            {state.mode === "bluetooth" && (
              <SlotButtons slot={MAIN_SLOT} title="Main printer" view={state} printer={printer} />
            )}

            {printer.split && (
              <div className="mt-4 border-t border-char-100 pt-3">
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-char-400">Kitchen sections</p>
                <p className="mb-2 text-xs text-char-400">Each section gets its own ticket. Choose where it prints on this tablet.</p>
                {state.stations.map((s) => (
                  <div key={s.id} className="mb-2 rounded-lg border border-char-100 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{s.title}</span>
                      <select value={s.mode} onChange={(e) => printer.setStationMode(s.id, e.target.value as StationMode)} className="input w-auto py-1 text-xs" aria-label={`${s.title} prints on`}>
                        {STATION_MODES.map(([m, t]) => (
                          <option key={m} value={m}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    {s.mode === "bluetooth" && <SlotButtons slot={s.id} title={s.title} view={s} printer={printer} />}
                    {s.mode === "browser" && (
                      <button onClick={() => void printer.testSlot(s.id, s.title)} className="btn-ghost btn-sm mt-2">
                        Test
                      </button>
                    )}
                  </div>
                ))}
                <p className="text-xs text-char-400">If a section&apos;s printer can&apos;t be reached, its ticket prints on the main printer with a warning.</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function SlotButtons({ slot, title, view, printer }: { slot: string; title: string; view: SlotView; printer: ReturnType<typeof usePrinter> }) {
  if (!printer.supported) return <p className="mt-2 text-xs text-tomato">Bluetooth isn&apos;t supported in this browser. Use Chrome on Android.</p>;
  return (
    <div className="mt-2 flex items-center gap-2">
      <span className={`h-2 w-2 shrink-0 rounded-full ${view.connected ? "bg-basil" : "bg-char-200"}`} />
      <span className="min-w-0 flex-1 truncate text-xs text-char-500">{view.connected ? view.name ?? "Connected" : view.name ? `${view.name} (not connected)` : "No printer chosen"}</span>
      {view.connected && (
        <button onClick={() => void printer.testSlot(slot, title)} className="btn-ghost btn-sm">
          Test
        </button>
      )}
      <button onClick={() => void printer.connect(slot)} className="btn-primary btn-sm">
        {view.connected ? "Change" : view.name ? "Reconnect" : "Find printer"}
      </button>
    </div>
  );
}
