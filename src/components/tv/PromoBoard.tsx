"use client";
// TV 2 (centre): animated promos. Every deal gets its own slide, in between: the live pizza builder
// (toppings drop onto the pizza), fresh juices & mojitos, rewards with a QR code, charity, and any
// homepage banner that has a picture. A ticker with every deal runs along the bottom.
import { useEffect, useMemo, useState } from "react";
import { RealPizza } from "@/components/RealPizza";
import { fromPrice } from "@/lib/pricing";
import type { TvData } from "@/lib/tv";
import type { Catalog, CatProduct } from "@/lib/types";
import { BuildStill, ItemPic, PizzaStill, Tags, TvStage, bigRound, hostOf, num } from "./kit";

type Slide =
  | { key: string; kind: "deal"; p: CatProduct; n: number }
  | { key: string; kind: "build" }
  | { key: string; kind: "drinks" }
  | { key: string; kind: "rewards" }
  | { key: string; kind: "charity" }
  | { key: string; kind: "banner"; b: TvData["banners"][number] };

const DUR = { deal: 10_000, build: 10_000, drinks: 9_000, rewards: 9_000, charity: 8_000, banner: 9_000 };
const delay = (s: number) => ({ animationDelay: `${s}s` });

/** Cheapest separate price of what's in a deal minus the deal price (same as the website's "Save Rs.") */
function savings(cat: Catalog, p: CatProduct) {
  let sep = 0;
  for (const slot of p.slots) {
    const o = slot.options[0];
    const op = cat.products.find((x) => x.id === o?.productId);
    const v = op?.kind === "PIZZA" ? op.variants.find((x) => x.sizeId === o?.sizeId) : (op?.variants.find((x) => x.id === o?.variantId) ?? op?.variants[0]);
    sep += (v?.price ?? 0) * slot.quantity;
  }
  return Math.max(0, sep - fromPrice(p));
}

function slidesOf(d: TvData): Slide[] {
  const cat = d.catalog;
  const deals: Slide[] = cat.products.filter((p) => p.kind === "COMBO").map((p, n) => ({ key: `deal:${p.id}`, kind: "deal", p, n }));
  const extra: Slide[] = [];
  if (cat.sizes.some((s) => s.inBuilder) && cat.products.some((p) => p.kind === "PIZZA")) extra.push({ key: "build", kind: "build" });
  if (cat.products.some((p) => p.build?.type === "JUICE" && !p.build.own)) extra.push({ key: "drinks", kind: "drinks" });
  if (d.rewards.enabled) extra.push({ key: "rewards", kind: "rewards" });
  for (const b of d.banners) extra.push({ key: `banner:${b.id}`, kind: "banner", b });
  if (d.charity.enabled) extra.push({ key: "charity", kind: "charity" });
  // deals take turns with everything else
  const out: Slide[] = [];
  for (let i = 0; i < Math.max(deals.length, extra.length); i++) {
    if (deals[i]) out.push(deals[i]);
    if (extra[i]) out.push(extra[i]);
  }
  return out;
}

function Logo() {
  return <img src="/brand/logo.png" alt="Hungry Bar" className="absolute right-[56px] top-[46px] h-[124px] w-[124px] rounded-full shadow-[0_10px_40px_rgba(0,0,0,.45)] ring-4 ring-white/15" />;
}

