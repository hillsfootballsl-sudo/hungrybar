"use client";
// TV 3: everything that isn't a pizza or a deal (subs & sandwiches, sides, juices, mojitos, drinks),
// flowed into three columns in menu order, balanced so no column runs off the screen.
import { buildFromPrice } from "@/lib/build";
import type { TvData } from "@/lib/tv";
import type { Catalog, CatCategory, CatProduct } from "@/lib/types";
import { BoardBack, BoardFooter, BoardHeader, Fit, ItemPic, Tags, TvStage, VegDot, hostOf, num } from "./kit";

const AREA = 814 - 20; // height for the columns
const HEAD = 104; // a category heading
const GAP = 26; // between categories

interface Block {
  cat: CatCategory;
  items: CatProduct[];
}

/** Split blocks (in order) into `n` columns so the tallest column is as short as possible */
function balance(blocks: Block[], n: number): Block[][] {
  const weight = (b: Block) => 1.3 + b.items.length;
  let best: Block[][] = [blocks];
  let bestMax = Infinity;
  const go = (start: number, left: number, acc: Block[][]) => {
    if (left === 1) {
      const cols = [...acc, blocks.slice(start)];
      const max = Math.max(...cols.map((c) => c.reduce((s, b) => s + weight(b), 0)));
      if (max < bestMax) {
        bestMax = max;
        best = cols;
      }
      return;
    }
    for (let i = start; i <= blocks.length; i++) go(i, left - 1, [...acc, blocks.slice(start, i)]);
  };
  go(0, n, []);
  return best.filter((c) => c.length);
}

function price(cat: Catalog, p: CatProduct) {
  if (p.build?.own) return { from: true, text: num(buildFromPrice(cat, p)) };
  if (p.variants.length > 1) return { from: false, text: p.variants.map((v) => `${v.name} ${num(v.price)}`).join(" · ") };
  return { from: false, text: num(p.variants[0]?.price ?? 0) };
}

function Column({ cat, blocks }: { cat: Catalog; blocks: Block[] }) {
  const rows = blocks.reduce((s, b) => s + b.items.length, 0);
  const rowH = Math.min(112, (AREA - blocks.length * HEAD - (blocks.length - 1) * GAP) / Math.max(1, rows));
  const pic = Math.round(rowH - 12);
  const name = Math.round(Math.max(26, Math.min(38, rowH * 0.42)));
  return (
    <div className="flex min-w-0 flex-1 flex-col" style={{ gap: GAP }}>
      {blocks.map((b) => (
        <section key={b.cat.id} aria-label={b.cat.name}>
          <div className="flex flex-col justify-end" style={{ height: HEAD }}>
            <div className="flex items-end justify-between gap-4">
              <h2 className="h-display text-[58px] text-cream">{b.cat.name}</h2>
              <span className="mb-2 h-[8px] min-w-[40px] flex-1 rounded-full bg-tomato" />
            </div>
            {b.cat.tagline && <p className="mt-1.5 truncate text-[20px] font-extrabold uppercase tracking-[.16em] text-cream/55">{b.cat.tagline}</p>}
          </div>
          {b.items.map((p) => {
            const pr = price(cat, p);
            return (
              <div key={p.id} className="flex items-center gap-5" style={{ height: rowH }}>
                <div className="grid shrink-0 place-items-center overflow-hidden rounded-[18px] bg-[radial-gradient(circle_at_50%_38%,#FFF8EA,#EBD6AE)]" style={{ width: pic, height: pic }}>
                  <ItemPic cat={cat} product={p} px={Math.min(320, pic * 2)} className={p.image ? "h-full w-full" : "h-[86%] w-[86%]"} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <Fit as="h3" text={p.name} size={name} className="h-display text-cream" />
                    <VegDot veg={p.isVeg} size={Math.round(name * 0.6)} />
                  </div>
                  {p.build?.own ? (
                    <p className="mt-1 truncate font-extrabold uppercase tracking-[.08em] text-tomato-300" style={{ fontSize: Math.round(name * 0.5) }}>Build it your way</p>
                  ) : p.tags.some((t) => ["bestseller", "favourite", "new"].includes(t)) ? (
                    <div className="mt-1.5 flex"><Tags tags={p.tags.filter((t) => t !== "veg")} max={1} size={Math.round(name * 0.46)} /></div>
                  ) : null}
                </div>
                <p className="shrink-0 text-right font-display leading-none text-mustard" style={{ fontSize: pr.text.length > 8 ? name * 0.8 : name * 1.08 }}>
                  {pr.from && <span className="mr-1.5 align-middle font-sans text-[0.42em] font-extrabold uppercase tracking-wider text-cream/60">from</span>}
                  {pr.text}
                </p>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

export function MenuBoard({ data }: { data: TvData }) {
  const cat = data.catalog;
  const blocks: Block[] = cat.categories
    .map((c) => ({ cat: c, items: cat.products.filter((p) => p.categoryId === c.id && p.kind === "ITEM") }))
    .filter((b) => b.items.length && !cat.products.some((p) => p.categoryId === b.cat.id && p.kind !== "ITEM"));
  const cols = balance(blocks, 3);
  return (
    <TvStage label="Hungry Bar subs, sides and drinks menu">
      <div className="relative h-full w-full overflow-hidden font-sans text-cream">
        <BoardBack glow="right" />
        <BoardHeader
          kicker="Made fresh · to order"
          title="Subs, juices & more"
          right={
            <div className="shrink-0 pb-3 text-right">
              <p className="text-[20px] font-extrabold uppercase tracking-[.22em] text-cream/60">Prices in rupees</p>
              <p className="mt-2 font-display text-[40px] uppercase leading-none text-cream">{data.hours}</p>
            </div>
          }
        />
        <div className="relative flex h-[814px] gap-14 px-14 pt-1">
          {cols.map((c, i) => (
            <Column key={i} cat={cat} blocks={c} />
          ))}
        </div>
        <BoardFooter items={["Blended to order", "Toasted or soft", data.rewards.enabled ? `Earn ${data.rewards.point}` : "Made to order", `Order online: ${hostOf(data.site)}`]} />
      </div>
    </TvStage>
  );
}
