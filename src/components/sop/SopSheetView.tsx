"use client";
// One kitchen recipe sheet (SOP), drawn for a tablet: the finished item, what to have ready with the
// grams, then big numbered steps with a picture each (the pizza building up layer by layer), timers
// for baking / toasting / blending, and the quality checks. "Step by step" shows one step at a time.
import { useEffect, useRef, useState } from "react";
import { ItemArt } from "@/components/ItemArt";
import { pizzaSpec, pizzaStillURL } from "@/components/RealPizza";
import { beep } from "@/components/staff/ui";
import { buildImageURL, buildSpec, optionThumbLater } from "@/lib/buildPaint";
import { thumbLater, type ThumbKind } from "@/lib/pizzaPaint";
import {
  fmtQty,
  type SopAmount,
  type SopFlag,
  type SopPic,
  type SopSheet,
  type SopStep,
} from "@/lib/sop";
import type { Catalog } from "@/lib/types";
import { HYGIENE_ICONS, SopIcon } from "./SopIcons";

// ───────── pictures (painted on canvas one at a time, then kept) ─────────

const pics = new Map<string, string>();
const jobs: (() => void)[] = [];
let running = false;
function paintLater(key: string, make: () => string, cb: (u: string) => void) {
  const hit = pics.get(key);
  if (hit) return cb(hit);
  jobs.push(() => {
    const done = pics.get(key);
    if (done) return cb(done);
    try {
      const u = make();
      if (u) pics.set(key, u);
      cb(u);
    } catch {
      cb("");
    }
  });
  if (running) return;
  running = true;
  const run = () => {
    const j = jobs.shift();
    if (!j) {
      running = false;
      return;
    }
    j();
    setTimeout(run, 0);
  };
  setTimeout(run, 0);
}

function picKey(p: SopPic, px: number) {
  return `${px}:${JSON.stringify(p)}`;
}

/** Cut lines over a finished pizza: slices through the middle, or a grid of squares */
function CutLines({ slices, rect }: { slices: number; rect: boolean }) {
  if (rect) {
    const cols = slices >= 6 ? 3 : 2;
    const rows = Math.max(1, Math.round(slices / cols));
    return (
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {Array.from({ length: cols - 1 }, (_, i) => (
          <line
            key={`c${i}`}
            x1={21 + ((i + 1) * 58) / cols}
            x2={21 + ((i + 1) * 58) / cols}
            y1="29"
            y2="71"
            stroke="#3b2a1a"
            strokeWidth="1.2"
            opacity=".75"
          />
        ))}
        {Array.from({ length: rows - 1 }, (_, i) => (
          <line
            key={`r${i}`}
            x1="21"
            x2="79"
            y1={29 + ((i + 1) * 42) / rows}
            y2={29 + ((i + 1) * 42) / rows}
            stroke="#3b2a1a"
            strokeWidth="1.2"
            opacity=".75"
          />
        ))}
      </svg>
    );
  }
  const cuts = Math.max(1, Math.round(slices / 2));
  return (
    <svg
      viewBox="0 0 100 100"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {Array.from({ length: cuts }, (_, i) => {
        const a = (Math.PI * i) / cuts + Math.PI / 2;
        return (
          <line
            key={i}
            x1={50 + Math.cos(a) * 40}
            y1={50 + Math.sin(a) * 40}
            x2={50 - Math.cos(a) * 40}
            y2={50 - Math.sin(a) * 40}
            stroke="#3b2a1a"
            strokeWidth="1"
            opacity=".7"
          />
        );
      })}
    </svg>
  );
}

