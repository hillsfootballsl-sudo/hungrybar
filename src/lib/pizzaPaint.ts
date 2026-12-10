// Realistic pizza painting on <canvas>: a baked, blistered crust, ladled sauce, melted cheese
// and photo-like topping pieces with soft shadows. Pure drawing code (browser only), used by
// the live builder preview and the round topping tiles.
//
// Everything is drawn in "units": the pizza canvas is 1000×1000 units with the centre at 500,500.

export type Ctx = CanvasRenderingContext2D;
export type Rand = () => number;
export type RGB = [number, number, number];

export const MID = 500;
export const ROUND_R = 440;
export const RIM_THICK = 52;
export const RIM_THIN = 22;
export const RECT_W = 430; // half-width of the Detroit pan
export const RECT_H = 318; // half-height
export const TAU = Math.PI * 2;

// ───────── randomness ─────────
export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function rng(seed: number): Rand {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────── helpers ─────────
export function makeCanvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
export const ctxOf = (c: HTMLCanvasElement) => c.getContext("2d")!;
export const rgba = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function spot(c: Ctx, x: number, y: number, r: number, col: RGB, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.75));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

export function dot(c: Ctx, x: number, y: number, r: number, col: RGB, a: number) {
  c.fillStyle = rgba(col, a);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/** Slightly hand-made circle (no two pizzas are perfectly round) */
export function wobbly(cx: number, cy: number, r: number, seed: number, amp = 0.012) {
  const rand = rng(seed);
  const p1 = rand() * TAU, p2 = rand() * TAU, p3 = rand() * TAU;
  const p = new Path2D();
  for (let i = 0; i <= 140; i++) {
    const t = (i / 140) * TAU;
    const rr = r * (1 + amp * Math.sin(3 * t + p1) + amp * 0.6 * Math.sin(7 * t + p2) + amp * 0.35 * Math.sin(13 * t + p3));
    const x = cx + Math.cos(t) * rr;
    const y = cy + Math.sin(t) * rr;
    if (i) p.lineTo(x, y);
    else p.moveTo(x, y);
  }
  p.closePath();
  return p;
}

/** Smooth irregular blob */
export function blob(cx: number, cy: number, rx: number, ry: number, r: Rand, wob = 0.25, n = 8, rot = 0) {
  const pts: [number, number][] = [];
  const cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (r() - 0.5) * (TAU / n) * 0.5;
    const k = 1 - wob / 2 + r() * wob;
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * ry * k;
    pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
  }
  const p = new Path2D();
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const m = mid(a, pts[(i + 1) % n]);
    p.quadraticCurveTo(a[0], a[1], m[0], m[1]);
  }
  p.closePath();
  return p;
}

export function roundRect(x: number, y: number, w: number, h: number, r: number) {
  const p = new Path2D();
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
  return p;
}

// ───────── textures ─────────
let _grain: HTMLCanvasElement | null = null;
function grainTile() {
  if (_grain) return _grain;
  const c = makeCanvas(128);
  const x = ctxOf(c);
  const img = x.createImageData(128, 128);
  const r = rng(99);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 230;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return (_grain = c);
}
const _mottle = new Map<number, HTMLCanvasElement>();
function mottleTile(seed: number) {
  const hit = _mottle.get(seed);
  if (hit) return hit;
  const n = 22;
  const c = makeCanvas(n);
  const x = ctxOf(c);
  const img = x.createImageData(n, n);
  const r = rng(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  _mottle.set(seed, c);
  return c;
}
export function grain(c: Ctx, x: number, y: number, w: number, h: number, a: number, mode: GlobalCompositeOperation = "overlay") {
  c.save();
  c.globalCompositeOperation = mode;
  c.globalAlpha = a;
  c.fillStyle = c.createPattern(grainTile(), "repeat")!;
  c.fillRect(x, y, w, h);
  c.restore();
}
export function mottle(c: Ctx, x: number, y: number, w: number, h: number, a: number, seed: number, mode: GlobalCompositeOperation = "overlay") {
  c.save();
  c.globalCompositeOperation = mode;
  c.globalAlpha = a;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  c.drawImage(mottleTile(seed), x, y, w, h);
  c.restore();
}

// ───────── base: crust + dough ─────────
export interface BaseSpec {
  shape: "ROUND" | "RECT";
  thin: boolean;
}

/** `k` = device pixels per unit (shadows are in device pixels) */
export function paintBase(c: Ctx, k: number, spec: BaseSpec) {
  if (spec.shape === "RECT") return paintPan(c, k);
  const r = rng(spec.thin ? 11 : 7);
  const R = ROUND_R;
  const rim = spec.thin ? RIM_THIN : RIM_THICK;
  const inner = R - rim;
  const outline = wobbly(MID, MID, R, 3, 0.011);

  c.save();
  c.shadowColor = "rgba(0,0,0,.6)";
  c.shadowBlur = 46 * k;
  c.shadowOffsetY = 22 * k;
  c.fillStyle = "#B8772F";
  c.fill(outline);
  c.restore();

  c.save();
  c.clip(outline);
  const g = c.createRadialGradient(MID, MID, inner - 12, MID, MID, R);
  if (spec.thin) {
    g.addColorStop(0, "#EBC789");
    g.addColorStop(0.35, "#DCA661");
    g.addColorStop(0.72, "#C27F3D");
    g.addColorStop(1, "#86491C");
  } else {
    g.addColorStop(0, "#EDCB8C");
    g.addColorStop(0.18, "#E5B670");
    g.addColorStop(0.45, "#D69A52");
    g.addColorStop(0.72, "#C17B3A");
    g.addColorStop(0.9, "#A15F29");
    g.addColorStop(1, "#7A4318");
  }
  c.fillStyle = g;
  c.fillRect(MID - R - 20, MID - R - 20, 2 * R + 40, 2 * R + 40);

  if (!spec.thin) {
    // the puffed rim catches the light along its ridge
    const rg = c.createRadialGradient(MID, MID, inner, MID, MID, R);
    rg.addColorStop(0, "rgba(255,232,190,0)");
    rg.addColorStop(0.33, "rgba(255,232,190,.3)");
    rg.addColorStop(0.62, "rgba(255,232,190,0)");
    c.fillStyle = rg;
    c.fillRect(MID - R, MID - R, 2 * R, 2 * R);
  }
  // light from the top-left
  const lg = c.createLinearGradient(MID - R, MID - R, MID + R, MID + R);
  lg.addColorStop(0, "rgba(255,244,220,.22)");
  lg.addColorStop(0.5, "rgba(255,244,220,0)");
  lg.addColorStop(0.5, "rgba(0,0,0,0)");
  lg.addColorStop(1, "rgba(40,20,5,.3)");
  c.fillStyle = lg;
  c.fillRect(MID - R, MID - R, 2 * R, 2 * R);

  // oven spots (leopard char) and blisters on the rim
  const n = spec.thin ? 60 : 120;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const rr = inner + rim * (0.15 + r() * 0.85);
    const s = spec.thin ? 2 + r() * 5 : 3 + r() * 10;
    spot(c, MID + Math.cos(a) * rr, MID + Math.sin(a) * rr, s, [70, 34, 10], 0.2 + r() * 0.4);
  }
  for (let i = 0; i < (spec.thin ? 8 : 24); i++) {
    const a = r() * TAU;
    const rr = inner + rim * (0.25 + r() * 0.5);
    const x = MID + Math.cos(a) * rr;
    const y = MID + Math.sin(a) * rr;
    const s = 5 + r() * 9;
    spot(c, x + 1, y + s * 0.4, s * 1.1, [90, 45, 15], 0.35);
    spot(c, x, y - s * 0.15, s, [248, 218, 165], 0.45);
  }
  // flour dust
  for (let i = 0; i < 260; i++) {
    const a = r() * TAU;
    const rr = inner + rim * r() * 1.02;
    dot(c, MID + Math.cos(a) * rr, MID + Math.sin(a) * rr, 0.6 + r() * 1.6, [255, 250, 240], 0.1 + r() * 0.3);
  }
  mottle(c, MID - R, MID - R, 2 * R, 2 * R, 0.35, 1);
  grain(c, MID - R, MID - R, 2 * R, 2 * R, 0.22);

  // dough bed inside the rim
  c.save();
  const bed = wobbly(MID, MID, inner, 5, 0.006);
  c.clip(bed);
  const dg = c.createRadialGradient(MID - 60, MID - 80, 0, MID, MID, inner);
  dg.addColorStop(0, "#F3DAA6");
  dg.addColorStop(1, "#E5BF82");
  c.fillStyle = dg;
  c.fillRect(MID - inner, MID - inner, 2 * inner, 2 * inner);
  for (let i = 0; i < 18; i++) {
    const a = r() * TAU;
    const rr = Math.sqrt(r()) * inner * 0.95;
    spot(c, MID + Math.cos(a) * rr, MID + Math.sin(a) * rr, 6 + r() * 10, [200, 150, 80], 0.25);
  }
  mottle(c, MID - inner, MID - inner, 2 * inner, 2 * inner, 0.12, 4);
  grain(c, MID - inner, MID - inner, 2 * inner, 2 * inner, 0.14);
  c.restore();
  // shadow where the rim rises from the base
  const sg = c.createRadialGradient(MID, MID, inner - 18, MID, MID, inner + 8);
  sg.addColorStop(0, "rgba(110,60,20,0)");
  sg.addColorStop(0.65, "rgba(110,60,20,.34)");
  sg.addColorStop(1, "rgba(110,60,20,0)");
  c.fillStyle = sg;
  c.fillRect(MID - R, MID - R, 2 * R, 2 * R);
  c.restore();
}

