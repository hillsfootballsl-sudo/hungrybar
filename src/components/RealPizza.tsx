"use client";
// Live, realistic pizza preview. Layers (crust, sauce, cheese) are painted once into offscreen
// canvases; topping pieces are pre-rendered sprites that drop onto the pie with a shadow.
import { memo, useEffect, useMemo, useRef } from "react";
import type { Catalog } from "@/lib/types";
import {
  PIECES_PER_PORTION,
  extraFactor,
  ctxOf,
  hashStr,
  makeCanvas,
  paintBase,
  paintCheese,
  paintSauce,
  scatter,
  spritesFor,
  type BaseSpec,
  type Ctx,
  type LayerItem,
} from "@/lib/pizzaPaint";

export interface PizzaSpec {
  base: BaseSpec;
  scale: number;
  sauces: LayerItem[];
  cheeses: LayerItem[];
  /** `top`: meats sit mostly on top of the vegetables on a pizza as it's served */
  items: { id: string; visual: string; name: string; count: number; top: boolean }[];
}

type Cat = Pick<Catalog, "toppings" | "sizes" | "crusts">;

export function pizzaSpec(catalog: Cat, sizeId: string | null | undefined, crustId: string | null | undefined, toppings: Record<string, number>): PizzaSpec {
  const size = catalog.sizes.find((s) => s.id === sizeId);
  const shape = size?.shape === "RECT" ? "RECT" : "ROUND";
  const crust = catalog.crusts.find((c) => c.id === crustId) ?? catalog.crusts[0];
  const thin = shape === "ROUND" && /thin/i.test(crust?.name ?? "");
  const round = catalog.sizes.filter((s) => s.shape !== "RECT");
  const rank = size ? round.findIndex((s) => s.id === size.id) : round.length - 1;
  const t = rank < 0 ? 1 : rank / Math.max(1, round.length - 1);
  const scale = shape === "RECT" ? 1 : 0.8 + 0.2 * t;
  // one portion covers about 3/4 of the pie on every size (a touch less on the smallest)
  const density = shape === "RECT" ? 1.05 : 0.9 + 0.1 * t;
  const sauces: LayerItem[] = [];
  const cheeses: LayerItem[] = [];
  const items: PizzaSpec["items"] = [];
  for (const tp of catalog.toppings) {
    const n = toppings[tp.id] ?? 0;
    if (n <= 0) continue;
    if (tp.visual === "sauce") sauces.push({ name: tp.name, level: n });
    else if (tp.visual === "cheese") cheeses.push({ name: tp.name, level: n });
    else items.push({ id: tp.id, visual: tp.visual, name: tp.name, top: tp.group === "MEAT", count: Math.max(2, Math.round((PIECES_PER_PORTION[tp.visual] ?? 9) * density * extraFactor(tp.group === "VEG", n))) });
  }
  return { base: { shape, thin }, scale, sauces, cheeses, items };
}

const DROP = 560;
const STAGGER = 24;
const LAYER = 700;
const FADE = 220;
const SCALE = 420;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

interface Layer {
  key: string;
  cv: HTMLCanvasElement | null;
  from: HTMLCanvasElement | null;
  t0: number;
}
interface Piece {
  key: string;
  x: number;
  y: number;
  rot: number;
  v: number;
  visual: string;
  name: string;
  born: number;
  dying: number;
  /** drawing order: toppings already on the pizza are mixed together; ones added later land on top */
  z: number;
}
type Kind = "base" | "sauce" | "cheese";

