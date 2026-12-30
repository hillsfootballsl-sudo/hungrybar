// Realistic drawings for the juice, mini sub and sandwich builders, on <canvas>.
// Same style as the pizza (lib/pizzaPaint.ts): meat and veg are the very same photo-like pieces.
// Everything is drawn in "units": the picture is 1000×1000 units with the centre at 500,500.
import { optionsOf } from "./build";
import {
  blob, ctxOf, dot, grain, hashStr, makeCanvas, mix, mottle, rgba, rng, roundRect, spot, spritesFor, TAU, thumbURL,
  type Ctx, type Rand, type RGB,
} from "./pizzaPaint";
import type { Catalog, CatProduct } from "./types";

export interface JuiceSpec {
  kind: "JUICE";
  fruits: { visual: string; parts: number }[];
  ice: number; // 0 none, 1 less, 2 normal
  extras: { visual: string; n: number }[];
}
export interface BreadSpec {
  kind: "SUB" | "SANDWICH";
  toasted: boolean;
  layers: { id: string; visual: string; name: string; group: string; n: number }[];
}
export type BuildSpec = JuiceSpec | BreadSpec;

/** What to draw for a build */
export function buildSpec(cat: Catalog, product: CatProduct, build: Record<string, number>): BuildSpec {
  const t = product.build!.type;
  const opts = optionsOf(cat, t);
  const on = (o: { id: string }) => Math.max(0, Math.floor(build[o.id] ?? 0));
  if (t === "JUICE") {
    const ice = opts.find((o) => o.group === "ICE" && on(o));
    return {
      kind: "JUICE",
      fruits: opts.filter((o) => o.group === "FRUIT" && on(o)).map((o) => ({ visual: o.visual, parts: on(o) })),
      ice: ice ? (/0$/.test(ice.visual) || /^no/i.test(ice.name) ? 0 : /1$/.test(ice.visual) || /less/i.test(ice.name) ? 1 : 2) : 2,
      extras: opts.filter((o) => o.group === "EXTRA" && on(o)).map((o) => ({ visual: o.visual, n: on(o) })),
    };
  }
  const bread = opts.find((o) => o.group === "BREAD" && on(o));
  return {
    kind: t,
    toasted: !bread || (bread.visual !== "soft" && !/soft|not toasted/i.test(bread.name)),
    layers: opts.filter((o) => ["SAUCE", "MEAT", "CHEESE", "VEG"].includes(o.group) && on(o)).map((o) => ({ id: o.id, visual: o.visual, name: o.name, group: o.group, n: on(o) })),
  };
}

export const specKey = (s: BuildSpec) => JSON.stringify(s);

// ───────── colours ─────────
const FRUIT: Record<string, { juice: RGB; light: RGB; alpha: number }> = {
  watermelon: { juice: [228, 58, 80], light: [255, 150, 160], alpha: 0.86 },
  papaya: { juice: [246, 126, 50], light: [255, 190, 125], alpha: 0.93 },
  pineapple: { juice: [244, 204, 66], light: [255, 238, 150], alpha: 0.84 },
  mango: { juice: [250, 158, 28], light: [255, 208, 112], alpha: 0.96 },
  avocado: { juice: [170, 196, 92], light: [224, 238, 166], alpha: 0.98 },
  passion: { juice: [242, 172, 36], light: [255, 216, 120], alpha: 0.88 },
  strawberry: { juice: [218, 42, 70], light: [255, 132, 152], alpha: 0.94 },
};
const fruitCol = (v: string) => FRUIT[v] ?? { juice: [240, 150, 60] as RGB, light: [255, 210, 150] as RGB, alpha: 0.9 };

// ───────── small pictures: fruit, sugar, ice, bread ─────────
// Each draws centred on 0,0 in about a 100×100 box.

function leaf(c: Ctx, len: number, wid: number, col: RGB, r: Rand) {
  const p = new Path2D();
  p.moveTo(0, 0);
  p.bezierCurveTo(len * 0.25, -wid, len * 0.75, -wid * 0.9, len, 0);
  p.bezierCurveTo(len * 0.75, wid * 0.9, len * 0.25, wid, 0, 0);
  const g = c.createLinearGradient(0, -wid, 0, wid);
  g.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.18)));
  g.addColorStop(1, rgba(mix(col, [0, 0, 0], 0.25)));
  c.fillStyle = g;
  c.fill(p);
  c.strokeStyle = rgba(mix(col, [255, 255, 255], 0.45), 0.8);
  c.lineWidth = Math.max(0.6, wid * 0.08);
  c.beginPath();
  c.moveTo(len * 0.05, 0);
  c.quadraticCurveTo(len * 0.5, -wid * 0.08, len * 0.95, 0);
  c.stroke();
  for (let i = 1; i < 5; i++) {
    const x = (len * i) / 5;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + len * 0.12, -wid * 0.55 * (0.8 + r() * 0.3));
    c.moveTo(x, 0);
    c.lineTo(x + len * 0.12, wid * 0.55 * (0.8 + r() * 0.3));
    c.lineWidth = Math.max(0.4, wid * 0.04);
    c.stroke();
  }
}

function watermelon(c: Ctx, r: Rand) {
  // a wedge: red flesh, pale rind, green skin, black seeds
  const cx = 0, cy = -34, R = 74, a0 = Math.PI * 0.27, a1 = Math.PI * 0.73;
  const sector = (rr: number) => {
    const p = new Path2D();
    p.moveTo(cx, cy);
    p.arc(cx, cy, rr, a0, a1);
    p.closePath();
    return p;
  };
  c.fillStyle = "#2E6B22";
  c.fill(sector(R));
  c.fillStyle = "#7FB548";
  c.fill(sector(R - 5));
  c.fillStyle = "#E6F0C8";
  c.fill(sector(R - 9));
  const g = c.createRadialGradient(cx, cy, 4, cx, cy, R - 12);
  g.addColorStop(0, "#FF5D6C");
  g.addColorStop(0.75, "#F0384F");
  g.addColorStop(1, "#E85A66");
  c.fillStyle = g;
  c.fill(sector(R - 13));
  c.save();
  c.clip(sector(R - 13));
  for (let i = 0; i < 40; i++) dot(c, cx + (r() - 0.5) * 120, cy + 10 + r() * 60, 0.8 + r() * 1.4, [255, 190, 195], 0.5);
  for (let i = 0; i < 9; i++) {
    const a = a0 + 0.12 + r() * (a1 - a0 - 0.24), d = 28 + r() * 26;
    c.save();
    c.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
    c.rotate(a - Math.PI / 2);
    c.fillStyle = "#1E1410";
    c.fill(blob(0, 0, 2.6, 4.4, r, 0.2, 6));
    dot(c, -0.8, -1.5, 0.9, [255, 255, 255], 0.5);
    c.restore();
  }
  c.restore();
}