/** Detroit pan: crisp, dark, lacy cheese edges */
function paintPan(c: Ctx, k: number) {
  const r = rng(21);
  const W = RECT_W, H = RECT_H;
  const outline = roundRect(MID - W, MID - H, 2 * W, 2 * H, 30);
  c.save();
  c.shadowColor = "rgba(0,0,0,.6)";
  c.shadowBlur = 46 * k;
  c.shadowOffsetY = 22 * k;
  c.fillStyle = "#6E3612";
  c.fill(outline);
  c.restore();
  c.save();
  c.clip(outline);
  c.fillStyle = "#9A531F";
  c.fillRect(MID - W, MID - H, 2 * W, 2 * H);
  const ig = c.createLinearGradient(MID - W, MID - H, MID + W, MID + H);
  ig.addColorStop(0, "#E6BC77");
  ig.addColorStop(1, "#D5A05A");
  c.fillStyle = ig;
  c.fill(roundRect(MID - W + 26, MID - H + 26, 2 * W - 52, 2 * H - 52, 16));
  // frico: caramelised cheese lace on all four edges
  for (let i = 0; i < 360; i++) {
    const side = Math.floor(r() * 4);
    const t = r();
    const d = Math.pow(r(), 1.6) * 46;
    const x = side < 2 ? MID - W + t * 2 * W : side === 2 ? MID - W + d : MID + W - d;
    const y = side === 0 ? MID - H + d : side === 1 ? MID + H - d : MID - H + t * 2 * H;
    if (r() < 0.55) spot(c, x, y, 4 + r() * 12, [60, 26, 6], 0.35 + r() * 0.35);
    else spot(c, x, y, 3 + r() * 9, [190, 110, 40], 0.4 + r() * 0.3);
  }
  const lg = c.createLinearGradient(MID - W, MID - H, MID + W, MID + H);
  lg.addColorStop(0, "rgba(255,244,220,.18)");
  lg.addColorStop(0.5, "rgba(255,244,220,0)");
  lg.addColorStop(1, "rgba(40,20,5,.28)");
  c.fillStyle = lg;
  c.fillRect(MID - W, MID - H, 2 * W, 2 * H);
  mottle(c, MID - W, MID - H, 2 * W, 2 * H, 0.3, 6);
  grain(c, MID - W, MID - H, 2 * W, 2 * H, 0.2);
  c.restore();
}

// ───────── sauce ─────────
export interface LayerItem {
  name: string;
  level: number;
}
interface SauceCol {
  base: RGB;
  light: RGB;
  dark: RGB;
  herbs: boolean;
}
export function sauceColors(name: string): SauceCol {
  const n = name.toLowerCase();
  if (/bbq|barbe/.test(n)) return { base: [96, 34, 18], light: [150, 66, 34], dark: [52, 16, 8], herbs: false };
  if (/pesto|basil|green/.test(n)) return { base: [104, 138, 42], light: [160, 186, 78], dark: [58, 84, 22], herbs: true };
  if (/white|garlic|cream|alfredo|ranch|mayo|bechamel/.test(n)) return { base: [240, 230, 204], light: [255, 251, 238], dark: [212, 196, 160], herbs: true };
  if (/peri|chil|hot|sriracha|buffalo|spicy|devil/.test(n)) return { base: [208, 70, 28], light: [240, 122, 62], dark: [140, 36, 12], herbs: true };
  if (/curry|makhani|tikka|butter|masala|kottu/.test(n)) return { base: [204, 104, 40], light: [234, 152, 74], dark: [150, 60, 20], herbs: true };
  return { base: [178, 36, 22], light: [216, 74, 46], dark: [118, 20, 12], herbs: true };
}

export function paintSauce(c: Ctx, k: number, spec: BaseSpec, sauces: LayerItem[]) {
  if (!sauces.length) return;
  const main = sauces.reduce((a, b) => (b.level > a.level ? b : a));
  const col = sauceColors(main.name);
  const lvl = Math.max(1, Math.min(3, main.level));
  const r = rng(31 + lvl);
  if (spec.shape === "RECT") {
    paintStripes(c, k, col, lvl, r);
    sauces.filter((s) => s !== main).forEach((s, i) => drizzle(c, sauceColors(s.name), 300, i, spec));
    return;
  }
  const inner = ROUND_R - (spec.thin ? RIM_THIN : RIM_THICK);
  const rs = inner * (lvl === 1 ? 0.9 : lvl === 2 ? 0.95 : 0.985) + (spec.thin ? 6 : 0);
  const edge = wobbly(MID, MID, rs, 21, 0.018);
  // a faint stain where the ladle pushed the sauce
  c.save();
  c.fillStyle = rgba(col.base, 0.16);
  c.fill(wobbly(MID, MID, rs + 7, 22, 0.02));
  c.restore();

  c.save();
  c.clip(edge);
  const g = c.createRadialGradient(MID - rs * 0.2, MID - rs * 0.25, 0, MID, MID, rs);
  g.addColorStop(0, rgba(mix(col.base, col.light, 0.3)));
  g.addColorStop(0.75, rgba(col.base));
  g.addColorStop(1, rgba(mix(col.base, col.dark, 0.45), 0.92));
  c.fillStyle = g;
  c.fillRect(MID - rs, MID - rs, 2 * rs, 2 * rs);
  swirl(c, k, rs, col, lvl);
  mottle(c, MID - rs, MID - rs, 2 * rs, 2 * rs, 0.32, 2);
  grain(c, MID - rs, MID - rs, 2 * rs, 2 * rs, 0.12);
  if (col.herbs) {
    for (let i = 0; i < 170; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * rs;
      dot(c, MID + Math.cos(a) * d, MID + Math.sin(a) * d, 0.7 + r() * 1.6, r() < 0.7 ? [40, 62, 20] : [30, 20, 10], 0.45 + r() * 0.3);
    }
    for (let i = 0; i < 40; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * rs * 0.95;
      spot(c, MID + Math.cos(a) * d, MID + Math.sin(a) * d, 2 + r() * 5, col.light, 0.35);
    }
  }
  for (let i = 0; i < 20; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * rs * 0.9;
    spot(c, MID + Math.cos(a) * d, MID + Math.sin(a) * d, 6 + r() * 12, [255, 255, 255], 0.08 + r() * 0.1);
  }
  c.restore();
  c.save();
  c.lineWidth = 3;
  c.strokeStyle = rgba(col.dark, 0.35);
  c.stroke(edge);
  c.restore();
  sauces.filter((s) => s !== main).forEach((s, i) => drizzle(c, sauceColors(s.name), rs * 0.9, i, spec));
}