function Kicker({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return <span className={`tv-up inline-block rounded-full px-6 pb-2 pt-3 font-display text-[34px] uppercase leading-none tracking-wide ${light ? "bg-char text-cream" : "bg-white/15 text-white"}`} style={delay(0.15)}>{children}</span>;
}

const LOOK: Record<string, number> = { chicken: 3, pepperoni: 3, beef: -2 };

/** The item pictured for a deal slot: for "any pizza" slots a well-topped favourite (a different one per deal), else the first choice */
function pictured(cat: Catalog, slot: CatProduct["slots"][number], n: number) {
  const opts = slot.options.map((o) => cat.products.find((x) => x.id === o.productId)).filter((x): x is CatProduct => !!x);
  const pizzas = opts.filter((x) => x.kind === "PIZZA");
  if (pizzas.length < 2) return opts[0];
  // the most colourful ones take turns (chicken, pepperoni, peppers read well from across the shop; minced beef doesn't)
  const featured = pizzas.filter((x) => x.featured);
  const pool = featured.length >= 2 ? featured : pizzas;
  const look = (x: CatProduct) =>
    Object.entries(x.toppings).reduce((sum, [id, v]) => {
      const visual = v > 0 ? cat.toppings.find((t) => t.id === id)?.visual : undefined;
      return visual && visual !== "sauce" && visual !== "cheese" ? sum + (LOOK[visual] ?? 1) : sum;
    }, 0);
  const ranked = [...pool].sort((a, b) => look(b) - look(a));
  const best = ranked.filter((x) => look(x) >= look(ranked[0]) - 3).slice(0, 3);
  return best[n % best.length];
}

function DealSlide({ cat, p, n }: { cat: Catalog; p: CatProduct; n: number }) {
  const parts = p.slots
    .map((s) => ({ slot: s, prod: pictured(cat, s, n) }))
    .filter((x): x is { slot: (typeof p.slots)[number]; prod: CatProduct } => !!x.prod);
  const pizza = parts.find((x) => x.prod.kind === "PIZZA");
  const rest = parts.filter((x) => x !== pizza).slice(0, 3);
  const save = savings(cat, p);
  const red = n % 2 === 0;
  const rect = pizza && cat.sizes.find((s) => s.id === pizza.prod.variants[0]?.sizeId)?.shape === "RECT";
  const title = p.name.length > 13 ? 128 : 156;
  return (
    <div className={`absolute inset-0 overflow-hidden ${red ? "bg-[radial-gradient(circle_at_28%_48%,#F26549,#A7240E_75%)]" : "bg-[radial-gradient(circle_at_28%_48%,#4a4441,#151515_75%)]"}`}>
      <div className="doodles-dark absolute inset-0 opacity-25 mix-blend-soft-light" />
      {/* the food */}
      <div className="absolute left-[40px] top-[60px] h-[880px] w-[920px]">
        {pizza ? (
          <div className={`tv-roll absolute ${rect ? "left-[-40px] top-[80px] h-[760px] w-[760px]" : "left-[-10px] top-[30px] h-[790px] w-[790px]"}`}>
            <div className={`h-full w-full ${rect ? "rotate-[-8deg]" : "tv-spin"}`}>
              <PizzaStill cat={cat} product={pizza.prod} px={820} className="h-full w-full drop-shadow-[0_30px_40px_rgba(0,0,0,.5)]" />
            </div>
            {pizza.slot.quantity > 1 && <Times n={pizza.slot.quantity} className="left-[60px] top-[60px]" />}
          </div>
        ) : rest[0] && rest[0].prod.build && !rest[0].prod.image ? (
          // a drawn sub / sandwich / juice: big, on the slide itself
          <div className="tv-roll absolute left-[-20px] top-[40px] h-[760px] w-[760px]">
            <div className="h-full w-full rotate-[-10deg]">
              <BuildStill cat={cat} product={rest[0].prod} px={820} className="h-full w-full drop-shadow-[0_30px_40px_rgba(0,0,0,.5)]" />
            </div>
            {rest[0].slot.quantity > 1 && <Times n={rest[0].slot.quantity} className="left-[70px] top-[150px]" />}
          </div>
        ) : rest[0] ? (
          <div className="tv-pop absolute left-[40px] top-[100px] grid h-[600px] w-[600px] place-items-center rounded-[90px] bg-[radial-gradient(circle_at_50%_38%,#FFF8EA,#EBD6AE)] shadow-[0_30px_80px_rgba(0,0,0,.45)]">
            <ItemPic cat={cat} product={rest[0].prod} px={640} className={rest[0].prod.image ? "h-full w-full rounded-[90px]" : "h-[88%] w-[88%]"} />
            {rest[0].slot.quantity > 1 && <Times n={rest[0].slot.quantity} className="-left-4 -top-4" />}
          </div>
        ) : null}
        <div className="absolute bottom-[20px] right-[10px] flex items-end gap-6">
          {(pizza ? rest : rest.slice(1)).map((x, k) => (
            <div key={x.prod.id + k} className="tv-pop relative" style={delay(0.7 + k * 0.18)}>
              <div className="tv-float grid h-[230px] w-[230px] place-items-center rounded-[48px] bg-[radial-gradient(circle_at_50%_38%,#FFFFFF,#F1E3C6)] shadow-[0_24px_50px_rgba(0,0,0,.4)]" style={delay(k * 0.7)}>
                <ItemPic cat={cat} product={x.prod} px={420} className={x.prod.image ? "h-full w-full rounded-[48px]" : "h-[84%] w-[84%]"} />
              </div>
              {x.slot.quantity > 1 && <Times n={x.slot.quantity} className="-right-5 -top-5" />}
            </div>
          ))}
        </div>
        {save > 0 && (
          <div className="tv-pop absolute left-[560px] top-[0px]" style={delay(1.2)}>
            <div className="tv-pulse grid h-[250px] w-[250px] place-items-center bg-mustard text-char [clip-path:polygon(50%_0%,61%_12%,75%_6%,79%_21%,94%_25%,88%_39%,100%_50%,88%_61%,94%_75%,79%_79%,75%_94%,61%_88%,50%_100%,39%_88%,25%_94%,21%_79%,6%_75%,12%_61%,0%_50%,12%_39%,6%_25%,21%_21%,25%_6%,39%_12%)]">
              <div className="text-center leading-none">
                <p className="font-display text-[40px] uppercase">Save</p>
                <p className="mt-1 font-display text-[56px]">Rs.{num(save)}</p>
              </div>
            </div>
          </div>
        )}
      </div>
      <Logo />
      {/* the words */}
      <div className="absolute bottom-0 left-[1010px] right-[90px] top-0 flex flex-col justify-center text-white">
        <div className="flex items-center gap-4">
          <Kicker>Hungry deals</Kicker>
          <span className="tv-up flex gap-3" style={delay(0.25)}><Tags tags={p.tags} max={1} size={34} /></span>
        </div>
        <h2 className="h-display tv-up mt-7" style={{ fontSize: title, ...delay(0.3) }}>{p.name}</h2>
        {p.description && <p className="tv-up mt-7 max-w-[780px] text-[42px] font-bold leading-[1.25] text-white/90" style={delay(0.45)}>{p.description}</p>}
        <div className="tv-up mt-10 flex items-end gap-5" style={delay(0.6)}>
          <span className="mb-4 text-[32px] font-extrabold uppercase tracking-[.2em] text-white/70">Only</span>
          <span className={`font-display text-[150px] leading-[.8] ${red ? "text-white" : "text-mustard"}`}>Rs. {num(fromPrice(p))}</span>
        </div>
      </div>
    </div>
  );
}

function Times({ n, className }: { n: number; className: string }) {
  return <span className={`absolute z-10 grid h-[92px] w-[92px] place-items-center rounded-full bg-char font-display text-[46px] leading-none text-white shadow-xl ring-4 ring-white ${className}`}>×{n}</span>;
}

/** Toppings drop onto a pizza in the order the builder adds them */
function BuildSlide({ cat }: { cat: Catalog }) {
  const pizzas = cat.products.filter((p) => p.kind === "PIZZA");
  const count = (p: CatProduct) => Object.values(p.toppings).filter((n) => n > 0).length;
  const p = [...pizzas].sort((a, b) => Number(b.featured) - Number(a.featured) || count(b) - count(a))[0];
  const size = bigRound(cat);
  const sizes = cat.sizes.filter((s) => s.inBuilder);
  const groups = [["SAUCE"], ["CHEESE"], ["MEAT"], ["VEG", "EXTRA"]];
  const steps = ["Sauce", "Cheese", "Meat", "Veg"];
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = [900, 2100, 3300, 4600].map((ms, k) => setTimeout(() => setStep(k + 1), ms));
    return () => t.forEach(clearTimeout);
  }, []);
  const toppings = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [id, n] of Object.entries(p?.toppings ?? {})) {
      const g = cat.toppings.find((t) => t.id === id)?.group;
      const at = groups.findIndex((gs) => g && gs.includes(g));
      if (n > 0 && at >= 0 && at < step) out[id] = n;
    }
    return out;
  }, [step, p, cat]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null;
  return (
    <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_28%_50%,#3d3d3d,#141414_75%)]">
      <div className="doodles-dark absolute inset-0 opacity-30" />
      <div className="tv-pop absolute left-[50px] top-[60px] h-[870px] w-[870px]">
        <RealPizza catalog={cat} sizeId={size?.id} crustId={cat.crusts[0]?.id} toppings={toppings} className="relative h-full w-full" />
      </div>
      <ol className="absolute left-[930px] top-[150px] flex flex-col gap-5">
        {steps.map((s, k) => (
          <li key={s} className={`flex items-center gap-3 rounded-full px-5 pb-2 pt-3 font-display text-[30px] uppercase leading-none transition-all duration-500 ${k < step ? "bg-tomato text-white" : "bg-white/10 text-white/40"}`}>
            <span>{k < step ? "✓" : k + 1}</span> {s}
          </li>
        ))}
      </ol>
      <Logo />
      <div className="absolute bottom-0 left-[1160px] right-[90px] top-0 flex flex-col justify-center text-white">
        <div><Kicker>Live pizza builder</Kicker></div>
        <h2 className="h-display tv-up mt-7 text-[136px]" style={delay(0.3)}>Build it your way</h2>
        <p className="tv-up mt-6 text-[36px] font-bold leading-[1.3] text-white/85" style={delay(0.45)}>Pick every scoop of sauce, cheese and topping. Watch it come alive on our app.</p>
        <div className="tv-up mt-9 grid grid-cols-2 gap-4" style={delay(0.6)}>
          {sizes.map((s) => (
            <div key={s.id} className="rounded-[24px] bg-white/10 px-5 pb-3 pt-4">
              <p className="font-display text-[28px] uppercase leading-none text-white/70">{s.name}</p>
              <p className="mt-2 font-display text-[50px] leading-none text-mustard"><span className="mr-2 font-sans text-[20px] font-extrabold uppercase tracking-wider text-white/60">from</span>{num(s.basePrice)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DrinksSlide({ cat }: { cat: Catalog }) {
  const juices = cat.products.filter((p) => p.build?.type === "JUICE" && !p.build.own);
  const own = cat.products.find((p) => p.build?.type === "JUICE" && p.build.own);
  const juiceCat = cat.categories.find((c) => c.id === juices[0]?.categoryId);
  const mojitos = cat.products.filter((p) => p.kind === "ITEM" && p.art?.startsWith("mojito"));
  const cats = new Set([juiceCat?.id, ...mojitos.map((m) => m.categoryId)]);
  const from = Math.min(...cat.products.filter((p) => cats.has(p.categoryId)).flatMap((p) => p.variants.map((v) => v.price)));
  const glasses = juices.slice(0, 3);
  const pos = ["left-[-20px] top-[170px] h-[700px] w-[440px]", "left-[290px] top-[20px] h-[860px] w-[520px]", "left-[640px] top-[170px] h-[700px] w-[440px]"];
  return (
    <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_70%_50%,#FFF6E3,#EED7A6_80%)] text-char">
      <div className="doodles absolute inset-0 opacity-30 mix-blend-multiply" />
      <Logo />
      <div className="absolute bottom-0 left-[110px] top-0 flex w-[760px] flex-col justify-center">
        <div><Kicker light>{mojitos.length ? `${juiceCat?.name ?? "Fresh juices"} & mojitos` : juiceCat?.name ?? "Fresh juices"}</Kicker></div>
        <h2 className="h-display tv-up mt-7 text-[150px]" style={delay(0.3)}>{juiceCat?.tagline ?? "Fresh & icy"}</h2>
        {own?.description && <p className="tv-up mt-6 text-[40px] font-bold leading-[1.25] text-char-600" style={delay(0.45)}>{own.description}</p>}
        {Number.isFinite(from) && (
          <div className="tv-up mt-10 flex items-end gap-5" style={delay(0.6)}>
            <span className="mb-3 text-[32px] font-extrabold uppercase tracking-[.2em] text-char-500">From</span>
            <span className="font-display text-[140px] leading-[.8] text-tomato">Rs. {num(from)}</span>
          </div>
        )}
      </div>
      <div className="absolute bottom-[40px] right-[90px] top-[120px] w-[1050px]">
        {glasses.map((p, k) => (
          <div key={p.id} className={`tv-pop absolute ${pos[k]} ${k === 1 ? "z-10" : ""}`} style={delay(0.3 + k * 0.2)}>
            <div className="tv-float h-full w-full" style={delay(k * 0.9)}>
              <BuildStill cat={cat} product={p} px={720} className="h-full w-full drop-shadow-[0_30px_30px_rgba(80,40,0,.35)]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RewardsSlide({ d }: { d: TvData }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    void import("qrcode").then((QR) => QR.default.toDataURL(d.site, { margin: 1, width: 640, color: { dark: "#262626", light: "#FFFFFF" } }).then(setQr));
  }, [d.site]);
  const [first, ...more] = d.rewards.program.split(" ");
  return (
    <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_30%_45%,#F26549,#A7240E_75%)] text-white">
      <div className="doodles-dark absolute inset-0 opacity-25 mix-blend-soft-light" />
      <Logo />
      <div className="absolute bottom-0 left-[110px] top-0 flex w-[1000px] flex-col justify-center">
        <div><Kicker>Order online</Kicker></div>
        <h2 className="tv-up mt-8 flex items-center gap-5 font-display text-[150px] uppercase leading-none" style={delay(0.3)}>
          <span>{first}</span>
          {more.length > 0 && <span className="rounded-[22px] bg-char px-6 pb-2 pt-4 text-white">{more.join(" ")}</span>}
        </h2>
        <p className="tv-up mt-8 text-[46px] font-bold leading-[1.25]" style={delay(0.45)}>Earn 1 point for every Rs. {num(d.rewards.rupeesPerPoint)}. Spend them on free food.</p>
        {d.rewards.welcome > 0 && (
          <p className="tv-up mt-8 inline-flex w-fit rounded-full bg-mustard px-8 pb-3 pt-4 font-display text-[44px] uppercase leading-none text-char" style={delay(0.6)}>
            {num(d.rewards.welcome)} bonus points when you join
          </p>
        )}
      </div>
      <div className="tv-pop absolute right-[150px] top-1/2 -mt-[340px] w-[560px] rounded-[56px] bg-white p-9 text-center text-char shadow-[0_40px_90px_rgba(0,0,0,.4)]" style={delay(0.5)}>
        {qr ? <img src={qr} alt="QR code to order online" className="mx-auto h-[480px] w-[480px]" /> : <div className="h-[480px]" />}
        <p className="mt-4 font-display text-[54px] uppercase leading-none">Scan to order</p>
        <p className="mt-2 text-[30px] font-extrabold text-tomato">{hostOf(d.site)}</p>
      </div>
    </div>
  );
}

function CharitySlide({ d }: { d: TvData }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_45%,#3d3d3d,#141414_75%)] text-white">
      <div className="doodles-dark absolute inset-0 opacity-30" />
      <Logo />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <svg viewBox="0 0 24 24" className="tv-pop h-[200px] w-[200px] text-tomato drop-shadow-[0_20px_40px_rgba(238,66,36,.5)]" fill="currentColor" aria-hidden="true">
          <path d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.2 4.5 6 4.5c2.2 0 3.6 1.3 4.3 2.4h3.4c.7-1.1 2.1-2.4 4.3-2.4 3.8 0 5.6 3.9 4 7.2C19.5 16.4 12 21 12 21z" />
        </svg>
        <p className="tv-up mt-10 text-[34px] font-extrabold uppercase tracking-[.3em] text-mustard" style={delay(0.2)}>{d.charity.name}</p>
        <h2 className="h-display tv-up mt-5 text-[170px]" style={delay(0.35)}>Every order gives back</h2>
        <p className="tv-up mt-8 text-[42px] font-bold text-white/85" style={delay(0.5)}>See how much on {hostOf(d.site)}/charity</p>
      </div>
    </div>
  );
}

function BannerSlide({ b }: { b: TvData["banners"][number] }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-char text-white">
      <img src={b.image} alt="" className="tv-zoom absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" />
      <Logo />
      <div className="absolute bottom-0 left-[110px] top-0 flex w-[1000px] flex-col justify-center">
        <h2 className="h-display tv-up text-[150px]" style={delay(0.3)}>{b.title}</h2>
        {b.subtitle && <p className="tv-up mt-7 text-[44px] font-bold leading-[1.25] text-white/90" style={delay(0.45)}>{b.subtitle}</p>}
      </div>
    </div>
  );
}

function Ticker({ d }: { d: TvData }) {
  const deals = d.catalog.products.filter((p) => p.kind === "COMBO");
  const items = [...deals.map((p) => `${p.name}  Rs. ${num(fromPrice(p))}`), d.shop.halal ? "100% Halal" : "", `Order online: ${hostOf(d.site)}`].filter(Boolean);
  const run = (k: number) => (
    <div className="flex shrink-0 items-center" aria-hidden={k > 0}>
      {items.map((t) => (
        <span key={t} className="flex items-center whitespace-nowrap font-display text-[40px] uppercase leading-none tracking-wide">
          <span className="px-10 text-[32px] text-mustard">✦</span>
          {t}
        </span>
      ))}
    </div>
  );
  return (
    <div className="absolute inset-x-0 bottom-0 flex h-[90px] items-center overflow-hidden bg-tomato text-white">
      <div className="tv-marquee flex" style={{ animationDuration: `${Math.max(30, items.length * 7)}s` }}>
        {run(0)}
        {run(1)}
      </div>
    </div>
  );
}

export function PromoBoard({ data, start = 0, hold = false }: { data: TvData; start?: number; hold?: boolean }) {
  const slides = useMemo(() => slidesOf(data), [data]);
  const len = slides.length;
  const [view, setView] = useState({ i: Math.max(0, start) % Math.max(1, len), n: 0, leaving: null as number | null });
  const cur = slides[view.i % Math.max(1, len)];
  const dur = cur ? DUR[cur.kind] : 9000;

  useEffect(() => {
    if (hold || len < 2) return;
    const t = setTimeout(() => setView((v) => ({ i: (v.i + 1) % len, n: v.n + 1, leaving: v.i })), dur);
    return () => clearTimeout(t);
  }, [view.n, hold, len, dur]);
  useEffect(() => {
    if (view.leaving === null) return;
    const t = setTimeout(() => setView((v) => ({ ...v, leaving: null })), 950);
    return () => clearTimeout(t);
  }, [view.n, view.leaving]);

  const render = (s: Slide) =>
    s.kind === "deal" ? <DealSlide cat={data.catalog} p={s.p} n={s.n} /> :
    s.kind === "build" ? <BuildSlide cat={data.catalog} /> :
    s.kind === "drinks" ? <DrinksSlide cat={data.catalog} /> :
    s.kind === "rewards" ? <RewardsSlide d={data} /> :
    s.kind === "charity" ? <CharitySlide d={data} /> :
    <BannerSlide b={s.b} />;
  const leaving = view.leaving !== null ? slides[view.leaving % len] : null;

  return (
    <TvStage label="Hungry Bar deals and offers">
      <div className="relative h-full w-full overflow-hidden bg-char font-sans">
        <div className="absolute inset-x-0 top-0 h-[990px] overflow-hidden">
          {/* keyed by turn, so the slide going out keeps its finished state while it fades */}
          {leaving && (
            <div key={`turn:${view.n - 1}`} className="tv-out absolute inset-0">
              {render(leaving)}
            </div>
          )}
          {cur && (
            <div key={`turn:${view.n}`} className="tv-in absolute inset-0">
              {render(cur)}
            </div>
          )}
          {!hold && len > 1 && <div key={`bar:${view.n}`} className="tv-bar absolute bottom-0 left-0 z-10 h-[8px] bg-mustard" style={{ animationDuration: `${dur}ms` }} />}
        </div>
        <Ticker d={data} />
      </div>
    </TvStage>
  );
}