/** One topping piece with its shadow; `m`/`o` map pizza units to canvas pixels, `h` is the height above the pie */
function drawPieceAt(c: Ctx, p: Piece, u: number, m: number, o: number, s: number, a: number, h: number) {
  const sp = spritesFor(p.visual, p.name, u);
  const spr = sp[p.v % sp.length];
  const w = spr.size;
  const cos = Math.cos(p.rot);
  const sin = Math.sin(p.rot);
  // shadow (falls further away while the piece is still in the air)
  const ss = m * s * (1 + 0.2 * h);
  c.globalAlpha = 0.5 * a * (1 - 0.45 * h);
  c.setTransform(ss * cos, ss * sin, -ss * sin, ss * cos, o + m * (p.x + 2 + 26 * h), o + m * (p.y + 5 + 40 * h));
  c.drawImage(spr.shadow, -w / 2, -w / 2, w, w);
  const ps = m * s;
  c.globalAlpha = a;
  c.setTransform(ps * cos, ps * sin, -ps * sin, ps * cos, o + m * p.x, o + m * p.y);
  c.drawImage(spr.img, -w / 2, -w / 2, w, w);
}

class Engine {
  private ctx: Ctx;
  private px = 0;
  private k = 0;
  private spec: PizzaSpec | null = null;
  private layers: Record<Kind, Layer> = {
    base: { key: "", cv: null, from: null, t0: 0 },
    sauce: { key: "", cv: null, from: null, t0: 0 },
    cheese: { key: "", cv: null, from: null, t0: 0 },
  };
  private scale = { from: 1, to: 1, t0: 0 };
  private pieces = new Map<string, Piece>();
  private list: Piece[] = [];
  private raf = 0;
  private reduced = false;
  /** pieces that have landed, drawn once into their own layer (a loaded pizza is hundreds of pieces) */
  private baked: HTMLCanvasElement | null = null;
  private bakedKeys = new Set<string>();
  private bakeDirty = true;