export function SopPicture({
  pic,
  catalog,
  px = 320,
  className = "",
  slices = 0,
}: {
  pic: SopPic;
  catalog: Catalog;
  px?: number;
  className?: string;
  slices?: number;
}) {
  const [src, setSrc] = useState(() => pics.get(picKey(pic, px)) ?? "");
  useEffect(() => {
    let live = true;
    const key = picKey(pic, px);
    paintLater(
      key,
      () => {
        if (pic.kind === "pizza")
          return pizzaStillURL(
            pizzaSpec(catalog, pic.sizeId, pic.crustId, pic.toppings),
            px,
          );
        const p = catalog.products.find((x) => x.id === pic.productId);
        return p?.build
          ? buildImageURL(buildSpec(catalog, p, pic.build), px)
          : "";
      },
      (u) => live && setSrc(u),
    );
    return () => {
      live = false;
    };
  }, [pic, px, catalog]);
  const rect =
    pic.kind === "pizza" &&
    catalog.sizes.find((s) => s.id === pic.sizeId)?.shape === "RECT";
  return (
    <div className={`relative ${className}`}>
      {src ? (
        <img src={src} alt="" className="h-full w-full object-contain" />
      ) : (
        <div className="h-full w-full animate-pulse rounded-full bg-black/5" data-pic-pending />
      )}
      {pic.kind === "pizza" && pic.sliced && src && (
        <CutLines slices={slices || 6} rect={rect} />
      )}
    </div>
  );
}

/** A small picture for one ingredient amount */
/** A drawn icon for things that have no food picture: dough, boxes, cups, wraps, ice */
function amountIcon(name: string) {
  const n = name.toLowerCase();
  if (/dough/.test(n)) return "dough";
  if (/box|carton/.test(n)) return "box";
  if (/cup|lid|straw/.test(n)) return "lid";
  if (/wrap|paper|foil|bag|sleeve/.test(n)) return "wrap";
  if (/\bice\b/.test(n)) return "ice";
  if (/water|bottle/.test(n)) return "pour";
  if (/tray|container|tub/.test(n)) return "tray";
  return null;
}

function AmountArt({ a, className }: { a: SopAmount; className: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    if (!a.art) return;
    const set = (u: string) => live && setSrc(u);
    if (a.art.kind === "topping") {
      const v = a.art.visual;
      const t: ThumbKind =
        v === "sauce"
          ? { kind: "sauce", name: a.name }
          : v === "cheese"
            ? { kind: "cheese", name: a.name }
            : { kind: "piece", visual: v, name: a.name };
      thumbLater(t, set);
    } else optionThumbLater(a.art.visual, a.name, set);
    return () => {
      live = false;
    };
  }, [a.art, a.name]);
  if (src)
    return <img src={src} alt="" className={`${className} object-contain`} />;
  const icon = amountIcon(a.name);
  if (icon) return <SopIcon name={icon} className={`${className} p-0.5`} />;
  return (
    <span
      className={`${className} grid place-items-center rounded-full font-display text-lg ${a.unit === "ml" ? "bg-sky-100 text-sky-700" : a.unit === "pcs" ? "bg-char-100 text-char-500" : "bg-cream-300 text-char-600"}`}
      aria-hidden
    >
      {a.name.slice(0, 1)}
    </span>
  );
}

// ───────── amounts, flags, timers ─────────

const FLAG: Record<
  Exclude<SopFlag, null>,
  { label: string; chip: string; card: string }
> = {
  extra: {
    label: "EXTRA",
    chip: "bg-mustard text-char ring-2 ring-char",
    card: "ring-4 ring-mustard",
  },
  less: {
    label: "LESS",
    chip: "bg-sky-200 text-char ring-2 ring-sky-600",
    card: "ring-4 ring-sky-400",
  },
  no: {
    label: "NO",
    chip: "bg-tomato text-white ring-2 ring-tomato-700",
    card: "ring-4 ring-tomato",
  },
  swap: {
    label: "CHANGED",
    chip: "bg-fuchsia-200 text-char ring-2 ring-fuchsia-600",
    card: "ring-4 ring-fuchsia-400",
  },
};

function Qty({ a, big }: { a: SopAmount; big?: boolean }) {
  if (a.flag === "no")
    return (
      <span
        className={`font-display ${big ? "text-3xl" : "text-xl"} leading-none`}
      >
        NONE
      </span>
    );
  if (!a.qty || !a.unit) return null;
  const [n, ...u] = fmtQty(a.qty, a.unit).split(" ");
  return (
    <span className="whitespace-nowrap">
      <span
        className={`font-display ${big ? "text-4xl md:text-5xl" : "text-2xl"} leading-none`}
      >
        {n}
      </span>
      <span className={`ml-1 font-bold ${big ? "text-xl" : "text-sm"}`}>
        {u.join(" ")}
      </span>
    </span>
  );
}