/** The ladle spiral: drawn small and scaled up so the ridges come out soft */
function swirl(c: Ctx, k: number, rs: number, col: SauceCol, lvl: number) {
  const px = Math.max(32, Math.round((2 * rs * k) / 2.4));
  const s = makeCanvas(px);
  const x = ctxOf(s);
  const f = px / (2 * rs);
  x.setTransform(f, 0, 0, f, px / 2, px / 2);
  const turns = 7 + lvl;
  const pitch = rs / turns;
  const path = (off: number) => {
    x.beginPath();
    for (let t = 0; t <= turns * TAU; t += 0.05) {
      const rr = (pitch * t) / TAU + off + Math.sin(t * 3.7) * pitch * 0.08;
      const px2 = Math.cos(t) * rr;
      const py2 = Math.sin(t) * rr;
      if (t === 0) x.moveTo(px2, py2);
      else x.lineTo(px2, py2);
    }
  };
  x.lineCap = "round";
  path(0);
  x.lineWidth = pitch * 0.42;
  x.strokeStyle = rgba(col.light, 0.27);
  x.stroke();
  path(pitch * 0.5);
  x.lineWidth = pitch * 0.3;
  x.strokeStyle = rgba(col.dark, 0.32);
  x.stroke();
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  c.drawImage(s, MID - rs, MID - rs, 2 * rs, 2 * rs);
  c.restore();
}

function stripePath(y: number, h: number, r: Rand) {
  const x0 = MID - RECT_W + 46, x1 = MID + RECT_W - 46;
  const p = new Path2D();
  const steps = 36;
  const ph1 = r() * TAU, ph2 = r() * TAU;
  const edge = (i: number, side: number) => side * (h / 2) * (1 + 0.16 * Math.sin(i * 0.55 + ph1 + side) + 0.1 * Math.sin(i * 1.7 + ph2 * side)) + (r() - 0.5) * 5;
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    if (i) p.lineTo(x, y + edge(i, -1));
    else p.moveTo(x, y + edge(i, -1));
  }
  p.quadraticCurveTo(x1 + h * 0.45, y, x1, y + edge(steps, 1));
  for (let i = steps; i >= 0; i--) p.lineTo(x0 + ((x1 - x0) * i) / steps, y + edge(i, 1));
  p.quadraticCurveTo(x0 - h * 0.45, y, x0, y + edge(0, -1));
  p.closePath();
  return p;
}

/** Detroit "racing stripes" of sauce ladled on top of the cheese */
function paintStripes(c: Ctx, k: number, col: SauceCol, lvl: number, r: Rand) {
  const h = 70 + lvl * 14;
  for (const y of [MID - 128, MID + 128]) {
    const p = stripePath(y, h, r);
    c.save();
    c.shadowColor = "rgba(60,10,0,.45)";
    c.shadowBlur = 6 * k;
    c.shadowOffsetY = 2 * k;
    c.fillStyle = rgba(col.base);
    c.fill(p);
    c.restore();
    c.save();
    c.clip(p);
    // thicker in the middle of each dollop, thinner where it was dragged
    for (let i = 0; i < 9; i++) spot(c, MID - RECT_W + 60 + (i / 8) * (2 * RECT_W - 120) + (r() - 0.5) * 30, y + (r() - 0.5) * 16, h * (0.55 + r() * 0.3), col.dark, 0.35);
    for (let i = 0; i < 16; i++) spot(c, MID - RECT_W + r() * 2 * RECT_W, y + (r() - 0.5) * h * 0.6, h * (0.2 + r() * 0.25), col.light, 0.3);
    mottle(c, MID - RECT_W, y - h, 2 * RECT_W, 2 * h, 0.4, 8);
    grain(c, MID - RECT_W, y - h, 2 * RECT_W, 2 * h, 0.14);
    if (col.herbs) for (let i = 0; i < 110; i++) dot(c, MID - RECT_W + r() * 2 * RECT_W, y - h / 2 + r() * h, 0.7 + r() * 1.5, [40, 62, 20], 0.5);
    for (let i = 0; i < 16; i++) spot(c, MID - RECT_W + r() * 2 * RECT_W, y - h / 2 + r() * h, 5 + r() * 9, [255, 255, 255], 0.14);
    c.lineWidth = 3;
    c.strokeStyle = rgba(col.dark, 0.45);
    c.stroke(p);
    c.restore();
  }
}

/** A second sauce goes on as a zig-zag drizzle */
function drizzle(c: Ctx, col: SauceCol, rad: number, idx: number, spec: BaseSpec) {
  const r = rng(77 + idx * 13);
  c.save();
  if (spec.shape === "ROUND") c.clip(wobbly(MID, MID, rad, 9, 0.01));
  c.lineCap = "round";
  c.lineJoin = "round";
  const p = new Path2D();
  const rows = 9;
  const ang = (idx * 0.9 + 0.4) % Math.PI;
  for (let i = 0; i <= rows * 6; i++) {
    const t = i / (rows * 6);
    const along = -rad + t * 2 * rad;
    const across = Math.sin(t * rows * Math.PI) * rad * 0.95 + (r() - 0.5) * 8;
    const x = MID + Math.cos(ang) * along - Math.sin(ang) * across;
    const y = MID + Math.sin(ang) * along + Math.cos(ang) * across;
    if (i) p.lineTo(x, y);
    else p.moveTo(x, y);
  }
  c.lineWidth = 11;
  c.strokeStyle = rgba(col.dark, 0.55);
  c.stroke(p);
  c.lineWidth = 8;
  c.strokeStyle = rgba(col.base, 0.95);
  c.stroke(p);
  c.lineWidth = 2.2;
  c.strokeStyle = rgba(col.light, 0.75);
  c.stroke(p);
  c.restore();
}

// ───────── cheese ─────────
type CheeseStyle = "mozz" | "cheddar" | "parm" | "crumble";
export function cheeseStyle(name: string): CheeseStyle {
  const n = name.toLowerCase();
  if (/cheddar|american|orange|colby|red leicester/.test(n)) return "cheddar";
  if (/parmesan|parmigiano|grana|pecorino/.test(n)) return "parm";
  if (/feta|paneer|ricotta|goat|cottage|cream cheese|halloumi/.test(n)) return "crumble";
  return "mozz";
}

/** Where things may go on the pie */
export function sampler(spec: BaseSpec, pad: number) {
  if (spec.shape === "RECT") {
    const w = RECT_W - 34 - pad, h = RECT_H - 34 - pad;
    return (r: Rand) => [MID + (r() * 2 - 1) * w, MID + (r() * 2 - 1) * h] as [number, number];
  }
  const rad = ROUND_R - RIM_THICK - pad;
  return (r: Rand) => {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * rad;
    return [MID + Math.cos(a) * d, MID + Math.sin(a) * d] as [number, number];
  };
}

