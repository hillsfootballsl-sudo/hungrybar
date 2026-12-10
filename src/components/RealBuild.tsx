"use client";
// Live picture of a juice / mini sub / sandwich being built. Each change is painted into an
// offscreen canvas and cross-faded in, with a small settle so the change is easy to see.
import { memo, useEffect, useMemo, useRef } from "react";
import type { Catalog, CatProduct } from "@/lib/types";
import { buildSpec, paintBuild, specKey, type BuildSpec } from "@/lib/buildPaint";

const FADE = 260;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

class Engine {
  private ctx: CanvasRenderingContext2D;
  private px = 0;
  private cur: HTMLCanvasElement | null = null;
  private prev: HTMLCanvasElement | null = null;
  private t0 = 0;
  private raf = 0;
  private spec: BuildSpec | null = null;
  private key = "";
  private reduced: boolean;

  constructor(private cv: HTMLCanvasElement) {
    this.ctx = cv.getContext("2d")!;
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
    if (this.spec) {
      this.cur = this.paint(this.spec);
      this.prev = null;
      this.draw(1);
    }
  }

  private paint(s: BuildSpec) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = this.px;
    paintBuild(cv.getContext("2d")!, s, this.px);
    return cv;
  }

  set(s: BuildSpec) {
    const k = specKey(s);
    if (k === this.key) return;
    this.key = k;
    this.spec = s;
    if (!this.px) return;
    this.prev = this.cur;
    this.cur = this.paint(s);
    if (this.reduced || !this.prev) {
      this.prev = null;
      this.draw(1);
      return;
    }
    this.t0 = performance.now();
    cancelAnimationFrame(this.raf);
    const tick = () => {
      const t = Math.min(1, (performance.now() - this.t0) / FADE);
      this.draw(t);
      if (t < 1) this.raf = requestAnimationFrame(tick);
      else this.prev = null;
    };
    this.raf = requestAnimationFrame(tick);
  }

  private draw(t: number) {
    const c = this.ctx;
    const px = this.px;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, px, px);
    const e = ease(t);
    if (this.prev && t < 1) {
      c.globalAlpha = 1 - e;
      c.drawImage(this.prev, 0, 0);
    }
    if (this.cur) {
      // the new picture settles in from a touch larger
      const s = 1 + 0.025 * (1 - e);
      c.globalAlpha = this.prev ? e : 1;
      c.setTransform(s, 0, 0, s, (px * (1 - s)) / 2, (px * (1 - s)) / 2);
      c.drawImage(this.cur, 0, 0);
    }
    c.globalAlpha = 1;
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
  }
}

function RealBuildInner({
  catalog,
  product,
  build,
  className,
}: {
  catalog: Catalog;
  product: CatProduct;
  build: Record<string, number>;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const eng = useRef<Engine | null>(null);
  const spec = useMemo(() => buildSpec(catalog, product, build), [catalog, product, build]);

  useEffect(() => {
    const el = box.current!;
    const e = new Engine(cv.current!);
    eng.current = e;
    const fit = () => e.resize(Math.min(el.clientWidth, el.clientHeight));
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    e.set(spec);
    return () => {
      ro.disconnect();
      e.destroy();
      eng.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const e = eng.current;
    if (!e) return;
    // let the tap paint first (button ring, price), then redraw
    let t = 0;
    const r = requestAnimationFrame(() => {
      t = window.setTimeout(() => e.set(spec), 0);
    });
    return () => {
      cancelAnimationFrame(r);
      clearTimeout(t);
    };
  }, [spec]);

  const what = product.build?.type === "JUICE" ? "juice" : product.build?.type === "SUB" ? "mini sub" : "sandwich";
  return (
    <div ref={box} className={className ?? "relative h-full w-full"}>
      <canvas ref={cv} role="img" aria-label={`Live picture of your ${what}`} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}

export const RealBuild = memo(RealBuildInner);