  constructor(private cv: HTMLCanvasElement) {
    this.ctx = ctxOf(cv);
    this.reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  resize(css: number) {
    css = Math.floor(css);
    if (css <= 0) return;
    const px = Math.round(css * Math.min(2, window.devicePixelRatio || 1));
    this.cv.style.width = this.cv.style.height = `${css}px`;
    if (px === this.px) return;
    this.px = px;
    this.cv.width = this.cv.height = px;
    this.k = px / 1000;
    if (this.spec) for (const kind of ["base", "sauce", "cheese"] as Kind[]) this.swap(kind, this.spec, 0, false, true);
    this.bakeDirty = true;
    this.kick();
  }

  private keyOf(kind: Kind, s: PizzaSpec) {
    return kind === "base" ? JSON.stringify(s.base) : JSON.stringify([s.base, kind === "sauce" ? s.sauces : s.cheeses]);
  }

  private build(kind: Kind, s: PizzaSpec): HTMLCanvasElement | null {
    if (!this.px) return null;
    if (kind === "sauce" && !s.sauces.length) return null;
    if (kind === "cheese" && !s.cheeses.length) return null;
    const cv = makeCanvas(this.px);
    const c = ctxOf(cv);
    const k = this.k;
    c.setTransform(k, 0, 0, k, 0, 0);
    if (kind === "base") paintBase(c, k, s.base);
    else if (kind === "sauce") paintSauce(c, k, s.base, s.sauces);
    else {
      const tmp = makeCanvas(this.px);
      const t = ctxOf(tmp);
      t.setTransform(k, 0, 0, k, 0, 0);
      paintCheese(t, k, s.base, s.cheeses);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.shadowColor = "rgba(90,30,0,.42)";
      c.shadowBlur = 7 * k;
      c.shadowOffsetY = 2.5 * k;
      c.drawImage(tmp, 0, 0);
    }
    return cv;
  }

  private swap(kind: Kind, s: PizzaSpec, now: number, animate: boolean, force = false) {
    const L = this.layers[kind];
    const key = this.keyOf(kind, s);
    if (L.key === key && !force) return;
    const cv = this.build(kind, s);
    L.from = animate ? L.cv : null;
    L.cv = cv;
    L.key = key;
    L.t0 = animate ? now : 0;
  }

  set(s: PizzaSpec) {
    const now = performance.now();
    const prev = this.spec;
    this.spec = s;
    const animate = !!prev && !this.reduced;
    for (const kind of ["base", "sauce", "cheese"] as Kind[]) this.swap(kind, s, now, animate);
    if (!prev || this.reduced) this.scale = { from: s.scale, to: s.scale, t0: 0 };
    else if (s.scale !== this.scale.to) this.scale = { from: this.curScale(now), to: s.scale, t0: now };

    const want = new Set<string>();
    // new pieces of every topping fall together, mixed (meat mostly over the veg, like a pizza as it's served);
    // the order they land in is the order they stack in
    const fresh: { key: string; p: ReturnType<typeof scatter>[number]; it: PizzaSpec["items"][number]; mix: number }[] = [];
    for (const it of s.items) {
      scatter(it.id, it.count, s.base, it.visual).forEach((p, i) => {
        const key = `${s.base.shape}:${it.id}:${i}`;
        want.add(key);
        const ex = this.pieces.get(key);
        if (ex) {
          ex.dying = 0;
          return;
        }
        fresh.push({ key, p, it, mix: ((hashStr(key) % 10007) / 10007) * 0.6 + (it.top ? 0.4 : 0) });
      });
    }
    fresh.sort((a, b) => a.mix - b.mix);
    // a loaded portion is a lot of pieces: they all land within about half a second
    const stagger = Math.min(STAGGER, 520 / Math.max(1, fresh.length));
    fresh.forEach((f, r) => {
      const born = animate ? now + r * stagger : 0;
      this.pieces.set(f.key, { key: f.key, ...f.p, visual: f.it.visual, name: f.it.name, born, dying: 0, z: born ? born + 1 : f.mix });
    });
    for (const [key, p] of this.pieces) {
      if (want.has(key)) continue;
      if (!animate) this.pieces.delete(key);
      else if (!p.dying) p.dying = now;
      if (this.bakedKeys.has(key)) this.bakeDirty = true; // it has to come off the baked layer
    }
    this.list = [...this.pieces.values()].sort((a, b) => a.z - b.z);
    this.kick();
  }

  private curScale(now: number) {
    const { from, to, t0 } = this.scale;
    if (!t0) return to;
    const p = Math.max(0, Math.min(1, (now - t0) / SCALE));
    return from + (to - from) * ease(p);
  }

  private kick() {
    if (!this.raf && this.px) this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.warmQueue = [];
  }

  /** Draw every landed piece once into a layer the size of the canvas */
  private bake(u: number) {
    this.bakeDirty = false;
    this.bakedKeys = new Set();
    const settled = this.list.filter((p) => !p.born && !p.dying);
    if (!settled.length || !this.px) {
      this.baked = null;
      return;
    }
    const cv = this.baked && this.baked.width === this.px ? this.baked : makeCanvas(this.px);
    const c = ctxOf(cv);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.px, this.px);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    for (const p of settled) {
      drawPieceAt(c, p, u, this.k, 0, 1, 1, 0);
      this.bakedKeys.add(p.key);
    }
    c.globalAlpha = 1;
    this.baked = cv;
  }

  /** Add one landed piece on top of the baked layer */
  private bakeOne(p: Piece, u: number) {
    if (!this.px) return false;
    if (!this.baked || this.baked.width !== this.px) {
      if (this.bakedKeys.size) return false; // needs a full bake first
      this.baked = makeCanvas(this.px);
    }
    const c = ctxOf(this.baked);
    drawPieceAt(c, p, u, this.k, 0, 1, 1, 0);
    c.globalAlpha = 1;
    this.bakedKeys.add(p.key);
    return true;
  }