function papaya(c: Ctx, r: Rand) {
  const outer = blob(0, 0, 46, 33, r, 0.08, 10, -0.35);
  c.fillStyle = "#8BA23A";
  c.fill(outer);
  const flesh = blob(0, 0, 41, 28, r, 0.06, 10, -0.35);
  const g = c.createRadialGradient(-6, -6, 2, 0, 0, 44);
  g.addColorStop(0, "#FFB066");
  g.addColorStop(0.7, "#F7803A");
  g.addColorStop(1, "#E8692A");
  c.fillStyle = g;
  c.fill(flesh);
  c.fillStyle = "#F9A15A";
  c.fill(blob(2, 1, 22, 12, r, 0.15, 9, -0.35));
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    const x = 2 + Math.cos(a) * 17 * d, y = 1 + Math.sin(a) * 8 * d;
    dot(c, x, y, 2.4 + r() * 0.8, [26, 18, 14], 1);
    dot(c, x - 0.7, y - 0.8, 0.8, [255, 255, 255], 0.5);
  }
  spot(c, -18, -12, 14, [255, 255, 255], 0.22);
}

function pineapple(c: Ctx, r: Rand) {
  // a ring slice: golden flesh, pale core, rough skin edge
  c.fillStyle = "#9C7A2C";
  c.beginPath();
  c.arc(0, 0, 44, 0, TAU);
  c.fill();
  const g = c.createRadialGradient(-8, -8, 4, 0, 0, 42);
  g.addColorStop(0, "#FFE680");
  g.addColorStop(0.8, "#F6CB3C");
  g.addColorStop(1, "#E8B22A");
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 39, 0, TAU);
  c.fill();
  c.strokeStyle = "rgba(255,250,210,.55)";
  c.lineWidth = 0.9;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU + r() * 0.05;
    c.beginPath();
    c.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
    c.lineTo(Math.cos(a) * 37, Math.sin(a) * 37);
    c.stroke();
  }
  c.fillStyle = "#FFF3B8";
  c.beginPath();
  c.arc(0, 0, 11, 0, TAU);
  c.fill();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    dot(c, Math.cos(a) * 41.5, Math.sin(a) * 41.5, 1.6, [70, 50, 20], 0.7);
  }
  spot(c, -14, -16, 14, [255, 255, 255], 0.25);
}

function mango(c: Ctx, r: Rand) {
  // a whole ripe mango: kidney shape, red blush by the stem fading to yellow-green
  const p = new Path2D();
  p.moveTo(-6, -40);
  p.bezierCurveTo(26, -44, 46, -16, 42, 10);
  p.bezierCurveTo(38, 36, 14, 46, -8, 44);
  p.bezierCurveTo(-34, 42, -44, 20, -38, -2);
  p.bezierCurveTo(-34, -18, -24, -18, -22, -28);
  p.bezierCurveTo(-20, -36, -14, -39, -6, -40);
  const g = c.createLinearGradient(-36, -40, 36, 44);
  g.addColorStop(0, "#C42F1F");
  g.addColorStop(0.32, "#EE6F1E");
  g.addColorStop(0.68, "#F6B428");
  g.addColorStop(1, "#AFC13A");
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  spot(c, 30, 34, 42, [90, 50, 0], 0.28);
  spot(c, -14, -16, 20, [255, 255, 255], 0.32);
  for (let i = 0; i < 16; i++) dot(c, (r() - 0.5) * 70, (r() - 0.5) * 70, 0.9, [255, 236, 170], 0.55);
  c.restore();
  c.strokeStyle = "#5B3A1E";
  c.lineWidth = 4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-8, -39);
  c.lineTo(-12, -49);
  c.stroke();
  const leaf = new Path2D();
  leaf.moveTo(-11, -47);
  leaf.quadraticCurveTo(4, -62, 26, -54);
  leaf.quadraticCurveTo(8, -42, -11, -47);
  c.fillStyle = "#3F7D25";
  c.fill(leaf);
  c.strokeStyle = "rgba(220,255,190,.5)";
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-9, -47);
  c.quadraticCurveTo(8, -53, 24, -54);
  c.stroke();
}

function avocado(c: Ctx, r: Rand) {
  const shape = (k: number) => {
    const p = new Path2D();
    p.moveTo(0, -42 * k);
    p.bezierCurveTo(22 * k, -42 * k, 22 * k, -14 * k, 32 * k, 8 * k);
    p.bezierCurveTo(44 * k, 34 * k, 22 * k, 50 * k, 0, 50 * k);
    p.bezierCurveTo(-22 * k, 50 * k, -44 * k, 34 * k, -32 * k, 8 * k);
    p.bezierCurveTo(-22 * k, -14 * k, -22 * k, -42 * k, 0, -42 * k);
    return p;
  };
  c.fillStyle = "#2B3F14";
  c.fill(shape(1));
  const g = c.createRadialGradient(0, 14, 6, 0, 8, 46);
  g.addColorStop(0, "#F1EFA4");
  g.addColorStop(0.55, "#D3E084");
  g.addColorStop(1, "#7DB040");
  c.fillStyle = g;
  c.fill(shape(0.9));
  const pg = c.createRadialGradient(-5, 12, 2, 0, 18, 17);
  pg.addColorStop(0, "#B97E4E");
  pg.addColorStop(1, "#6E4325");
  c.fillStyle = pg;
  c.beginPath();
  c.arc(0, 18, 16, 0, TAU);
  c.fill();
  spot(c, -5, 12, 6, [255, 255, 255], 0.5);
  void r;
}

function passion(c: Ctx, r: Rand) {
  c.fillStyle = "#4E2147";
  c.beginPath();
  c.arc(0, 0, 44, 0, TAU);
  c.fill();
  c.fillStyle = "#F4E7D2";
  c.beginPath();
  c.arc(0, 0, 38, 0, TAU);
  c.fill();
  const g = c.createRadialGradient(-6, -6, 3, 0, 0, 36);
  g.addColorStop(0, "#FFD34D");
  g.addColorStop(1, "#E99A16");
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 35, 0, TAU);
  c.fill();
  for (let i = 0; i < 30; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 30;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    dot(c, x, y, 4, [255, 200, 70], 0.7);
    dot(c, x, y, 2.2, [30, 20, 12], 1);
  }
  spot(c, -12, -14, 12, [255, 255, 255], 0.3);
}