/** Evenly spread points where any first-n are spread too (best-candidate sampling) */
function spread(n: number, pick: (r: Rand) => [number, number], r: Rand) {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    let best: [number, number] = pick(r);
    let bestD = -1;
    for (let k = 0; k < 10; k++) {
      const c = k ? pick(r) : best;
      let d = Infinity;
      for (const p of pts) d = Math.min(d, (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2);
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    pts.push(best);
  }
  return pts;
}

/** Darken the inside of a shape along its outer edge (melted cheese thickens at the edges).
 *  Call while clipped to `shape`. */
function innerEdge(c: Ctx, k: number, shape: Path2D, color: string, blur: number) {
  const cv = c.canvas;
  const t = makeCanvas(cv.width, cv.height);
  const x = ctxOf(t);
  x.fillStyle = "#000";
  x.fillRect(0, 0, t.width, t.height);
  x.setTransform(c.getTransform());
  x.globalCompositeOperation = "destination-out";
  x.fill(shape);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.shadowColor = color;
  c.shadowBlur = blur * k;
  c.drawImage(t, 0, 0);
  c.restore();
}

/** Cheese is painted into its own transparent layer (shadow is added by the caller) */
export function paintCheese(c: Ctx, k: number, spec: BaseSpec, cheeses: LayerItem[]) {
  c.save();
  if (spec.shape === "RECT") c.clip(roundRect(MID - RECT_W + 10, MID - RECT_H + 10, 2 * RECT_W - 20, 2 * RECT_H - 20, 22));
  else c.clip(wobbly(MID, MID, ROUND_R - (spec.thin ? RIM_THIN : RIM_THICK) + 6, 5, 0.006));
  cheeses.forEach((ch, idx) => {
    const lvl = Math.max(1, Math.min(3, ch.level));
    const style = cheeseStyle(ch.name);
    const r = rng(500 + idx * 31 + lvl);
    const rect = spec.shape === "RECT";
    const area = rect ? 1.55 : 1; // pan has more surface
    const melt = style === "mozz" || style === "cheddar";
    if (melt) {
      // one continuous melted sheet with gaps where the sauce shows through
      // one portion melts over about 3/4 of a round pie (a Detroit pan is cheese edge to edge)
      const n = Math.round((rect ? [0, 130, 160, 190] : [0, 74, 104, 136])[lvl] * (rect ? 1 : area) * (idx ? 0.6 : 1));
      const s = (rect ? [0, 50, 54, 58] : [0, 56, 58, 60])[lvl] * (rect ? 1.2 : 1);
      const pts = spread(n, sampler(spec, rect ? -10 : 8), r);
      const sheet = new Path2D();
      const lumps: { x: number; y: number; rx: number }[] = [];
      for (const [x, y] of pts) {
        const rx = s * (0.7 + r() * 0.65);
        const p = blob(x, y, rx, rx * (0.6 + r() * 0.35), r, 0.4, 9, r() * TAU);
        sheet.addPath(p);
        lumps.push({ x, y, rx });
      }
      const g = c.createRadialGradient(MID - 110, MID - 130, 0, MID, MID, 520);
      const ched = style === "cheddar";
      g.addColorStop(0, ched ? "#FFD27A" : "#FDF1CF");
      g.addColorStop(0.55, ched ? "#F6B545" : "#F8E3A9");
      g.addColorStop(1, ched ? "#E99A2A" : "#EFCE86");
      c.fillStyle = g;
      c.fill(sheet);
      c.save();
      c.clip(sheet);
      // each melted lump puffs up a little and catches the light
      for (const l of lumps) spot(c, l.x - l.rx * 0.2, l.y - l.rx * 0.25, l.rx * 0.9, ched ? [255, 226, 150] : [255, 251, 236], 0.32);
      mottle(c, 50, 50, 900, 900, 0.32, 12 + idx);
      for (let i = 0; i < 22; i++) {
        const [x, y] = sampler(spec, 0)(r);
        spot(c, x, y, 18 + r() * 26, [255, 250, 232], 0.3);
      }
      const browns = Math.round([0, 30, 48, 70][lvl] * area * (rect ? 1.8 : 1));
      for (let i = 0; i < browns; i++) {
        const [x, y] = sampler(spec, 0)(r);
        spot(c, x, y, 8 + r() * 20, [212, 146, 58], 0.25 + r() * 0.3);
        if (r() < 0.45) spot(c, x + (r() - 0.5) * 6, y + (r() - 0.5) * 6, 3 + r() * 5, [160, 92, 34], 0.45);
      }
      for (let i = 0; i < 70; i++) {
        const [x, y] = sampler(spec, 0)(r);
        spot(c, x, y, 2 + r() * 5, [255, 255, 255], 0.22 + r() * 0.25);
      }
      grain(c, 50, 50, 900, 900, 0.1);
      innerEdge(c, k, sheet, "rgba(196,132,46,.75)", 9);
      c.restore();
    }
    if (style === "cheddar") {
      // shreds on top of the melted layer, still holding their shape
      const n = Math.round([0, 260, 380, 500][lvl] * area);
      const pick = sampler(spec, 6);
      c.lineCap = "round";
      for (let i = 0; i < n; i++) {
        const [x, y] = pick(r);
        const a = r() * TAU;
        const len = 12 + r() * 18;
        const col = mix([236, 146, 30], [252, 200, 86], r());
        c.beginPath();
        c.moveTo(x - (Math.cos(a) * len) / 2, y - (Math.sin(a) * len) / 2);
        c.quadraticCurveTo(x + (r() - 0.5) * 6, y + (r() - 0.5) * 6, x + (Math.cos(a) * len) / 2, y + (Math.sin(a) * len) / 2);
        c.lineWidth = 5.5 + r() * 3;
        c.strokeStyle = rgba(mix(col, [150, 80, 10], 0.25));
        c.stroke();
        c.lineWidth *= 0.55;
        c.strokeStyle = rgba(col);
        c.stroke();
      }
      c.save();
      c.globalCompositeOperation = "source-atop";
      for (let i = 0; i < 40 * lvl; i++) {
        const [x, y] = pick(r);
        spot(c, x, y, 6 + r() * 14, [255, 214, 120], 0.3);
      }
      c.restore();
    } else if (style === "parm") {
      const pick = sampler(spec, 4);
      for (let i = 0; i < 2600 * lvl; i++) {
        const [x, y] = pick(r);
        dot(c, x, y, 1.2 + r() * 2.4, mix([250, 242, 214], [226, 206, 160], r()), 0.9);
      }
    } else if (!melt) {
      const pick = sampler(spec, 10);
      const pts = spread(Math.round(230 * lvl * area), pick, r);
      for (const [x, y] of pts) {
        for (let j = 0; j < 4; j++) {
          const rr = 7 + r() * 9;
          const p = blob(x + (r() - 0.5) * 22, y + (r() - 0.5) * 22, rr, rr * (0.7 + r() * 0.3), r, 0.6, 7);
          const g = c.createRadialGradient(x - 3, y - 3, 0, x, y, rr * 1.4);
          g.addColorStop(0, "#FFFFFB");
          g.addColorStop(1, "#E7E1CF");
          c.fillStyle = g;
          c.fill(p);
        }
      }
    }
  });
  c.restore();
}

// ───────── topping pieces ─────────
/** Rough radius of one piece, in units */
export const PIECE_R: Record<string, number> = {
  pepperoni: 42,
  chicken: 36,
  beef: 26,
  pepper_green: 40,
  pepper_red: 40,
  capsicum: 28,
  onion: 36,
  paneer: 18,
  olive: 16,
  mushroom: 30,
  jalapeno: 17,
  corn: 12,
  tomato: 26,
  basil: 24,
  pineapple: 20,
  sausage: 18,
  prawn: 26,
  chilli: 11,
};
/** Pieces are drawn bigger than their raw drawing size (real pepperoni ≈ 1/7 of a large pizza) */
export const PIECE_SCALE = 1.5;
/** Chunkier pieces for toppings that are cut small, so a loaded pizza isn't hundreds of crumbs */
export const PIECE_GROW: Record<string, number> = {
  chicken: 1.45,
  beef: 1.45,
  sausage: 1.3,
  prawn: 1.35,
  pepper_green: 1.2,
  pepper_red: 1.2,
  capsicum: 1.25,
  onion: 1.15,
  paneer: 1.25,
  olive: 1.15,
  mushroom: 1.15,
  jalapeno: 1.15,
  pineapple: 1.2,
  tomato: 1.1,
  corn: 1.3,
};
export const pieceSize = (visual: string) => PIECE_SCALE * (PIECE_GROW[visual] ?? 1);
/**
 * Pieces for one portion on a round pizza (Hungry Bar's pizzas are 3/4 covered at the first pick).
 * Measured so one portion covers about 72% of the pie for meats. Vegetables are a light scatter, about
 * 16% of the pie a portion (strips and rings look full long before they cover anything), so a pizza with
 * three veggies still reads as meat and cheese first. Extra / triple portions add 75% more each for meat
 * and cheese, 50% for vegetables (see extraFactor).
 */
export const PIECES_PER_PORTION: Record<string, number> = {
  pepperoni: 39,
  chicken: 67,
  beef: 142,
  sausage: 145,
  prawn: 99,
  pepper_green: 34,
  pepper_red: 34,
  capsicum: 36,
  onion: 28,
  mushroom: 26,
  olive: 40,
  jalapeno: 35,
  paneer: 126,
  tomato: 19,
  pineapple: 37,
  corn: 118,
  basil: 27,
  chilli: 33,
};
export const PIECE_VISUALS = Object.keys(PIECE_R);
/** How much one more portion adds: veggies stay light even when doubled */
export const extraFactor = (veg: boolean, portions: number) => 1 + (veg ? 0.5 : 0.75) * Math.max(0, portions - 1);

function pepperoni(c: Ctx, r: Rand) {
  const R = 36 + r() * 6;
  const p = blob(0, 0, R, R * (0.94 + r() * 0.06), r, 0.05, 16);
  const g = c.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.1, 0, 0, R);
  g.addColorStop(0, "#C63D27");
  g.addColorStop(0.6, "#A8261A");
  g.addColorStop(0.9, "#7E1710");
  g.addColorStop(1, "#5A0E09");
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  for (let i = 0; i < 28; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R * 0.82;
    const s = 1.1 + r() * 2.4;
    c.fillStyle = rgba([238, 158, 138], 0.5 + r() * 0.35);
    c.fill(blob(Math.cos(a) * d, Math.sin(a) * d, s, s * (0.6 + r() * 0.4), r, 0.5, 6));
  }
  for (let i = 0; i < 16; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R * 0.85;
    dot(c, Math.cos(a) * d, Math.sin(a) * d, 0.8 + r() * 1.4, [96, 12, 8], 0.5);
  }
  const rg = c.createRadialGradient(0, 0, R * 0.68, 0, 0, R);
  rg.addColorStop(0, "rgba(70,10,5,0)");
  rg.addColorStop(0.8, "rgba(70,10,5,.38)");
  rg.addColorStop(1, "rgba(35,5,2,.75)");
  c.fillStyle = rg;
  c.fillRect(-R, -R, 2 * R, 2 * R);
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    spot(c, Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, 3 + r() * 4, [40, 8, 4], 0.45);
  }
  spot(c, -R * 0.28, -R * 0.32, R * 0.62, [255, 215, 195], 0.22);
  for (let i = 0; i < 4; i++) dot(c, -R * 0.45 + r() * R * 0.5, -R * 0.5 + r() * R * 0.4, 1 + r() * 1.6, [255, 255, 255], 0.45 + r() * 0.35);
  grain(c, -R, -R, 2 * R, 2 * R, 0.25);
  c.restore();
}