  private warmQueue: { visual: string; name: string }[] = [];
  private spriteU() {
    return Math.max(0.4, Math.min(1.6, Math.round(this.k * 5) / 5));
  }
  /** Pre-render topping sprites one at a time in idle moments, so the first tap doesn't stutter */
  warm(list: { visual: string; name: string }[]) {
    this.warmQueue = [...list];
    const ric = (window as { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const idle = (fn: () => void) => (ric ? ric(fn, { timeout: 600 }) : setTimeout(fn, 60));
    const step = () => {
      const next = this.warmQueue.shift();
      if (!next || !this.px) return;
      spritesFor(next.visual, next.name, this.spriteU());
      idle(step);
    };
    idle(step);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.spec || !this.px) return;
    const c = this.ctx;
    const px = this.px;
    let busy = false;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.clearRect(0, 0, px, px);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";

    const S = this.curScale(now);
    if (this.scale.t0 && now - this.scale.t0 < SCALE) busy = true;
    const m = this.k * S;
    const o = (px / 2) * (1 - S);
    const world = () => c.setTransform(m, 0, 0, m, o, o);
    world();

    const draw = (cv: HTMLCanvasElement, a = 1) => {
      c.globalAlpha = a;
      c.drawImage(cv, 0, 0, 1000, 1000);
      c.globalAlpha = 1;
    };
    const layer = (kind: Kind) => {
      const L = this.layers[kind];
      // (the frame clock can be a hair behind the moment the change was made)
      const p = L.t0 ? Math.max(0, Math.min(1, (now - L.t0) / (kind === "base" ? FADE * 1.5 : LAYER))) : 1;
      if (p >= 1) {
        L.from = null;
        if (L.cv) draw(L.cv);
        return;
      }
      busy = true;
      const e = ease(p);
      if (L.cv && !L.from) {
        if (kind === "sauce") {
          // the ladle spreads it out from the middle
          c.save();
          c.beginPath();
          c.arc(500, 500, 20 + e * 480, 0, Math.PI * 2);
          c.clip();
          draw(L.cv);
          c.restore();
        } else if (kind === "cheese") {
          const z = 1.05 - 0.05 * e;
          c.save();
          c.translate(500, 500);
          c.scale(z, z);
          c.translate(-500, -500);
          draw(L.cv, e);
          c.restore();
        } else draw(L.cv);
        return;
      }
      if (L.cv) draw(L.cv);
      if (L.from) draw(L.from, 1 - e);
    };

    layer("base");
    const rect = this.spec.base.shape === "RECT";
    if (rect) {
      layer("cheese");
      layer("sauce");
    } else {
      layer("sauce");
      layer("cheese");
    }

    // pieces: the landed ones come from the baked layer, only falling / fading ones are drawn one by one
    const u = this.spriteU();
    if (this.bakeDirty) this.bake(u);
    if (this.baked) draw(this.baked);
    let dead = false;
    let loose = false;
    for (const p of this.list) {
      if (this.bakedKeys.has(p.key)) continue;
      let a = 1;
      let s = 1;
      let h = 0;
      if (p.born) {
        const t = (now - p.born) / DROP;
        if (t < 0) {
          busy = true;
          continue;
        }
        if (t < 1) {
          busy = true;
          if (t < 0.7) {
            const q = t / 0.7;
            h = 1 - q * q;
            s = 1 + 0.6 * h;
            a = Math.min(1, q * 3);
          } else {
            s = 1 - 0.06 * Math.sin(((t - 0.7) / 0.3) * Math.PI);
          }
        } else {
          p.born = 0;
          // landed: from now on it's part of the baked layer (it's above everything baked before it);
          // this frame it's still drawn below, as the baked layer went down first
          if (!p.dying && !this.bakeDirty) this.bakeOne(p, u);
        }
      }
      if (p.dying) {
        const t = Math.max(0, (now - p.dying) / FADE);
        if (t >= 1) {
          this.pieces.delete(p.key);
          dead = true;
          continue;
        }
        busy = true;
        a = 1 - t;
        s = 1 + 0.15 * t;
      }
      if (!p.born && !p.dying && !this.bakedKeys.has(p.key)) loose = true;
      drawPieceAt(c, p, u, m, o, s, a, h);
    }
    c.globalAlpha = 1;
    // everything has landed: bake it so the next frames are one image
    if (!busy && loose) {
      this.bakeDirty = true;
      busy = true;
    }
    if (dead) this.list = this.list.filter((p) => this.pieces.has(p.key));
    if (busy) this.kick();
  };
}

function RealPizzaInner({
  catalog,
  sizeId,
  crustId,
  toppings,
  className,
}: {
  catalog: Cat;
  sizeId?: string | null;
  crustId?: string | null;
  toppings: Record<string, number>;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const eng = useRef<Engine | null>(null);
  const spec = useMemo(() => pizzaSpec(catalog, sizeId, crustId, toppings), [catalog, sizeId, crustId, toppings]);

  useEffect(() => {
    const el = box.current!;
    const e = new Engine(cv.current!);
    eng.current = e;
    const fit = () => e.resize(Math.min(el.clientWidth, el.clientHeight));
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => {
      ro.disconnect();
      e.destroy();
      eng.current = null;
    };
  }, []);
  const first = useRef(true);
  useEffect(() => {
    const e = eng.current;
    if (!e) return;
    if (first.current) {
      first.current = false;
      e.set(spec);
      // get the topping pictures ready while nobody is tapping
      e.warm(catalog.toppings.filter((t) => t.visual !== "sauce" && t.visual !== "cheese"));
      return;
    }
    // let the tap paint first (button ring, badge, price), then redraw the pizza
    let t = 0;
    const r = requestAnimationFrame(() => {
      t = window.setTimeout(() => e.set(spec), 0);
    });
    return () => {
      cancelAnimationFrame(r);
      clearTimeout(t);
    };
  }, [spec]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    // className must position the box (relative / absolute); the canvas centres itself inside
    <div ref={box} className={className ?? "relative h-full w-full"}>
      <canvas ref={cv} role="img" aria-label="Live picture of your pizza" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}

export const RealPizza = memo(RealPizzaInner);

/** A finished pizza as one still picture (no animation), for screens that show many pizzas at once (TV menu boards) */
export function pizzaStillURL(spec: PizzaSpec, px = 512): string {
  const k = px / 1000;
  const layer = (paint: (c: Ctx) => void) => {
    const cv = makeCanvas(px);
    const c = ctxOf(cv);
    c.setTransform(k, 0, 0, k, 0, 0);
    paint(c);
    return cv;
  };
  const out = makeCanvas(px);
  const c = ctxOf(out);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  const S = spec.scale;
  c.setTransform(k * S, 0, 0, k * S, (px / 2) * (1 - S), (px / 2) * (1 - S));
  const put = (cv: HTMLCanvasElement) => c.drawImage(cv, 0, 0, 1000, 1000);
  put(layer((t) => paintBase(t, k, spec.base)));
  if (spec.sauces.length) put(layer((t) => paintSauce(t, k, spec.base, spec.sauces)));
  if (spec.cheeses.length) {
    const cheese = layer((t) => paintCheese(t, k, spec.base, spec.cheeses));
    const sh = makeCanvas(px);
    const s = ctxOf(sh);
    s.shadowColor = "rgba(90,30,0,.42)";
    s.shadowBlur = 7 * k;
    s.shadowOffsetY = 2.5 * k;
    s.drawImage(cheese, 0, 0);
    put(sh);
  }
  // pieces mixed like a served pizza: meat mostly on top of the veg (same order as the live picture)
  const pieces: Piece[] = [];
  for (const it of spec.items)
    scatter(it.id, it.count, spec.base, it.visual).forEach((p, i) => {
      const key = `${spec.base.shape}:${it.id}:${i}`;
      pieces.push({ key, ...p, visual: it.visual, name: it.name, born: 0, dying: 0, z: ((hashStr(key) % 10007) / 10007) * 0.6 + (it.top ? 0.4 : 0) });
    });
  pieces.sort((a, b) => a.z - b.z);
  if (pieces.length) {
    const top = makeCanvas(px);
    const t = ctxOf(top);
    t.imageSmoothingEnabled = true;
    t.imageSmoothingQuality = "high";
    const u = Math.max(0.4, Math.min(1.6, Math.round(k * 5) / 5));
    for (const p of pieces) drawPieceAt(t, p, u, k, 0, 1, 1, 0);
    t.globalAlpha = 1;
    put(top);
  }
  return out.toDataURL("image/png");
}