function strawberry(c: Ctx, r: Rand) {
  const p = new Path2D();
  p.moveTo(0, 44);
  p.bezierCurveTo(-30, 30, -40, -6, -30, -24);
  p.bezierCurveTo(-18, -38, 18, -38, 30, -24);
  p.bezierCurveTo(40, -6, 30, 30, 0, 44);
  const g = c.createRadialGradient(-10, -10, 4, 0, 0, 50);
  g.addColorStop(0, "#FF5A6E");
  g.addColorStop(0.7, "#D8203E");
  g.addColorStop(1, "#A3122A");
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  for (let y = -22; y < 40; y += 9)
    for (let x = -30; x < 30; x += 9) {
      const px = x + (Math.round(y / 9) % 2 ? 4.5 : 0) + (r() - 0.5) * 2;
      dot(c, px, y + (r() - 0.5) * 2, 1.3, [255, 220, 120], 0.9);
    }
  c.restore();
  for (let i = 0; i < 6; i++) {
    c.save();
    c.translate(0, -30);
    c.rotate(-Math.PI / 2 + (i - 2.5) * 0.5);
    leaf(c, 24, 6, [58, 132, 40], r);
    c.restore();
  }
  spot(c, -14, -12, 12, [255, 255, 255], 0.3);
}

function lime(c: Ctx, r: Rand) {
  c.fillStyle = "#3F8A22";
  c.beginPath();
  c.arc(0, 0, 44, 0, TAU);
  c.fill();
  c.fillStyle = "#EAF2C9";
  c.beginPath();
  c.arc(0, 0, 39, 0, TAU);
  c.fill();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const p = new Path2D();
    p.moveTo(Math.cos(a + 0.06) * 5, Math.sin(a + 0.06) * 5);
    p.arc(0, 0, 35, a + 0.08, a + TAU / 9 - 0.08);
    p.closePath();
    const g = c.createRadialGradient(0, 0, 4, 0, 0, 36);
    g.addColorStop(0, "#E6F3A8");
    g.addColorStop(1, "#B5D65C");
    c.fillStyle = g;
    c.fill(p);
  }
  for (let i = 0; i < 20; i++) {
    const a = r() * TAU, d = 10 + r() * 22;
    dot(c, Math.cos(a) * d, Math.sin(a) * d, 1.2, [255, 255, 240], 0.55);
  }
}

function mint(c: Ctx, r: Rand) {
  c.strokeStyle = "#4C7A2E";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, 44);
  c.quadraticCurveTo(4, 0, -2, -40);
  c.stroke();
  const leaves: [number, number, number, number][] = [
    [-2, -40, -1.6, 26], [0, -24, -2.6, 30], [2, -22, -0.5, 30], [2, -4, -2.7, 32], [3, -2, -0.4, 32], [3, 18, -2.8, 26], [3, 20, -0.3, 26],
  ];
  for (const [x, y, a, len] of leaves) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    leaf(c, len, len * 0.42, [62, 150, 58], r);
    c.restore();
  }
}

function soda(c: Ctx, r: Rand) {
  for (let i = 0; i < 16; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 34;
    const x = Math.cos(a) * d, y = Math.sin(a) * d, rr = 3 + r() * 9;
    c.fillStyle = "rgba(200,235,255,.25)";
    c.beginPath();
    c.arc(x, y, rr, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 1.4;
    c.stroke();
    dot(c, x - rr * 0.35, y - rr * 0.35, rr * 0.25, [255, 255, 255], 0.9);
  }
}

function cube(c: Ctx, x: number, y: number, s: number, rot: number, fill: string, edge: string) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const p = roundRect(-s / 2, -s / 2, s, s, s * 0.2);
  c.fillStyle = fill;
  c.fill(p);
  c.strokeStyle = edge;
  c.lineWidth = s * 0.06;
  c.stroke(p);
  c.fillStyle = "rgba(255,255,255,.55)";
  c.fill(roundRect(-s / 2 + s * 0.14, -s / 2 + s * 0.12, s * 0.42, s * 0.14, s * 0.07));
  c.restore();
}

function strike(c: Ctx) {
  c.strokeStyle = "#E8472C";
  c.lineWidth = 6;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-34, 34);
  c.lineTo(34, -34);
  c.stroke();
}

function sugar(c: Ctx, n: number) {
  const pos: [number, number][] = n <= 1 ? [[0, 4]] : n === 2 ? [[-14, 10], [14, -2]] : [[-18, 14], [16, 12], [0, -14]];
  for (const [x, y] of pos) {
    c.save();
    c.shadowColor = "rgba(0,0,0,.35)";
    c.shadowBlur = 4;
    c.shadowOffsetY = 2;
    cube(c, x, y, 30, (x + y) * 0.01, "#FBF8F1", "rgba(200,190,170,.9)");
    c.restore();
    const r = rng(x * 7 + y);
    for (let i = 0; i < 18; i++) dot(c, x + (r() - 0.5) * 24, y + (r() - 0.5) * 24, 0.8, [220, 212, 196], 0.9);
  }
  if (n === 0) strike(c);
}

function ice(c: Ctx, n: number) {
  const pos: [number, number][] = n <= 1 ? [[-12, 8], [14, -6]] : [[-16, 12], [16, 10], [-10, -16], [14, -18]];
  for (const [x, y] of n === 0 ? [[0, 0] as [number, number]] : pos) cube(c, x, y, 30, (x - y) * 0.012, "rgba(210,236,255,.55)", "rgba(255,255,255,.95)");
  if (n === 0) strike(c);
}

function rollPiece(c: Ctx, toasted: boolean, r: Rand) {
  const p = blob(0, 0, 44, 22, r, 0.05, 12, -0.15);
  const g = c.createLinearGradient(0, -24, 0, 24);
  if (toasted) {
    g.addColorStop(0, "#D58A3A");
    g.addColorStop(1, "#8A4C1C");
  } else {
    g.addColorStop(0, "#F6D59A");
    g.addColorStop(1, "#D9A35C");
  }
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  if (toasted) {
    c.strokeStyle = "rgba(70,30,8,.55)";
    c.lineWidth = 4;
    for (let x = -50; x < 60; x += 15) {
      c.beginPath();
      c.moveTo(x, -26);
      c.lineTo(x + 18, 26);
      c.stroke();
    }
  } else {
    for (let i = 0; i < 40; i++) dot(c, (r() - 0.5) * 80, (r() - 0.5) * 36, 0.9, [255, 252, 240], 0.75);
  }
  spot(c, -12, -10, 16, [255, 255, 255], 0.25);
  c.restore();
}