function chicken(c: Ctx, r: Rand) {
  const rx = 25 + r() * 9, ry = 17 + r() * 8;
  const p = blob(0, 0, rx, ry, r, 0.45, 7);
  const g = c.createRadialGradient(-rx * 0.3, -ry * 0.3, 0, 0, 0, rx * 1.05);
  g.addColorStop(0, "#F08A48");
  g.addColorStop(0.6, "#D9592A");
  g.addColorStop(1, "#9A3412");
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  if (r() < 0.6) {
    const q = blob(rx * (r() - 0.5), ry * 0.6, rx * 0.5, ry * 0.35, r, 0.5, 6);
    c.fillStyle = "rgba(246,214,176,.6)";
    c.fill(q);
  }
  c.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const y0 = (i - 1) * ry * 0.62 + (r() - 0.5) * 4;
    c.beginPath();
    c.moveTo(-rx, y0 - 6);
    c.quadraticCurveTo(0, y0 + (r() - 0.5) * 8, rx, y0 + 6);
    c.lineWidth = 2 + r() * 2.5;
    c.strokeStyle = rgba([66, 24, 8], 0.3 + r() * 0.2);
    c.stroke();
  }
  for (let i = 0; i < 34; i++) dot(c, (r() - 0.5) * 2 * rx, (r() - 0.5) * 2 * ry, 0.5 + r() * 1.1, [110, 26, 8], 0.55);
  for (let i = 0; i < 5; i++) {
    const a = r() * TAU;
    spot(c, Math.cos(a) * rx * 0.85, Math.sin(a) * ry * 0.85, 3 + r() * 4, [30, 10, 4], 0.55);
  }
  for (let i = 0; i < 5; i++) spot(c, (r() - 0.6) * rx, (r() - 0.6) * ry, 3 + r() * 5, [255, 205, 155], 0.35);
  grain(c, -rx, -ry, 2 * rx, 2 * ry, 0.3);
  c.restore();
}

function beef(c: Ctx, r: Rand) {
  const n = 6 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 26, y = (r() - 0.5) * 24;
    const rr = 5 + r() * 6;
    const p = blob(x, y, rr, rr * (0.7 + r() * 0.3), r, 0.55, 6);
    const g = c.createRadialGradient(x - rr * 0.3, y - rr * 0.3, 0, x, y, rr * 1.1);
    g.addColorStop(0, "#8E583A");
    g.addColorStop(0.6, "#683823");
    g.addColorStop(1, "#432213");
    c.fillStyle = g;
    c.fill(p);
    c.save();
    c.clip(p);
    for (let j = 0; j < 6; j++) dot(c, x + (r() - 0.5) * rr * 1.6, y + (r() - 0.5) * rr * 1.6, 0.6 + r() * 1, r() < 0.5 ? [40, 18, 8] : [170, 120, 90], 0.6);
    spot(c, x - rr * 0.3, y - rr * 0.35, rr * 0.45, [200, 150, 115], 0.4);
    c.restore();
  }
}

function pepperStrip(c: Ctx, r: Rand, skin: RGB, flesh: RGB) {
  const R0 = 40 + r() * 14, span = 0.7 + r() * 0.45, w = 12 + r() * 4;
  const a0 = -Math.PI / 2 - span / 2, a1 = -Math.PI / 2 + span / 2;
  c.save();
  c.translate(0, R0);
  c.lineCap = "round";
  const arc = (rad: number, s0: number, s1: number, lw: number, col: string) => {
    c.beginPath();
    c.arc(0, 0, rad, a0 + s0, a1 - s1);
    c.lineWidth = lw;
    c.strokeStyle = col;
    c.stroke();
  };
  arc(R0, 0, 0, w, rgba(mix(skin, [0, 0, 0], 0.35)));
  arc(R0 + w * 0.06, 0.02, 0.02, w * 0.8, rgba(skin));
  arc(R0 - w * 0.3, 0.05, 0.05, w * 0.2, rgba(flesh, 0.9));
  arc(R0 + w * 0.22, 0.12, 0.28, w * 0.16, "rgba(255,255,255,.55)");
  for (let i = 0; i < 3; i++) {
    const a = a0 + (a1 - a0) * r();
    spot(c, Math.cos(a) * R0, Math.sin(a) * R0, 2.5 + r() * 2, [25, 18, 8], 0.3);
  }
  c.restore();
}