function AmountChip({ a, big }: { a: SopAmount; big?: boolean }) {
  const f = a.flag ? FLAG[a.flag] : null;
  return (
    <div
      className={`flex min-w-0 items-center gap-2.5 rounded-2xl px-2.5 py-2 ${f ? f.chip : "bg-white ring-1 ring-char-100"} ${big ? "pr-4" : ""}`}
    >
      <AmountArt
        a={a}
        className={big ? "h-16 w-16 shrink-0" : "h-11 w-11 shrink-0"}
      />
      <div className="min-w-0">
        {f && (
          <span className="mb-0.5 inline-block rounded bg-char px-1.5 text-[11px] font-extrabold tracking-wide text-white">
            {f.label}
          </span>
        )}
        <p
          className={`hyphens-auto break-words font-bold leading-tight ${big ? "text-lg" : "text-sm"} ${a.flag === "no" ? "line-through decoration-2" : ""}`}
          lang="en"
        >
          {a.name}
        </p>
        {a.note && (
          <p className={`text-xs font-semibold ${f ? "" : "text-char-400"}`}>
            {a.note}
          </p>
        )}
      </div>
      <div className="ml-auto shrink-0 pl-1 text-right">
        <Qty a={a} big={big} />
      </div>
    </div>
  );
}

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