function dollop(c: Ctx, col: RGB, r: Rand) {
  const p = blob(0, 4, 34, 26, r, 0.15, 10);
  const g = c.createRadialGradient(-8, -6, 2, 0, 4, 36);
  g.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.35)));
  g.addColorStop(1, rgba(mix(col, [0, 0, 0], 0.15)));
  c.fillStyle = g;
  c.fill(p);
  c.strokeStyle = rgba(mix(col, [255, 255, 255], 0.5), 0.8);
  c.lineWidth = 3;
  c.beginPath();
  for (let a = 0; a < 2.4 * TAU; a += 0.15) {
    const rr = 4 + (a / TAU) * 9;
    c.lineTo(Math.cos(a) * rr, 2 + Math.sin(a) * rr * 0.75);
  }
  c.stroke();
  spot(c, -10, -6, 10, [255, 255, 255], 0.5);
}

/** A level scoop of whey protein powder */
function whey(c: Ctx, r: Rand) {
  // the scoop's handle
  c.strokeStyle = "#E9E4DA";
  c.lineWidth = 9;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(18, 14);
  c.lineTo(44, 40);
  c.stroke();
  // the cup of the scoop
  c.fillStyle = "#F4F1EA";
  c.beginPath();
  c.ellipse(-4, 6, 34, 22, 0, 0, TAU);
  c.fill();
  c.strokeStyle = "rgba(0,0,0,.18)";
  c.lineWidth = 2;
  c.stroke();
  // the powder, levelled with a little mound
  const p = blob(-4, -2, 28, 18, r, 0.12, 10);
  const g = c.createRadialGradient(-12, -10, 2, -4, 0, 32);
  g.addColorStop(0, "#FFF6E2");
  g.addColorStop(1, "#E7D3AE");
  c.fillStyle = g;
  c.fill(p);
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 22;
    dot(c, -4 + Math.cos(a) * d, -2 + Math.sin(a) * d * 0.6, 0.8 + r() * 1.2, [214, 190, 150], 0.5);
  }
  spot(c, -14, -8, 10, [255, 255, 255], 0.55);
}

/** Toasted cashew pieces */
function cashew(c: Ctx, r: Rand) {
  const nuts: [number, number, number][] = [[-14, -10, -0.5], [16, -6, 0.6], [0, 16, 2.4]];
  for (const [x, y, a] of nuts) {
    c.save();
    c.translate(x, y);
    c.rotate(a + (r() - 0.5) * 0.3);
    const p = new Path2D();
    p.moveTo(-18, -4);
    p.bezierCurveTo(-18, -22, 18, -24, 20, -2);
    p.bezierCurveTo(21, 12, 10, 16, 6, 8);
    p.bezierCurveTo(2, 0, -6, 4, -8, 10);
    p.bezierCurveTo(-12, 16, -18, 8, -18, -4);
    const g = c.createLinearGradient(-18, -20, 18, 14);
    g.addColorStop(0, "#F6DDA8");
    g.addColorStop(1, "#C98E4A");
    c.fillStyle = g;
    c.fill(p);
    c.strokeStyle = "rgba(110,60,20,.35)";
    c.lineWidth = 1.5;
    c.stroke(p);
    spot(c, -4, -10, 6, [255, 255, 255], 0.45);
    c.restore();
  }
}

const MAYO: RGB = [246, 240, 214];
const KETCHUP: RGB = [196, 36, 24];
const sauceRGB = (visual: string): RGB => (visual === "mayo" || /mayo|garlic|white/i.test(visual) ? MAYO : /bbq/i.test(visual) ? [96, 40, 18] : /chil|peri/i.test(visual) ? [214, 70, 20] : KETCHUP);

/** One option picture, centred in a 100×100 box */
export function drawOption(c: Ctx, visual: string, r: Rand) {
  switch (visual) {
    case "watermelon": return watermelon(c, r);
    case "papaya": return papaya(c, r);
    case "pineapple": return pineapple(c, r);
    case "mango": return mango(c, r);
    case "avocado": return avocado(c, r);
    case "passion": return passion(c, r);
    case "strawberry": return strawberry(c, r);
    case "lime": return lime(c, r);
    case "mint": return mint(c, r);
    case "soda": return soda(c, r);
    case "whey": return whey(c, r);
    case "cashew": return cashew(c, r);
    case "sugar0": case "sugar1": case "sugar2": case "sugar3": return sugar(c, Number(visual.slice(-1)));
    case "ice0": case "ice1": case "ice2": return ice(c, Number(visual.slice(-1)));
    case "toasted": return rollPiece(c, true, r);
    case "soft": return rollPiece(c, false, r);
    default:
      if (/sauce|mayo|ketchup/.test(visual)) return dollop(c, sauceRGB(visual), r);
      return dollop(c, [240, 170, 70], r);
  }
}

const PIZZA_PIECES = new Set(["chicken", "beef", "pepperoni", "onion", "pepper_green", "pepper_red", "capsicum", "olive", "mushroom", "jalapeno", "corn", "paneer", "tomato", "basil", "pineapple_chunk", "sausage", "prawn", "chilli"]);

// ───────── option thumbnails ─────────
const thumbs = new Map<string, string>();
export function optionThumbURL(visual: string, name: string, px = 128): string {
  if (typeof document === "undefined") return "";
  if (visual === "cheese") return thumbURL({ kind: "cheese", name }, px);
  if (PIZZA_PIECES.has(visual)) return thumbURL({ kind: "piece", visual, name }, px);
  if (visual === "tomato_sauce") return thumbURL({ kind: "sauce", name: "Tomato Sauce" }, px);
  const key = `${visual}|${px}`;
  const hit = thumbs.get(key);
  if (hit) return hit;
  const cv = makeCanvas(px);
  const c = ctxOf(cv);
  const u = px / 100;
  c.setTransform(u * 0.92, 0, 0, u * 0.92, px / 2, px / 2);
  c.save();
  c.shadowColor = "rgba(0,0,0,.45)";
  c.shadowBlur = 4 * u;
  c.shadowOffsetY = 2 * u;
  drawOption(c, visual, rng(hashStr(visual)));
  c.restore();
  const url = cv.toDataURL("image/png");
  thumbs.set(key, url);
  return url;
}
const queue: (() => void)[] = [];
let busy = false;
/** Queued, so a screen full of tiles doesn't freeze the tap that opened it */
export function optionThumbLater(visual: string, name: string, cb: (url: string) => void) {
  const hit = thumbs.get(`${visual}|128`);
  if (hit) return cb(hit);
  queue.push(() => cb(optionThumbURL(visual, name)));
  if (busy) return;
  busy = true;
  const run = () => {
    const job = queue.shift();
    if (!job) {
      busy = false;
      return;
    }
    job();
    setTimeout(run, 0);
  };
  setTimeout(run, 0);
}