function ringPath(R: number, wall: number, lobes: number, ph: number, wob: number) {
  const p = new Path2D();
  const pt = (t: number, rr: number) => [Math.cos(t) * rr * (1 + wob * Math.cos(lobes * t + ph)), Math.sin(t) * rr * (1 + wob * Math.cos(lobes * t + ph))];
  for (let i = 0; i <= 60; i++) {
    const [x, y] = pt((i / 60) * TAU, R);
    if (i) p.lineTo(x, y);
    else p.moveTo(x, y);
  }
  p.closePath();
  for (let i = 60; i >= 0; i--) {
    const [x, y] = pt((i / 60) * TAU, R - wall);
    if (i === 60) p.moveTo(x, y);
    else p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

function capsicum(c: Ctx, r: Rand) {
  const R = 20 + r() * 5, wall = 5.5 + r() * 1.8;
  const p = ringPath(R, wall, 3 + Math.floor(r() * 2), r() * TAU, 0.09);
  c.save();
  if (r() < 0.2) {
    // half rings fall off the knife too
    const a = r() * TAU;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, R * 1.3, a, a + Math.PI * 1.25);
    c.closePath();
    c.clip();
  }
  c.fillStyle = "#5E8F22";
  c.fill(p, "evenodd");
  c.lineWidth = 1.6;
  c.strokeStyle = "rgba(196,226,128,.9)";
  c.save();
  c.clip(p, "evenodd");
  c.stroke(ringPath(R - wall, 0.01, 3, 0, 0));
  spot(c, -R * 0.45, -R * 0.5, R * 0.5, [235, 255, 200], 0.4);
  c.restore();
  for (let i = 0; i < 4; i++) {
    const a = r() * TAU;
    c.fillStyle = "rgba(245,240,200,.95)";
    c.beginPath();
    c.ellipse(Math.cos(a) * (R - wall - 2), Math.sin(a) * (R - wall - 2), 2, 1.3, a, 0, TAU);
    c.fill();
  }
  c.restore();
}

function onion(c: Ctx, r: Rand) {
  const rings = 2 + (r() < 0.5 ? 1 : 0);
  const R = 17 + r() * 6;
  const span = 2 + r() * 1.8;
  const a0 = r() * TAU;
  c.lineCap = "round";
  for (let j = 0; j < rings; j++) {
    const Rj = R + j * 7.5;
    const arc = (rad: number, lw: number, col: string) => {
      c.beginPath();
      c.arc(0, 0, rad, a0, a0 + span - j * 0.2);
      c.lineWidth = lw;
      c.strokeStyle = col;
      c.stroke();
    };
    arc(Rj, 5.4, "rgba(240,222,236,.88)");
    arc(Rj + 2.6, 1.9, "rgba(132,40,110,.92)");
    arc(Rj - 2.3, 1, "rgba(196,140,186,.6)");
    arc(Rj + 0.4, 1.1, "rgba(255,255,255,.45)");
  }
}

function olive(c: Ctx, r: Rand, green: boolean) {
  const R = 13 + r() * 3.5, hole = R * 0.38;
  const g = c.createRadialGradient(-R * 0.3, -R * 0.3, 0, 0, 0, R);
  if (green) {
    g.addColorStop(0, "#A3AE4A");
    g.addColorStop(0.55, "#7A8A2C");
    g.addColorStop(1, "#4A5518");
  } else {
    g.addColorStop(0, "#4D3F37");
    g.addColorStop(0.5, "#2A201B");
    g.addColorStop(1, "#130D0A");
  }
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, R, R * (0.88 + r() * 0.12), 0, 0, TAU);
  c.fill();
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.arc((r() - 0.5) * 2, (r() - 0.5) * 2, hole, 0, TAU);
  c.fill();
  c.restore();
  c.lineWidth = 1.4;
  c.strokeStyle = green ? "rgba(200,190,120,.8)" : "rgba(110,90,75,.8)";
  c.beginPath();
  c.arc(0, 0, hole + 0.8, 0, TAU);
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = "rgba(255,255,255,.42)";
  c.beginPath();
  c.arc(0, 0, R * 0.7, -2.7, -1.5);
  c.stroke();
}

function mushroom(c: Ctx, r: Rand) {
  const w = 21 + r() * 5, h = 15 + r() * 4, sw = 9 + r() * 3, sh = 13 + r() * 4;
  c.save();
  c.translate(0, -sh * 0.3);
  const p = new Path2D();
  p.moveTo(-w, 2);
  p.bezierCurveTo(-w, -h * 1.3, w, -h * 1.3, w, 2);
  p.quadraticCurveTo(w * 0.6, 5, sw / 2, 4);
  p.lineTo(sw * 0.58, 4 + sh);
  p.quadraticCurveTo(0, 8 + sh, -sw * 0.58, 4 + sh);
  p.lineTo(-sw / 2, 4);
  p.quadraticCurveTo(-w * 0.6, 5, -w, 2);
  p.closePath();
  const g = c.createRadialGradient(0, -h * 0.2, 0, 0, 0, w * 1.1);
  g.addColorStop(0, "#F0E3CC");
  g.addColorStop(0.7, "#DCC5A2");
  g.addColorStop(1, "#B39371");
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  c.lineWidth = 0.8;
  c.strokeStyle = "rgba(150,118,86,.38)";
  for (let i = 0; i < 16; i++) {
    const t = Math.PI + (i / 15) * Math.PI;
    c.beginPath();
    c.moveTo(Math.cos(t) * sw * 0.4, 3);
    c.lineTo(Math.cos(t) * w * 0.9, Math.sin(t) * h * 0.95);
    c.stroke();
  }
  for (let i = 0; i < 4; i++) spot(c, (r() - 0.5) * w * 1.4, (r() - 0.8) * h, 3 + r() * 5, [150, 105, 60], 0.3);
  grain(c, -w, -h * 1.4, 2 * w, h * 1.4 + sh + 10, 0.25);
  c.restore();
  c.beginPath();
  c.moveTo(-w, 2);
  c.bezierCurveTo(-w, -h * 1.3, w, -h * 1.3, w, 2);
  c.lineWidth = 3.4;
  c.strokeStyle = "#6E4C2E";
  c.stroke();
  c.restore();
}

function slicedRing(c: Ctx, r: Rand, R: number, skin: RGB, flesh: RGB, seeds: number) {
  c.fillStyle = rgba(skin);
  c.beginPath();
  c.ellipse(0, 0, R, R * (0.9 + r() * 0.1), 0, 0, TAU);
  c.fill();
  const g = c.createRadialGradient(0, 0, 0, 0, 0, R - 3);
  g.addColorStop(0, rgba(mix(flesh, [255, 255, 240], 0.35)));
  g.addColorStop(1, rgba(flesh));
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, R - 3.2, 0, TAU);
  c.fill();
  for (let i = 0; i < seeds; i++) {
    const a = r() * TAU, d = R * (0.15 + r() * 0.35);
    c.fillStyle = "rgba(248,242,212,.95)";
    c.strokeStyle = "rgba(200,190,150,.8)";
    c.lineWidth = 0.6;
    c.beginPath();
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d, 2.2, 1.4, a, 0, TAU);
    c.fill();
    c.stroke();
  }
  c.lineWidth = 1.8;
  c.strokeStyle = "rgba(255,255,255,.45)";
  c.beginPath();
  c.arc(0, 0, R - 1.2, -2.6, -1.5);
  c.stroke();
}

function corn(c: Ctx, r: Rand) {
  const n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 10, y = (r() - 0.5) * 10;
    const p = blob(x, y, 4.2, 5, r, 0.2, 6, r() * TAU);
    const g = c.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, 6);
    g.addColorStop(0, "#FFE58A");
    g.addColorStop(1, "#E6A824");
    c.fillStyle = g;
    c.fill(p);
    dot(c, x - 1.4, y - 1.6, 1.3, [255, 255, 255], 0.6);
  }
}