/** Count-down for baking / toasting / blending. Beeps when it's done. */
export function StepTimer({
  seconds,
  big,
}: {
  seconds: number;
  big?: boolean;
}) {
  const [end, setEnd] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const rang = useRef(false);
  useEffect(() => {
    if (!end) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [end]);
  const left = end ? Math.ceil((end - now) / 1000) : seconds;
  const done = end !== null && left <= 0;
  useEffect(() => {
    if (done && !rang.current) {
      rang.current = true;
      beep(3);
    }
  }, [done]);
  const start = () => {
    rang.current = false;
    setNow(Date.now());
    setEnd(Date.now() + seconds * 1000);
  };
  return (
    <button
      type="button"
      onClick={() => (end ? setEnd(null) : start())}
      className={`inline-flex items-center gap-2 rounded-xl font-bold transition print:hidden ${big ? "h-16 px-6 text-2xl" : "h-12 px-4 text-lg"} ${done ? "animate-pulse bg-tomato text-white" : end ? "bg-char text-white" : "bg-basil text-white hover:bg-basil-600"}`}
      aria-label={end ? "Stop the timer" : `Start a ${clock(seconds)} timer`}
    >
      <span aria-hidden>⏱</span>
      {done ? "Done!" : end ? clock(left) : `Start ${clock(seconds)}`}
      {end && !done && (
        <span className="text-sm font-semibold opacity-70">tap to stop</span>
      )}
    </button>
  );
}

// ───────── steps ─────────

function StepPicture({
  step,
  catalog,
  sheet,
  size,
}: {
  step: SopStep;
  catalog: Catalog;
  sheet: SopSheet;
  size: "md" | "lg";
}) {
  const box =
    size === "lg" ? "h-56 w-56 md:h-72 md:w-72" : "h-20 w-20 sm:h-28 sm:w-28 md:h-32 md:w-32";
  const slices = Number(/(\d+)/.exec(sheet.stats.makes ?? "")?.[1] ?? 0);
  if (step.pic)
    return (
      <div className={`relative shrink-0 ${box}`}>
        <SopPicture
          pic={step.pic}
          catalog={catalog}
          px={size === "lg" ? 480 : 256}
          className="h-full w-full"
          slices={slices}
        />
        <span
          className={`absolute -bottom-1 -right-1 grid place-items-center rounded-2xl bg-cream-100 shadow ring-2 ring-white ${size === "lg" ? "h-20 w-20" : "h-11 w-11"}`}
        >
          <SopIcon name={step.icon} className="h-[85%] w-[85%]" />
        </span>
      </div>
    );
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-3xl bg-cream-100 ${box}`}
    >
      <SopIcon name={step.icon} className="h-[82%] w-[82%]" />
    </div>
  );
}

function StepCard({
  step,
  n,
  catalog,
  sheet,
}: {
  step: SopStep;
  n: number;
  catalog: Catalog;
  sheet: SopSheet;
}) {
  const f = step.flag ? FLAG[step.flag] : null;
  const time = step.mins ? step.mins * 60 : (step.secs ?? 0);
  return (
    <li
      className={`break-inside-avoid rounded-3xl bg-white p-3 shadow-sm md:p-4 ${f ? f.card : ""} ${step.custom ? "outline-dashed outline-2 outline-offset-2 outline-basil" : ""}`}
    >
      <div className="flex gap-3 md:gap-4">
        {/* phones: number above a smaller picture, so the words get the width */}
        <div className="flex shrink-0 flex-col items-center gap-2 sm:flex-row sm:items-start sm:gap-3 md:gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tomato font-display text-2xl text-white md:h-12 md:w-12">
            {n}
          </span>
          <StepPicture step={step} catalog={catalog} sheet={sheet} size="md" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-2xl uppercase leading-none md:text-3xl">
              {step.title}
            </h3>
            {step.temp ? (
              <span className="rounded-lg bg-tomato-50 px-2 py-1 text-sm font-extrabold text-tomato-700">
                🔥 {step.temp} °C
              </span>
            ) : null}
            {f && (
              <span className="rounded-lg bg-char px-2 py-1 text-xs font-extrabold tracking-wide text-white">
                CUSTOMER CHANGED THIS
              </span>
            )}
            {step.when && (
              <span className="rounded-lg bg-char-50 px-2 py-1 text-xs font-bold text-char-500">
                {step.when}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[15px] leading-snug text-char-600 md:text-base">
            {step.text}
          </p>
          {step.amounts.length > 0 && (
            <div className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] gap-2">
              {step.amounts.map((a, i) => (
                <AmountChip key={`${a.name}${i}`} a={a} />
              ))}
            </div>
          )}
          {time > 0 && (
            <div className="mt-3">
              <StepTimer seconds={time} />
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/** One step at a time, as big as it gets: for training and for busy hands */
function FocusMode({
  sheet,
  catalog,
  onClose,
}: {
  sheet: SopSheet;
  catalog: Catalog;
  onClose: () => void;
}) {
  const [i, setI] = useState(0);
  const steps = sheet.steps;
  const step = steps[i];
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ")
        setI((x) => Math.min(steps.length - 1, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [steps.length, onClose]);
  if (!step) return null;
  const f = step.flag ? FLAG[step.flag] : null;
  const time = step.mins ? step.mins * 60 : (step.secs ?? 0);
  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col bg-cream-100 text-char"
      role="dialog"
      aria-modal="true"
      aria-label={`${sheet.name}: step ${i + 1} of ${steps.length}`}
    >
      <div className="flex items-center gap-3 border-b border-char-100 bg-white px-4 py-3">
        <p className="min-w-0 flex-1 truncate font-display text-2xl uppercase">
          {sheet.name}{" "}
          <span className="text-base text-char-400">{sheet.variant}</span>
        </p>
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((_, k) => (
            <span
              key={k}
              className={`h-2.5 rounded-full transition-all ${k === i ? "w-8 bg-tomato" : k < i ? "w-2.5 bg-basil" : "w-2.5 bg-char-200"}`}
            />
          ))}
        </div>
        <button
          onClick={onClose}
          className="rounded-xl bg-char px-4 py-2.5 font-bold text-white"
        >
          ✕ Close
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-6 overflow-y-auto p-5 md:flex-row md:items-center md:justify-center md:gap-10 md:p-10">
        <StepPicture step={step} catalog={catalog} sheet={sheet} size="lg" />
        <div
          className={`w-full max-w-2xl rounded-3xl bg-white p-5 md:p-7 ${f ? f.card : ""}`}
        >
          <p className="font-display text-xl text-tomato">
            STEP {i + 1} OF {steps.length}
          </p>
          <h2 className="mt-1 font-display text-5xl uppercase leading-[.95] md:text-6xl">
            {step.title}
          </h2>
          {f && (
            <p className="mt-2 inline-block rounded-lg bg-char px-2 py-1 text-sm font-extrabold text-white">
              CUSTOMER CHANGED THIS
            </p>
          )}
          <p className="mt-3 text-xl leading-snug text-char-600 md:text-2xl">
            {step.text}
          </p>
          {step.amounts.length > 0 && (
            <div className="mt-4 grid gap-2.5">
              {step.amounts.map((a, k) => (
                <AmountChip key={`${a.name}${k}`} a={a} big />
              ))}
            </div>
          )}
          {time > 0 && (
            <div className="mt-5">
              <StepTimer seconds={time} big />
            </div>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-char-100 bg-white p-3">
        <button
          onClick={() => setI((x) => Math.max(0, x - 1))}
          disabled={i === 0}
          className="h-16 rounded-2xl bg-char-50 text-xl font-bold disabled:opacity-40"
        >
          ← Back
        </button>
        {i < steps.length - 1 ? (
          <button
            onClick={() => setI((x) => x + 1)}
            className="h-16 rounded-2xl bg-tomato text-xl font-bold text-white"
          >
            Next step →
          </button>
        ) : (
          <button
            onClick={onClose}
            className="h-16 rounded-2xl bg-basil text-xl font-bold text-white"
          >
            ✓ Finished
          </button>
        )}
      </div>
    </div>
  );
}

// ───────── the sheet ─────────

function Hero({ sheet, catalog }: { sheet: SopSheet; catalog: Catalog }) {
  const product = sheet.productId
    ? catalog.products.find((p) => p.id === sheet.productId)
    : undefined;
  if (sheet.hero)
    return (
      <SopPicture
        pic={sheet.hero}
        catalog={catalog}
        px={520}
        className="mx-auto aspect-square w-full max-w-[300px]"
      />
    );
  if (product?.image)
    return (
      <img
        src={product.image}
        alt=""
        className="mx-auto aspect-square w-full max-w-[300px] rounded-3xl object-cover"
      />
    );
  return (
    <ItemArt
      art={product?.art}
      className="mx-auto aspect-square w-full max-w-[240px]"
    />
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-2.5 text-center ring-1 ring-char-100">
      <p className="text-xl" aria-hidden>
        {icon}
      </p>
      <p className="font-display text-xl leading-tight">{value}</p>
      <p className="text-[11px] font-bold uppercase tracking-wide text-char-400">
        {label}
      </p>
    </div>
  );
}

export function SopSheetView({
  sheet,
  catalog,
  onSize,
  onCrust,
  onOpenPart,
  showControls = true,
  compact = false,
  printable = true,
}: {
  sheet: SopSheet;
  catalog: Catalog;
  onSize?: (id: string) => void;
  onCrust?: (id: string) => void;
  onOpenPart?: (p: SopSheet["parts"][number]) => void;
  showControls?: boolean;
  /** one column, for a narrow pane such as the admin preview */
  compact?: boolean;
  /** the print button (not in the kitchen pop-up) */
  printable?: boolean;
}) {
  const [focus, setFocus] = useState(false);
  const ready = sheet.stats.handsOn + (sheet.stats.cookMins ?? 0);
  // no oven: show the press or blender time instead
  const machine = sheet.steps.find(
    (st) => st.secs && (st.icon === "press" || st.icon === "blend"),
  ) as (SopStep & { secs: number }) | undefined;
  return (
    <div className="text-char">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-full sm:basis-0">
          <h1 className="font-display text-4xl uppercase leading-[.95] md:text-5xl">
            {sheet.name}
          </h1>
          {sheet.variant && (
            <p className="mt-1 text-lg font-bold text-char-500">
              {sheet.variant}
            </p>
          )}
        </div>
        {showControls && sheet.steps.length > 0 && (
          <div className="flex gap-2 print:hidden">
            <button
              onClick={() => setFocus(true)}
              className="h-12 rounded-xl bg-tomato px-5 text-lg font-bold text-white"
            >
              ▶ Step by step
            </button>
            {printable && <button
              onClick={() => window.print()}
              className="h-12 rounded-xl bg-white px-4 font-bold ring-1 ring-char-200"
              aria-label="Print this sheet"
            >
              🖨
            </button>}
          </div>
        )}
      </div>
      {showControls && (sheet.sizes.length > 1 || sheet.crusts.length > 1) && (
        <div className="mt-3 flex flex-wrap gap-2 print:hidden">
          {sheet.sizes.length > 1 &&
            sheet.sizes.map((s) => (
              <button
                key={s.id}
                onClick={() => onSize?.(s.id)}
                aria-pressed={s.id === sheet.sizeId}
                className={`h-11 rounded-xl px-4 font-bold ${s.id === sheet.sizeId ? "bg-char text-white" : "bg-white ring-1 ring-char-200"}`}
              >
                {s.label}
              </button>
            ))}
          {sheet.crusts.length > 1 && (
            <span className="mx-1 w-px self-stretch bg-char-200" aria-hidden />
          )}
          {sheet.crusts.length > 1 &&
            sheet.crusts.map((c) => (
              <button
                key={c.id}
                onClick={() => onCrust?.(c.id)}
                aria-pressed={c.id === sheet.crustId}
                className={`h-11 rounded-xl px-4 font-bold ${c.id === sheet.crustId ? "bg-mustard text-char" : "bg-white ring-1 ring-char-200"}`}
              >
                {c.label}
              </button>
            ))}
        </div>
      )}
      {sheet.note && (
        <p className="mt-3 rounded-2xl bg-mustard/30 px-4 py-3 text-lg font-bold">
          ⚠ {sheet.note}
        </p>
      )}

      {sheet.kind === "COMBO" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sheet.parts.map((p, i) => {
            const prod = catalog.products.find((x) => x.id === p.productId);
            return (
              <button
                key={i}
                onClick={() => onOpenPart?.(p)}
                className="flex items-center gap-3 rounded-3xl bg-white p-3 text-left ring-1 ring-char-100 hover:ring-tomato"
              >
                {prod?.kind === "PIZZA" ? (
                  <SopPicture
                    pic={{
                      kind: "pizza",
                      sizeId: p.sizeId ?? prod.variants[0]?.sizeId ?? "",
                      crustId: null,
                      toppings: prod.toppings,
                    }}
                    catalog={catalog}
                    px={160}
                    className="h-20 w-20 shrink-0"
                  />
                ) : (
                  <ItemArt art={prod?.art} className="h-16 w-16 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase text-char-400">
                    {p.label}
                  </p>
                  <p className="font-display text-2xl uppercase leading-none">
                    {prod?.name ?? "Item"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-tomato">
                    See how to make it →
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div
          className={`mt-4 grid gap-4 ${compact ? "" : "lg:grid-cols-[minmax(280px,360px)_1fr]"}`}
        >
          {/* left: the finished item and what to get ready (on top when the space is narrow) */}
          <aside
            className={`space-y-3 ${compact ? "" : "lg:sticky lg:top-3 lg:self-start"}`}
          >
            <div className="rounded-3xl bg-white p-4 ring-1 ring-char-100">
              <Hero sheet={sheet} catalog={catalog} />
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat
                  icon="⏱"
                  label="Ready in"
                  value={`~${Math.max(1, ready)} min`}
                />
                {sheet.stats.cookMins || !machine ? (
                  <Stat
                    icon="🔥"
                    label={
                      sheet.stats.cookMins
                        ? `Oven · ${sheet.stats.cookMins} min`
                        : "Cook"
                    }
                    value={
                      sheet.stats.cookMins
                        ? sheet.stats.temp
                          ? `${sheet.stats.temp}°C`
                          : `${sheet.stats.cookMins} min`
                        : "No oven"
                    }
                  />
                ) : (
                  <Stat
                    icon={machine.icon === "blend" ? "🌀" : "♨️"}
                    label={machine.icon === "blend" ? "Blender" : "Press"}
                    value={`${machine.secs} sec`}
                  />
                )}
                <Stat
                  icon="🍽"
                  label="Makes"
                  value={sheet.stats.makes?.split(" · ")[0] ?? "1"}
                />
              </div>
            </div>
            {sheet.need.length > 0 && (
              <div className="rounded-3xl bg-white p-3 ring-1 ring-char-100">
                <h2 className="px-1 pb-2 font-display text-xl uppercase">
                  Get ready
                </h2>
                <ul className="space-y-1.5">
                  {sheet.need.map((a, i) => (
                    <li key={`${a.name}${i}`}>
                      <AmountChip a={a} />
                    </li>
                  ))}
                </ul>
                {sheet.packaging.length > 0 && (
                  <p className="mt-2 rounded-xl bg-char-50 px-3 py-2 text-sm font-bold text-char-500">
                    📦{" "}
                    {sheet.packaging
                      .map((p) => `${p.qty > 1 ? `${p.qty}× ` : ""}${p.name}`)
                      .join(" · ")}
                  </p>
                )}
              </div>
            )}
            {sheet.hygiene.length > 0 && (
              <div className="rounded-3xl bg-white p-3 ring-1 ring-char-100">
                <h2 className="px-1 pb-2 font-display text-xl uppercase">
                  Before you start
                </h2>
                <ul className="grid grid-cols-2 gap-2">
                  {sheet.hygiene.map((h, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 rounded-xl bg-cream-50 p-1.5 pr-2 text-sm font-bold leading-tight"
                    >
                      <SopIcon
                        name={HYGIENE_ICONS[i] ?? "check"}
                        className="h-10 w-10 shrink-0"
                      />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          {/* right: the steps */}
          <div className="min-w-0 space-y-4">
            <ol className="space-y-3">
              {sheet.steps.map((s, i) => (
                <StepCard
                  key={s.key}
                  step={s}
                  n={i + 1}
                  catalog={catalog}
                  sheet={sheet}
                />
              ))}
            </ol>
            <div className="rounded-3xl bg-basil/10 p-4 ring-1 ring-basil/25">
              <h2 className="font-display text-2xl uppercase text-basil">
                Check before it goes out
              </h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {sheet.checks.map((c, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-[15px] font-semibold leading-snug"
                  >
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-basil text-sm font-bold text-white">
                      ✓
                    </span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            {sheet.chart.length > 0 && (
              <div className="rounded-3xl bg-white p-4 ring-1 ring-char-100">
                <h2 className="font-display text-2xl uppercase">
                  Portion chart
                </h2>
                <p className="text-sm text-char-500">
                  One portion of each choice. Double = 2 portions. Use only what
                  the ticket says.
                </p>
                <div className="mt-3 space-y-4">
                  {sheet.chart.map((g) => (
                    <div key={g.group}>
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-xs uppercase tracking-wide text-char-400">
                            <th className="py-1 font-extrabold text-char">
                              {g.group}
                            </th>
                            {g.cols.map((c) => (
                              <th
                                key={c}
                                className="w-20 py-1 text-right font-bold"
                              >
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {g.rows.map((r) => (
                            <tr
                              key={r.name}
                              className="border-t border-char-50"
                            >
                              <td className="py-1.5">
                                <span className="flex items-center gap-2 font-bold">
                                  {r.art ? (
                                    <AmountArt
                                      a={{
                                        name: r.name,
                                        qty: 0,
                                        unit: r.unit,
                                        art: r.art,
                                      }}
                                      className="h-9 w-9 shrink-0"
                                    />
                                  ) : null}
                                  {r.name}
                                </span>
                              </td>
                              {r.qty.map((q, k) => (
                                <td
                                  key={k}
                                  className="py-1.5 text-right font-display text-xl"
                                >
                                  {q ? fmtQty(q, r.unit) : "-"}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {focus && (
        <FocusMode
          sheet={sheet}
          catalog={catalog}
          onClose={() => setFocus(false)}
        />
      )}
    </div>
  );
}