// ───────── the juice ─────────
const G_TOP = 230, G_BOT = 850, G_TW = 205, G_BW = 166, RIM_RY = 30, BASE = 46;
const halfW = (y: number) => G_BW + ((G_TW - G_BW) * (G_BOT - y)) / (G_BOT - G_TOP);

function glassPath(inset = 0, top = G_TOP) {
  const p = new Path2D();
  const bot = G_BOT - (inset ? BASE : 0);
  p.moveTo(500 - halfW(top) + inset, top);
  p.lineTo(500 - halfW(bot) + inset, bot);
  p.ellipse(500, bot, halfW(bot) - inset, RIM_RY * 0.8, 0, Math.PI, 0, true);
  p.lineTo(500 + halfW(top) - inset, top);
  p.ellipse(500, top, halfW(top) - inset, RIM_RY, 0, 0, Math.PI, true);
  p.closePath();
  return p;
}

function straw(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, alpha: number) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  c.save();
  c.globalAlpha = alpha;
  c.translate(x0, y0);
  c.rotate(Math.atan2(y1 - y0, x1 - x0));
  const p = roundRect(0, -w / 2, len, w, w * 0.3);
  c.fillStyle = "#FFFDF8";
  c.fill(p);
  c.save();
  c.clip(p);
  c.fillStyle = "#E8472C";
  for (let x = -w; x < len + w; x += w * 1.6) {
    c.beginPath();
    c.moveTo(x, -w);
    c.lineTo(x + w * 0.7, -w);
    c.lineTo(x + w * 1.4, w);
    c.lineTo(x + w * 0.7, w);
    c.closePath();
    c.fill();
  }
  const g = c.createLinearGradient(0, -w / 2, 0, w / 2);
  g.addColorStop(0, "rgba(255,255,255,.55)");
  g.addColorStop(0.45, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,.28)");
  c.fillStyle = g;
  c.fillRect(-w, -w, len + 2 * w, 2 * w);
  c.restore();
  c.restore();
}