function paneer(c: Ctx, r: Rand) {
  const s = 10 + r() * 3;
  c.fillStyle = "rgba(170,135,90,.75)";
  c.fill(roundRect(-s + 1.5, -s + 2, 2 * s, 2 * s, 3.5));
  const top = roundRect(-s, -s, 2 * s, 2 * s, 3.5);
  const g = c.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, "#FFFBEF");
  g.addColorStop(1, "#E9DCBC");
  c.fillStyle = g;
  c.fill(top);
  c.save();
  c.clip(top);
  spot(c, s * 0.7, s * 0.6, s * 0.9, [228, 140, 60], 0.35);
  c.lineCap = "round";
  for (const o of [-0.35, 0.35]) {
    c.beginPath();
    c.moveTo(-s, s * o - 4);
    c.lineTo(s, s * o + 4);
    c.lineWidth = 2.6;
    c.strokeStyle = "rgba(120,70,30,.5)";
    c.stroke();
  }
  grain(c, -s, -s, 2 * s, 2 * s, 0.2);
  c.restore();
}

function tomato(c: Ctx, r: Rand) {
  const R = 20 + r() * 5;
  c.fillStyle = "#B8211A";
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.fill();
  c.fillStyle = "#DE3A2A";
  c.beginPath();
  c.arc(0, 0, R - 2.5, 0, TAU);
  c.fill();
  const lobes = 3 + Math.floor(r() * 2), ph = r() * TAU;
  for (let i = 0; i < lobes; i++) {
    const a = ph + (i / lobes) * TAU;
    const x = Math.cos(a) * R * 0.5, y = Math.sin(a) * R * 0.5;
    c.fillStyle = "rgba(246,120,90,.9)";
    c.fill(blob(x, y, R * 0.32, R * 0.24, r, 0.2, 7, a));
    for (let j = 0; j < 4; j++) dot(c, x + (r() - 0.5) * R * 0.3, y + (r() - 0.5) * R * 0.3, 1.3, [250, 226, 150], 0.95);
  }
  spot(c, 0, 0, R * 0.25, [255, 190, 170], 0.6);
  spot(c, -R * 0.4, -R * 0.45, R * 0.4, [255, 255, 255], 0.3);
}

function basil(c: Ctx, r: Rand) {
  const L = 20 + r() * 6, W = 11 + r() * 3;
  const p = new Path2D();
  p.moveTo(0, -L);
  p.bezierCurveTo(W * 1.2, -L * 0.4, W * 0.9, L * 0.6, 0, L);
  p.bezierCurveTo(-W * 0.9, L * 0.6, -W * 1.2, -L * 0.4, 0, -L);
  const g = c.createLinearGradient(-W, -L, W, L);
  g.addColorStop(0, "#5C9E3A");
  g.addColorStop(1, "#24561A");
  c.fillStyle = g;
  c.fill(p);
  c.strokeStyle = "rgba(170,220,130,.6)";
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(0, -L * 0.85);
  c.quadraticCurveTo(1.5, 0, 0, L * 0.95);
  c.stroke();
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(0, i * L * 0.3);
    c.quadraticCurveTo(W * 0.4 * Math.sign(i || 1), i * L * 0.3 - 4, W * 0.7 * Math.sign(i || 1), i * L * 0.3 - 7);
    c.stroke();
  }
  spot(c, -W * 0.3, -L * 0.3, W * 0.6, [255, 255, 255], 0.2);
}

function pineapple(c: Ctx, r: Rand) {
  const w = 15 + r() * 4, h = 11 + r() * 3;
  const p = new Path2D();
  p.moveTo(-w, -h * 0.6);
  p.lineTo(w, -h);
  p.lineTo(w * 0.8, h);
  p.lineTo(-w * 0.8, h * 0.8);
  p.closePath();
  const g = c.createLinearGradient(-w, -h, w, h);
  g.addColorStop(0, "#FFE27A");
  g.addColorStop(1, "#E9B436");
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  c.strokeStyle = "rgba(200,140,30,.45)";
  c.lineWidth = 0.9;
  for (let i = -4; i <= 4; i++) {
    c.beginPath();
    c.moveTo(i * 4, -h);
    c.lineTo(i * 4 + 3, h);
    c.stroke();
  }
  spot(c, w * 0.7, 0, w * 0.6, [190, 110, 20], 0.35);
  c.restore();
}

function sausage(c: Ctx, r: Rand) {
  const R = 14 + r() * 3;
  const g = c.createRadialGradient(-R * 0.3, -R * 0.3, 0, 0, 0, R);
  g.addColorStop(0, "#D69A78");
  g.addColorStop(0.75, "#B26E4E");
  g.addColorStop(1, "#6E3A22");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, R, R * 0.92, 0, 0, TAU);
  c.fill();
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R * 0.78;
    dot(c, Math.cos(a) * d, Math.sin(a) * d, 0.8 + r() * 1.3, r() < 0.5 ? [240, 205, 180] : [120, 50, 30], 0.7);
  }
  spot(c, -R * 0.35, -R * 0.4, R * 0.45, [255, 240, 230], 0.3);
}

function prawn(c: Ctx, r: Rand) {
  c.save();
  c.lineCap = "round";
  const R = 14 + r() * 3;
  c.beginPath();
  c.arc(0, 0, R, -0.2, Math.PI * 1.35);
  c.lineWidth = 12;
  c.strokeStyle = "#E86F4A";
  c.stroke();
  c.lineWidth = 7;
  c.strokeStyle = "#F7A27E";
  c.stroke();
  c.strokeStyle = "rgba(255,240,230,.85)";
  c.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const a = -0.1 + i * 0.42;
    c.beginPath();
    c.moveTo(Math.cos(a) * (R - 5), Math.sin(a) * (R - 5));
    c.lineTo(Math.cos(a) * (R + 5), Math.sin(a) * (R + 5));
    c.stroke();
  }
  c.fillStyle = "#C8452A";
  c.beginPath();
  c.moveTo(R, -3);
  c.lineTo(R + 9, -9);
  c.lineTo(R + 7, 1);
  c.closePath();
  c.fill();
  c.restore();
}

export function drawPiece(c: Ctx, visual: string, name: string, r: Rand) {
  switch (visual) {
    case "pepperoni":
      return pepperoni(c, r);
    case "chicken":
      return chicken(c, r);
    case "beef":
      return beef(c, r);
    case "pepper_green":
      return pepperStrip(c, r, [44, 122, 38], [160, 206, 100]);
    case "pepper_red":
      return pepperStrip(c, r, [204, 30, 24], [244, 120, 96]);
    case "capsicum":
      return capsicum(c, r);
    case "onion":
      return onion(c, r);
    case "olive":
      return olive(c, r, /green/i.test(name));
    case "mushroom":
      return mushroom(c, r);
    case "jalapeno":
      return slicedRing(c, r, 13 + r() * 3, [48, 108, 30], [176, 206, 110], 5);
    case "chilli":
      return slicedRing(c, r, 8 + r() * 2, [190, 24, 18], [236, 90, 60], 3);
    case "corn":
      return corn(c, r);
    case "paneer":
      return paneer(c, r);
    case "tomato":
      return tomato(c, r);
    case "basil":
      return basil(c, r);
    case "pineapple":
      return pineapple(c, r);
    case "sausage":
      return sausage(c, r);
    case "prawn":
      return prawn(c, r);
    default: {
      const R = 14 + r() * 4;
      const g = c.createRadialGradient(-4, -4, 0, 0, 0, R);
      g.addColorStop(0, "#F3CF7A");
      g.addColorStop(1, "#C98F2E");
      c.fillStyle = g;
      c.fill(blob(0, 0, R, R * 0.8, r, 0.3, 8));
    }
  }
}

// ───────── sprites (pre-rendered pieces + their soft shadows) ─────────
export interface Sprite {
  img: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  /** size in units */
  size: number;
}
const VARIANTS = 6;
const spriteCache = new Map<string, Sprite[]>();