export function paintJuice(c: Ctx, s: JuiceSpec) {
  const r = rng(hashStr(specKey(s)));
  const fruits = s.fruits.length ? s.fruits : [{ visual: "", parts: 1 }];
  const soda = s.extras.some((e) => e.visual === "soda");
  const LIQ = soda ? 300 : 318; // juice surface
  const IB = G_BOT - BASE; // inside bottom

  // shadow on the table
  c.save();
  const sh = c.createRadialGradient(500, G_BOT + 22, 10, 500, G_BOT + 22, 280);
  sh.addColorStop(0, "rgba(0,0,0,.45)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = sh;
  c.beginPath();
  c.ellipse(500, G_BOT + 22, 290, 46, 0, 0, TAU);
  c.fill();
  c.restore();

  // back of the glass
  c.fillStyle = "rgba(255,255,255,.05)";
  c.fill(glassPath());

  // the juice: one band per fruit (bottom first), blended at the seams
  const liquid = glassPath(11, LIQ);
  c.save();
  c.clip(liquid);
  const total = fruits.reduce((n, f) => n + f.parts, 0);
  const top = LIQ - RIM_RY, bottom = IB + RIM_RY * 0.8;
  const span = bottom - top;
  const g = c.createLinearGradient(0, bottom, 0, top);
  let at = 0;
  const avgA = fruits.reduce((a, f) => a + fruitCol(f.visual).alpha * f.parts, 0) / total;
  fruits.forEach((f, i) => {
    const col = fruitCol(f.visual);
    const a = at / total, b = (at + f.parts) / total;
    const seam = 0.05;
    g.addColorStop(Math.min(1, i === 0 ? 0 : a + seam), rgba(mix(col.juice, [0, 0, 0], 0.08)));
    g.addColorStop(Math.max(0, Math.min(1, i === fruits.length - 1 ? 1 : b - seam)), rgba(col.juice));
    at += f.parts;
  });
  c.globalAlpha = avgA;
  c.fillStyle = g;
  c.fillRect(0, top - 40, 1000, span + 80);
  c.globalAlpha = 1;
  // pulp
  for (let i = 0; i < 420; i++) {
    const y = top + r() * span, x = 500 + (r() - 0.5) * 2 * halfW(y);
    const f = fruits[Math.min(fruits.length - 1, Math.floor(((bottom - y) / span) * fruits.length))];
    dot(c, x, y, 0.8 + r() * 2.2, r() < 0.5 ? fruitCol(f.visual).light : mix(fruitCol(f.visual).juice, [0, 0, 0], 0.25), 0.18 + r() * 0.2);
  }
  // round glass: darker at the sides, a soft light down the middle
  const sideShade = c.createLinearGradient(500 - G_TW, 0, 500 + G_TW, 0);
  sideShade.addColorStop(0, "rgba(0,0,0,.42)");
  sideShade.addColorStop(0.16, "rgba(0,0,0,.12)");
  sideShade.addColorStop(0.42, "rgba(255,255,255,.06)");
  sideShade.addColorStop(0.58, "rgba(255,255,255,.12)");
  sideShade.addColorStop(0.8, "rgba(0,0,0,.08)");
  sideShade.addColorStop(1, "rgba(0,0,0,.46)");
  c.fillStyle = sideShade;
  c.fillRect(0, top - 40, 1000, span + 80);
  // the surface, a little lighter, with froth
  const topCol = fruitCol(fruits[fruits.length - 1].visual);
  const sg = c.createLinearGradient(0, LIQ - RIM_RY, 0, LIQ + RIM_RY);
  sg.addColorStop(0, rgba(mix(topCol.light, [255, 255, 255], 0.15), 0.95));
  sg.addColorStop(1, rgba(topCol.juice, 0.9));
  c.fillStyle = sg;
  c.beginPath();
  c.ellipse(500, LIQ, halfW(LIQ) - 11, RIM_RY * 0.92, 0, 0, TAU);
  c.fill();
  for (let i = 0; i < (soda ? 160 : 70); i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    const x = 500 + Math.cos(a) * (halfW(LIQ) - 18) * d, y = LIQ + Math.sin(a) * RIM_RY * 0.85 * d;
    dot(c, x, y, 1 + r() * (soda ? 3.4 : 2.4), [255, 250, 240], 0.35 + r() * 0.35);
  }
  // soda: bubbles rising through
  if (soda)
    for (let i = 0; i < 90; i++) {
      const y = LIQ + 20 + r() * (IB - LIQ - 30), x = 500 + (r() - 0.5) * 1.8 * halfW(y);
      c.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.35})`;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(x, y, 1.5 + r() * 4, 0, TAU);
      c.stroke();
    }
  c.restore();

  // the straw, bent by the juice below the surface
  const sx0 = 548, sy0 = IB - 30, sx1 = 700, sy1 = 60;
  const t = (LIQ - sy0) / (sy1 - sy0);
  const sxL = sx0 + (sx1 - sx0) * t;
  c.save();
  c.clip(liquid);
  straw(c, sx0 + 16, sy0, sxL + 8, LIQ, 26, 0.5);
  c.restore();
  straw(c, sxL, LIQ - 4, sx1, sy1, 26, 1);

  // ice
  const cubes = s.ice === 0 ? 0 : s.ice === 1 ? 3 : 6;
  const spots: [number, number][] = [[-110, 8], [40, -2], [-30, 30], [118, 24], [-128, 70], [70, 56]];
  for (let i = 0; i < cubes; i++) {
    const [dx, dy] = spots[i];
    const x = 500 + dx * (halfW(LIQ) / 205), y = LIQ + dy;
    const sz = 74 + r() * 16;
    c.save();
    c.clip(glassPath(12));
    cube(c, x, y, sz, (r() - 0.5) * 0.8, rgba(mix(topCol.light, [255, 255, 255], 0.55), 0.55), "rgba(255,255,255,.75)");
    c.restore();
  }

  // mint on top
  const m = s.extras.find((e) => e.visual === "mint")?.n ?? 0;
  for (let i = 0; i < m * 3; i++) {
    c.save();
    c.translate(500 + (r() - 0.5) * 2 * (halfW(LIQ) - 70), LIQ + (r() - 0.5) * 30);
    c.rotate(r() * TAU);
    leaf(c, 46, 19, [58, 150, 56], r);
    c.restore();
  }

  // front of the glass: rim, walls, thick base, highlights, drops of condensation
  c.save();
  c.strokeStyle = "rgba(255,255,255,.4)";
  c.lineWidth = 3;
  c.stroke(glassPath());
  c.beginPath();
  c.ellipse(500, G_TOP, G_TW, RIM_RY, 0, 0, Math.PI);
  c.strokeStyle = "rgba(255,255,255,.75)";
  c.lineWidth = 5;
  c.stroke();
  const base = new Path2D();
  base.ellipse(500, G_BOT, G_BW, RIM_RY * 0.8, 0, 0, TAU);
  c.fillStyle = "rgba(255,255,255,.10)";
  c.fill(base);
  c.fillStyle = "rgba(255,255,255,.07)";
  c.fillRect(500 - G_BW, IB, G_BW * 2, BASE);
  const hl = c.createLinearGradient(500 - G_TW + 20, 0, 500 - G_TW + 64, 0);
  hl.addColorStop(0, "rgba(255,255,255,0)");
  hl.addColorStop(0.5, "rgba(255,255,255,.42)");
  hl.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = hl;
  c.beginPath();
  c.moveTo(500 - G_TW + 22, G_TOP + 30);
  c.lineTo(500 - G_TW + 66, G_TOP + 30);
  c.lineTo(500 - G_BW + 58, G_BOT - 50);
  c.lineTo(500 - G_BW + 18, G_BOT - 50);
  c.fill();
  c.fillStyle = "rgba(255,255,255,.22)";
  c.beginPath();
  c.moveTo(500 + G_TW - 40, G_TOP + 40);
  c.lineTo(500 + G_TW - 28, G_TOP + 40);
  c.lineTo(500 + G_BW - 22, G_BOT - 60);
  c.lineTo(500 + G_BW - 34, G_BOT - 60);
  c.fill();
  c.clip(glassPath());
  for (let i = 0; i < (s.ice ? 46 : 18); i++) {
    const y = LIQ + 30 + r() * (G_BOT - LIQ - 80), x = 500 + (r() - 0.5) * 1.8 * halfW(y);
    const rr = 2 + r() * 5;
    dot(c, x, y + rr * 0.3, rr, [0, 0, 0], 0.12);
    dot(c, x, y, rr, [255, 255, 255], 0.28);
    dot(c, x - rr * 0.35, y - rr * 0.35, rr * 0.35, [255, 255, 255], 0.75);
  }
  c.restore();

  // garnish on the rim: the main fruit, and lime if added
  const main = [...s.fruits].sort((a, b) => b.parts - a.parts)[0];
  const lime = s.extras.some((e) => e.visual === "lime");
  if (main) {
    c.save();
    c.translate(500 + G_TW - 22, G_TOP - 18);
    c.rotate(main.visual === "watermelon" || main.visual === "pineapple" ? 0.5 : 0.25);
    c.scale(1.5, 1.5);
    c.shadowColor = "rgba(0,0,0,.4)";
    c.shadowBlur = 10;
    c.shadowOffsetY = 4;
    drawOption(c, main.visual, rng(hashStr(main.visual)));
    c.restore();
  }
  if (lime) {
    c.save();
    c.translate(500 - G_TW + 28, G_TOP - 6);
    c.rotate(-0.35);
    c.scale(1.25, 1.25);
    c.shadowColor = "rgba(0,0,0,.4)";
    c.shadowBlur = 8;
    drawOption(c, "lime", rng(7));
    c.restore();
  }
  if (m) {
    c.save();
    c.translate(sx1 - 60, G_TOP - 40);
    c.rotate(-0.5);
    c.scale(1.2, 1.2);
    drawOption(c, "mint", rng(11));
    c.restore();
  }
}

// ───────── bread: mini sub and sandwich (open, seen from above) ─────────
function capsule(cx: number, cy: number, hw: number, hh: number) {
  return roundRect(cx - hw, cy - hh, hw * 2, hh * 2, hh * 0.95);
}
function slice(cx: number, cy: number, w: number, h: number) {
  // a sandwich-bread slice: square with the domed top of the loaf
  const p = new Path2D();
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, r = w * 0.07;
  p.moveTo(x0 + r, y1);
  p.lineTo(x1 - r, y1);
  p.quadraticCurveTo(x1, y1, x1, y1 - r);
  p.lineTo(x1, y0 + h * 0.2);
  p.bezierCurveTo(x1 + w * 0.06, y0 - h * 0.02, x1 - w * 0.12, y0 - h * 0.1, cx + w * 0.2, y0 - h * 0.04);
  p.quadraticCurveTo(cx, y0 + h * 0.03, cx - w * 0.2, y0 - h * 0.04);
  p.bezierCurveTo(x0 + w * 0.12, y0 - h * 0.1, x0 - w * 0.06, y0 - h * 0.02, x0, y0 + h * 0.2);
  p.lineTo(x0, y1 - r);
  p.quadraticCurveTo(x0, y1, x0 + r, y1);
  p.closePath();
  return p;
}

function crustFill(c: Ctx, p: Path2D, box: [number, number, number, number], toasted: boolean, seed: number) {
  const [x, y, w, h] = box;
  const g = c.createRadialGradient(x + w * 0.45, y + h * 0.35, 4, x + w / 2, y + h / 2, Math.max(w, h) * 0.62);
  if (toasted) {
    g.addColorStop(0, "#DA9443");
    g.addColorStop(0.6, "#B8702C");
    g.addColorStop(1, "#7C4318");
  } else {
    g.addColorStop(0, "#F3C77C");
    g.addColorStop(0.6, "#E0A65A");
    g.addColorStop(1, "#B57834");
  }
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  mottle(c, x, y, w, h, toasted ? 0.35 : 0.22, seed);
  grain(c, x, y, w, h, 0.14);
  const r = rng(seed);
  if (toasted) {
    // grill lines from the press
    c.strokeStyle = "rgba(64,26,6,.42)";
    c.lineWidth = Math.max(10, w * 0.022);
    c.lineCap = "round";
    for (let k = -h; k < w + h; k += w * 0.09) {
      c.beginPath();
      c.moveTo(x + k, y - 10);
      c.lineTo(x + k - h * 0.55, y + h + 10);
      c.stroke();
    }
    for (let i = 0; i < 14; i++) spot(c, x + r() * w, y + r() * h, 8 + r() * 18, [60, 24, 6], 0.25);
  } else {
    for (let i = 0; i < 160; i++) dot(c, x + r() * w, y + r() * h, 0.8 + r() * 1.6, [255, 252, 240], 0.55);
  }
  spot(c, x + w * 0.35, y + h * 0.3, Math.min(w, h) * 0.45, [255, 240, 210], 0.2);
  c.restore();
}

function crumbFill(c: Ctx, p: Path2D, box: [number, number, number, number], toasted: boolean, seed: number) {
  const [x, y, w, h] = box;
  const g = c.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, Math.max(w, h) * 0.6);
  g.addColorStop(0, toasted ? "#F1CF92" : "#FBF0D8");
  g.addColorStop(1, toasted ? "#D49A55" : "#EFD9AC");
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  const r = rng(seed);
  for (let i = 0; i < 520; i++) {
    const px = x + r() * w, py = y + r() * h, rr = 0.8 + r() * 3.2;
    dot(c, px, py + rr * 0.4, rr, [150, 110, 60], 0.12);
    dot(c, px, py, rr * 0.8, [255, 250, 236], 0.35);
  }
  grain(c, x, y, w, h, 0.1);
  c.restore();
}

/** where pieces go on the open bread (a spaced-out random scatter) */
function fillPoints(r: Rand, n: number, inside: (x: number, y: number) => boolean, box: [number, number, number, number], taken: { x: number; y: number }[]) {
  const [x0, y0, w, h] = box;
  const out: { x: number; y: number; rot: number; v: number }[] = [];
  for (let i = 0; i < n; i++) {
    let best: [number, number] = [x0 + w / 2, y0 + h / 2];
    let bestD = -1;
    for (let k = 0; k < 14; k++) {
      let px = 0, py = 0, tries = 0;
      do {
        px = x0 + r() * w;
        py = y0 + r() * h;
      } while (!inside(px, py) && ++tries < 30);
      let d = Infinity;
      for (const p of out) d = Math.min(d, (p.x - px) ** 2 + (p.y - py) ** 2);
      for (const p of taken) d = Math.min(d, ((p.x - px) ** 2 + (p.y - py) ** 2) * 2.2);
      if (d > bestD) {
        bestD = d;
        best = [px, py];
      }
    }
    out.push({ x: best[0], y: best[1], rot: r() * TAU, v: Math.floor(r() * 6) });
  }
  return out;
}

/** pieces for one portion on a mini sub / sandwich (veg kept light, like on the pizza) */
const BREAD_PIECES: Record<string, number> = { chicken: 15, beef: 30, pepperoni: 8, sausage: 18, prawn: 12, onion: 7, pepper_green: 6, pepper_red: 6, capsicum: 6, olive: 8, mushroom: 7, jalapeno: 7, corn: 24, tomato: 5, paneer: 12 };

export function paintBread(c: Ctx, s: BreadSpec, u: number) {
  const sub = s.kind === "SUB";
  const seed = hashStr(s.kind);
  const r = rng(hashStr(specKey(s)));

  // the two halves
  let back: Path2D, front: Path2D, face: Path2D;
  let backBox: [number, number, number, number], frontBox: [number, number, number, number], faceBox: [number, number, number, number];
  let inside: (x: number, y: number) => boolean;
  if (sub) {
    back = capsule(520, 318, 396, 104);
    backBox = [124, 214, 792, 208];
    front = capsule(500, 610, 430, 150);
    frontBox = [70, 460, 860, 300];
    face = capsule(500, 606, 404, 124);
    faceBox = [96, 482, 808, 248];
    inside = (x, y) => ((x - 500) / 380) ** 2 + ((y - 606) / 104) ** 2 < 1 || (Math.abs(x - 500) < 300 && Math.abs(y - 606) < 98);
  } else {
    back = slice(640, 330, 470, 430);
    backBox = [405, 115, 470, 430];
    front = slice(410, 600, 560, 520);
    frontBox = [130, 340, 560, 520];
    face = slice(410, 606, 514, 474);
    faceBox = [153, 369, 514, 474];
    inside = (x, y) => Math.abs(x - 410) < 225 && y > 410 && y < 830;
  }

  // each half casts its own soft shadow (the back slice sits at a slight angle)
  const shade = (p: Path2D, dy: number) => {
    c.save();
    c.shadowColor = "rgba(0,0,0,.45)";
    c.shadowBlur = 26 * u;
    c.shadowOffsetY = dy * u;
    c.fillStyle = "#3a2a1c";
    c.fill(p);
    c.restore();
  };
  c.save();
  if (!sub) {
    c.translate(640, 330);
    c.rotate(0.09);
    c.translate(-640, -330);
  }
  shade(back, 12);
  crustFill(c, back, backBox, s.toasted, seed);
  c.restore();
  shade(front, 16);
  crustFill(c, front, frontBox, s.toasted, seed + 1);
  crumbFill(c, face, faceBox, s.toasted, seed + 2);

  // spread first (a thin layer of each sauce)
  const sauces = s.layers.filter((l) => l.group === "SAUCE");
  c.save();
  c.clip(face);
  sauces.forEach((l, i) => {
    const col = sauceRGB(l.visual);
    const sr = rng(hashStr(l.id));
    for (let k = 0; k < 10 * l.n; k++) {
      const [x, y, w, h] = faceBox;
      const px = x + w * (0.1 + sr() * 0.8), py = y + h * (0.15 + sr() * 0.7);
      c.fillStyle = rgba(col, 0.18);
      c.fill(blob(px, py, 60 + sr() * 70, 30 + sr() * 40, sr, 0.3, 9, sr() * TAU));
    }
    void i;
  });
  c.restore();

  // meat, then melted cheese, then veg: the same pieces as the pizza
  const taken: { x: number; y: number }[] = [];
  const pieceScale = sub ? 0.95 : 0.9;
  const drawPieces = (group: string) => {
    for (const l of s.layers.filter((x) => x.group === group)) {
      const veg = group === "VEG";
      const n = Math.max(2, Math.round((BREAD_PIECES[l.visual] ?? 8) * (1 + (veg ? 0.5 : 0.75) * (l.n - 1)) * (sub ? 1 : 1.05)));
      const pr = rng(hashStr(`${s.kind}:${l.id}`));
      const pts = fillPoints(pr, n, inside, faceBox, veg ? [] : taken);
      const sprites = spritesFor(l.visual, l.name, u * pieceScale);
      for (const p of pts) {
        const sp = sprites[p.v % sprites.length];
        const sz = sp.size * pieceScale;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.globalAlpha = 0.55;
        c.drawImage(sp.shadow, -sz / 2 + 3, -sz / 2 + 5, sz, sz);
        c.globalAlpha = 1;
        c.drawImage(sp.img, -sz / 2, -sz / 2, sz, sz);
        c.restore();
        if (!veg) taken.push(p);
      }
    }
  };
  drawPieces("MEAT");
  // melted mozzarella: a few wide, thin, glossy sheets that let the filling show at the edges
  for (const l of s.layers.filter((x) => x.group === "CHEESE")) {
    const cr = rng(hashStr(`cheese:${l.id}`));
    const pts = fillPoints(cr, (sub ? 3 : 2) * l.n + 1, inside, faceBox, []);
    for (const p of pts) {
      const rx = (sub ? 120 : 110) + cr() * 50, ry = sub ? 46 + cr() * 16 : 80 + cr() * 30;
      const b = blob(p.x, p.y, rx, ry, cr, 0.22, 14, (cr() - 0.5) * 0.5);
      c.save();
      c.clip(face);
      c.shadowColor = "rgba(90,60,10,.28)";
      c.shadowBlur = 8 * u;
      c.shadowOffsetY = 3 * u;
      const g = c.createRadialGradient(p.x - rx * 0.2, p.y - ry * 0.3, 4, p.x, p.y, Math.max(rx, ry));
      g.addColorStop(0, "rgba(255,244,200,.97)");
      g.addColorStop(0.6, "rgba(252,228,160,.94)");
      g.addColorStop(1, "rgba(238,196,100,.82)");
      c.fillStyle = g;
      c.fill(b);
      c.restore();
      c.save();
      c.clip(face);
      c.clip(b);
      if (s.toasted) for (let k = 0; k < 4; k++) spot(c, p.x + (cr() - 0.5) * rx * 1.4, p.y + (cr() - 0.5) * ry, 10 + cr() * 14, [205, 140, 45], 0.22);
      c.strokeStyle = "rgba(255,255,255,.45)";
      c.lineWidth = 3;
      c.lineCap = "round";
      for (let k = 0; k < 2; k++) {
        const y0 = p.y - ry * (0.35 - k * 0.25);
        c.beginPath();
        c.moveTo(p.x - rx * 0.5, y0);
        c.quadraticCurveTo(p.x, y0 - 8, p.x + rx * 0.4, y0 + 2);
        c.stroke();
      }
      c.restore();
    }
  }
  drawPieces("VEG");

  // sauce drizzled on top in zig-zags
  sauces.forEach((l, i) => {
    const col = sauceRGB(l.visual);
    for (let k = 0; k < l.n; k++) {
      const [x, y, w, h] = faceBox;
      const p = new Path2D();
      const steps = sub ? 15 : 8;
      const off = (i * 2 + k) * 0.29;
      for (let j = 0; j <= steps; j++) {
        const px = x + w * (0.08 + (0.84 * j) / steps);
        const py = y + h * (j % 2 ? 0.2 + off * 0.2 : 0.78 - off * 0.2) + (r() - 0.5) * 10;
        if (j) p.lineTo(px, py);
        else p.moveTo(px, py);
      }
      c.save();
      c.clip(sub ? capsule(500, 606, 420, 140) : face);
      c.lineCap = "round";
      c.lineJoin = "round";
      c.strokeStyle = rgba(mix(col, [0, 0, 0], 0.3), 0.45);
      c.lineWidth = 16;
      c.translate(0, 4);
      c.stroke(p);
      c.translate(0, -4);
      c.strokeStyle = rgba(col);
      c.lineWidth = 12;
      c.stroke(p);
      c.strokeStyle = rgba(mix(col, [255, 255, 255], 0.55), 0.8);
      c.lineWidth = 3.5;
      c.translate(-2, -3);
      c.stroke(p);
      c.restore();
    }
  });
}

/** Paint a whole build into a square context `px` device pixels wide */
export function paintBuild(c: Ctx, s: BuildSpec, px: number) {
  const u = px / 1000;
  c.save();
  c.setTransform(u, 0, 0, u, 0, 0);
  if (s.kind === "JUICE") paintJuice(c, s);
  else paintBread(c, s, u);
  c.restore();
}

const pics = new Map<string, string>();
/** Data-URL picture of a build, for menu cards and the kitchen screen */
export function buildImageURL(s: BuildSpec, px = 360): string {
  if (typeof document === "undefined") return "";
  const key = `${specKey(s)}|${px}`;
  const hit = pics.get(key);
  if (hit) return hit;
  const cv = makeCanvas(px);
  paintBuild(ctxOf(cv), s, px);
  const url = cv.toDataURL("image/png");
  if (pics.size > 60) pics.clear();
  pics.set(key, url);
  return url;
}