/** `u` = device pixels per unit the sprites will be drawn at */
export function spritesFor(visual: string, name: string, u: number): Sprite[] {
  const key = `${visual}|${/green/i.test(name) ? "g" : ""}|${u}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const out: Sprite[] = [];
  const R = (PIECE_R[visual] ?? 22) * 1.45 * pieceSize(visual);
  const margin = Math.ceil(8 * u) + 4;
  const px = Math.ceil(2 * R * u) + margin * 2;
  for (let v = 0; v < VARIANTS; v++) {
    const img = makeCanvas(px);
    const c = ctxOf(img);
    c.setTransform(u * pieceSize(visual), 0, 0, u * pieceSize(visual), px / 2, px / 2);
    drawPiece(c, visual, name, rng(hashStr(visual) + v * 977));
    const shadow = makeCanvas(px);
    const s = ctxOf(shadow);
    s.shadowColor = "rgba(0,0,0,1)";
    s.shadowBlur = 5 * u;
    s.shadowOffsetX = px;
    s.drawImage(img, -px, 0);
    out.push({ img, shadow, size: px / u });
  }
  spriteCache.set(key, out);
  return out;
}

/** Scatter points for one topping; the first n stay put when more are added */
const scatterCache = new Map<string, { r: Rand; pts: { x: number; y: number; rot: number; v: number }[] }>();
export function scatter(id: string, n: number, spec: BaseSpec, visual: string) {
  const key = `${id}|${spec.shape}`;
  let s = scatterCache.get(key);
  if (!s) {
    s = { r: rng(hashStr(key)), pts: [] };
    scatterCache.set(key, s);
  }
  if (s.pts.length < n) {
    const pad = (PIECE_R[visual] ?? 20) * pieceSize(visual) * 0.55;
    const pick = sampler(spec, pad);
    const r = s.r;
    while (s.pts.length < n) {
      let best = pick(r);
      let bestD = -1;
      for (let k = 0; k < 12; k++) {
        const cnd = k ? pick(r) : best;
        let d = Infinity;
        for (const p of s.pts) d = Math.min(d, (p.x - cnd[0]) ** 2 + (p.y - cnd[1]) ** 2);
        if (d > bestD) {
          bestD = d;
          best = cnd;
        }
      }
      s.pts.push({ x: best[0], y: best[1], rot: r() * TAU, v: Math.floor(r() * VARIANTS) });
    }
  }
  return s.pts.slice(0, n);
}

// ───────── tile thumbnails ─────────
const thumbCache = new Map<string, string>();
export type ThumbKind = { kind: "piece"; visual: string; name: string } | { kind: "sauce"; name: string } | { kind: "cheese"; name: string } | { kind: "crust"; thin: boolean; rect?: boolean };

/** Same as thumbURL, but queued so a screen full of tiles doesn't freeze the tap that opened it */
const thumbQueue: (() => void)[] = [];
let thumbBusy = false;
export function thumbLater(t: ThumbKind, cb: (url: string) => void) {
  const hit = thumbCache.get(JSON.stringify(t) + 128);
  if (hit) return cb(hit);
  thumbQueue.push(() => cb(thumbURL(t)));
  if (thumbBusy) return;
  thumbBusy = true;
  const run = () => {
    const job = thumbQueue.shift();
    if (!job) {
      thumbBusy = false;
      return;
    }
    job();
    setTimeout(run, 0);
  };
  setTimeout(run, 0);
}

/** Data-URL picture of an ingredient for the round option tiles */
export function thumbURL(t: ThumbKind, px = 128): string {
  if (typeof document === "undefined") return "";
  const key = JSON.stringify(t) + px;
  const hit = thumbCache.get(key);
  if (hit) return hit;
  const cv = makeCanvas(px);
  const c = ctxOf(cv);
  const u = px / 100; // thumbs are 100×100 units
  c.setTransform(u, 0, 0, u, px / 2, px / 2);
  if (t.kind === "piece") {
    const R = PIECE_R[t.visual] ?? 20;
    const big = R > 30;
    const small = R < 18;
    const layout: [number, number][] = small
      ? [[-14, -12], [12, -14], [-16, 12], [14, 10], [0, 0], [-1, 22], [2, -26]]
      : big && !(t.visual.startsWith("pepper_") || t.visual === "onion")
        ? [[-12, -6], [12, 8]]
        : [[-14, -9], [13, -11], [0, 13]];
    const strip = t.visual.startsWith("pepper_") || t.visual === "onion";
    const f = strip ? 0.78 : big ? 30 / R : small ? 1.25 : 24 / R;
    layout.forEach(([x, y], i) => {
      c.save();
      c.shadowColor = "rgba(0,0,0,.45)";
      c.shadowBlur = 4 * u;
      c.shadowOffsetY = 2 * u;
      c.translate(x, y);
      c.rotate(i * 1.7 + 0.4);
      c.scale(f, f);
      drawPiece(c, t.visual, t.name, rng(hashStr(t.visual) + i * 977));
      c.restore();
    });
  } else if (t.kind === "sauce") {
    const col = sauceColors(t.name);
    const p = wobbly(0, 0, 36, 4, 0.04);
    c.save();
    c.shadowColor = "rgba(0,0,0,.45)";
    c.shadowBlur = 5 * u;
    c.shadowOffsetY = 2 * u;
    c.fillStyle = rgba(col.base);
    c.fill(p);
    c.restore();
    c.save();
    c.clip(p);
    const g = c.createRadialGradient(-10, -12, 0, 0, 0, 38);
    g.addColorStop(0, rgba(col.light));
    g.addColorStop(1, rgba(col.dark));
    c.fillStyle = g;
    c.fillRect(-40, -40, 80, 80);
    c.lineWidth = 3;
    c.lineCap = "round";
    c.beginPath();
    for (let a = 0; a < 3.2 * TAU; a += 0.1) {
      const rr = (a / TAU) * 10;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.strokeStyle = rgba(col.light, 0.55);
    c.stroke();
    if (col.herbs) {
      const r = rng(5);
      for (let i = 0; i < 26; i++) dot(c, (r() - 0.5) * 60, (r() - 0.5) * 60, 0.6 + r() * 0.8, [40, 62, 20], 0.6);
    }
    spot(c, -12, -14, 12, [255, 255, 255], 0.35);
    c.restore();
  } else if (t.kind === "cheese") {
    const style = cheeseStyle(t.name);
    const r = rng(9);
    c.save();
    c.shadowColor = "rgba(0,0,0,.4)";
    c.shadowBlur = 4 * u;
    c.shadowOffsetY = 2 * u;
    if (style === "cheddar") {
      c.lineCap = "round";
      for (let i = 0; i < 70; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 30;
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        const b = r() * TAU;
        c.beginPath();
        c.moveTo(x - Math.cos(b) * 7, y - Math.sin(b) * 7);
        c.lineTo(x + Math.cos(b) * 7, y + Math.sin(b) * 7);
        c.lineWidth = 4;
        c.strokeStyle = rgba(mix([236, 146, 30], [252, 200, 86], r()));
        c.stroke();
      }
    } else if (style === "parm") {
      for (let i = 0; i < 260; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 30;
        dot(c, Math.cos(a) * d, Math.sin(a) * d, 0.8 + r() * 1.4, [250, 242, 214], 1);
      }
    } else {
      // a ball / pile of cheese
      const n = style === "crumble" ? 9 : 7;
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 20;
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        const rr = style === "crumble" ? 9 + r() * 4 : 14 + r() * 5;
        const g = c.createRadialGradient(x - rr * 0.3, y - rr * 0.35, 0, x, y, rr);
        g.addColorStop(0, "#FFFDF3");
        g.addColorStop(0.7, style === "crumble" ? "#F2EEDF" : "#FAEBC4");
        g.addColorStop(1, style === "crumble" ? "#DCD5BF" : "#E8CB86");
        c.fillStyle = g;
        c.fill(blob(x, y, rr, rr * 0.85, r, 0.3, 8));
      }
    }
    c.restore();
  } else {
    const f = (t.rect ? 0.088 : 0.098);
    c.save();
    c.scale(f, f);
    c.translate(-MID, -MID);
    paintBase(c, u * f, { shape: t.rect ? "RECT" : "ROUND", thin: t.thin });
    c.restore();
  }
  const url = cv.toDataURL("image/png");
  thumbCache.set(key, url);
  return url;
}
