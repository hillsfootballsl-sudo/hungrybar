"use client";
// TV 1: the pizzas. Round pizzas in a price table by size; one-size pizzas (Detroit squares) on a red card;
// build-your-own prices underneath.
import type { TvData } from "@/lib/tv";
import type { Catalog, CatProduct } from "@/lib/types";
import { BoardBack, BoardFooter, BoardHeader, Fit, PizzaStill, Tags, TvStage, VegDot, hostOf, num } from "./kit";

/** What's on it, without the dough, sauce and cheese every pizza has */
function toppingLine(cat: Catalog, p: CatProduct) {
  const tops = Object.entries(p.toppings)
    .filter(([, n]) => n > 0)
    .map(([id]) => cat.toppings.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => !!t);
  const main = tops.filter((t) => t.group !== "SAUCE" && t.group !== "CHEESE");
  return (main.length ? main : tops).map((t) => t.name).join(" · ");
}

export function PizzaBoard({ data }: { data: TvData }) {
  const cat = data.catalog;
  const pizzaCats = cat.categories.filter((c) => cat.products.some((p) => p.categoryId === c.id && p.kind === "PIZZA"));
  // a category whose pizzas all come in one size is a list (Detroit squares); the rest go in the size table
  const oneSize = (cid: string) => cat.products.filter((p) => p.categoryId === cid && p.kind === "PIZZA").every((p) => p.variants.length === 1);
  const tableCats = pizzaCats.filter((c) => !oneSize(c.id));
  const listCats = pizzaCats.filter((c) => oneSize(c.id));
  const rows = cat.products.filter((p) => p.kind === "PIZZA" && tableCats.some((c) => c.id === p.categoryId));
  const cols = cat.sizes.filter((s) => rows.some((p) => p.variants.some((v) => v.sizeId === s.id)));
  const builder = cat.sizes.filter((s) => s.inBuilder);
  const list = listCats[0];
  const listItems = list ? cat.products.filter((p) => p.categoryId === list.id && p.kind === "PIZZA") : [];
  const hero = listItems.find((p) => p.featured) ?? listItems[listItems.length - 1];

  // rows share the height; names and pictures shrink if more pizzas are added
  const rowH = Math.min(170, (814 - 70) / Math.max(1, rows.length));
  const pic = Math.round(Math.min(150, rowH - 14));
  const nameSize = Math.round(Math.max(32, Math.min(56, rowH * 0.36)));
  const priceSize = Math.round(Math.max(34, Math.min(58, rowH * 0.37)));
  const colW = cols.length > 3 ? 145 : 165;
  const grid = { gridTemplateColumns: `minmax(0,1fr) repeat(${cols.length}, ${colW}px)` };
  const tableCat = tableCats[0];

  return (
    <TvStage label="Hungry Bar pizza menu">
      <div className="relative h-full w-full overflow-hidden font-sans text-cream">
        <BoardBack glow="left" />
        <BoardHeader
          kicker={`${data.shop.name}${data.shop.halal ? " · 100% Halal" : ""}`}
          title={tableCat?.name === "Pizzas" ? "Hand-tossed pizzas" : tableCat?.name ?? "Pizzas"}
          right={
            cat.crusts.length > 1 ? (
              <div className="shrink-0 pb-2 text-right">
                <p className="text-[20px] font-extrabold uppercase tracking-[.22em] text-cream/60">Pick your crust</p>
                <div className="mt-3 flex justify-end gap-3">
                  {cat.crusts.map((c) => (
                    <span key={c.id} className="rounded-full border-[3px] border-cream/25 px-5 pb-1.5 pt-2 font-display text-[30px] uppercase leading-none">
                      {c.name.replace(" · ", " ")}
                      {c.extraPrice > 0 && <span className="text-mustard"> +{num(c.extraPrice)}</span>}
                    </span>
                  ))}
                </div>
              </div>
            ) : undefined
          }
        />

        <div className="relative flex h-[814px] gap-12 px-14">
          {/* size table */}
          <section className="flex min-w-0 flex-1 flex-col" aria-label={tableCat?.name ?? "Pizzas"}>
            <div className="grid h-[70px] items-end pb-3" style={grid}>
              <p className="text-[20px] font-extrabold uppercase tracking-[.22em] text-cream/50">Prices in rupees</p>
              {cols.map((s) => (
                <div key={s.id} className="text-center">
                  <p className="font-display text-[36px] uppercase leading-none text-cream">{s.name}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-1 flex-col">
              {rows.map((p) => (
                <div key={p.id} className="grid items-center border-t-2 border-dashed border-cream/15" style={{ ...grid, height: rowH }}>
                  <div className="flex min-w-0 items-center gap-6">
                    <div className="relative shrink-0" style={{ width: pic, height: pic }}>
                      <PizzaStill cat={cat} product={p} px={Math.min(420, pic * 2)} className="h-full w-full drop-shadow-[0_10px_18px_rgba(0,0,0,.55)]" />
                      {/* a sticker on the pizza, so the name keeps the whole line */}
                      <div className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 shadow-[0_4px_10px_rgba(0,0,0,.4)]">
                        <Tags tags={p.tags} max={1} size={Math.round(nameSize * 0.34)} />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 pr-4">
                      <div className="flex items-center gap-4">
                        <Fit as="h2" text={p.name} size={nameSize} className="h-display" />
                        <VegDot veg={p.isVeg} size={Math.round(nameSize * 0.56)} />
                      </div>
                      <p className="mt-2 line-clamp-2 font-bold leading-snug text-cream/65" style={{ fontSize: Math.round(nameSize * 0.4) }}>{toppingLine(cat, p)}</p>
                    </div>
                  </div>
                  {cols.map((s) => {
                    const v = p.variants.find((x) => x.sizeId === s.id);
                    return (
                      <p key={s.id} className="text-center font-display leading-none text-mustard" style={{ fontSize: priceSize }}>
                        {v ? num(v.price) : <span className="text-cream/25">–</span>}
                      </p>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          <aside className="flex w-[560px] shrink-0 flex-col gap-7 pb-7 pt-3">
            {/* one-size pizzas (Detroit squares) */}
            {list && (
              <section className="relative flex flex-1 flex-col overflow-hidden rounded-[36px] bg-[radial-gradient(circle_at_25%_15%,#F26549,#B8301A)] p-8 shadow-[0_20px_60px_rgba(0,0,0,.45)]" aria-label={list.name}>
                {hero && (
                  <div className="pointer-events-none absolute -right-[100px] -top-[64px] h-[320px] w-[320px] rotate-[-9deg]">
                    <PizzaStill cat={cat} product={hero} px={480} className="h-full w-full drop-shadow-[0_18px_24px_rgba(0,0,0,.5)]" />
                  </div>
                )}
                <div className="relative w-[290px]">
                  <h2 className="h-display text-[62px] text-white">{list.name}</h2>
                  {list.tagline && <p className="mt-2 text-[19px] font-bold italic leading-snug text-white/85">“{list.tagline}”</p>}
                </div>
                <ul className="relative mt-auto space-y-3.5 pt-5">
                  {listItems.map((p) => (
                    <li key={p.id} className="flex items-center gap-4">
                      <VegDot veg={p.isVeg} size={24} />
                      <Fit as="span" text={p.name} size={40} className="h-display flex-1 text-white" />
                      <span className="font-display text-[46px] leading-none text-white">{num(p.variants[0]?.price ?? 0)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {/* build your own */}
            {builder.length > 0 && (
              <section className="rounded-[36px] bg-cream p-7 text-char shadow-[0_20px_60px_rgba(0,0,0,.45)]" aria-label="Build your own pizza">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="h-display whitespace-nowrap text-[52px]">Build your own</h2>
                  <span className="whitespace-nowrap text-[18px] font-extrabold uppercase tracking-[.16em] text-tomato">Base price</span>
                </div>
                <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: `repeat(${builder.length}, minmax(0,1fr))` }}>
                  {builder.map((s) => (
                    <div key={s.id} className="rounded-2xl bg-char px-2 pb-3 pt-3 text-center text-cream">
                      <Fit text={s.name} size={21} className="font-display uppercase leading-none text-cream/70" />
                      <p className="mt-1.5 font-display text-[36px] leading-none text-mustard">{num(s.basePrice)}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>

        <BoardFooter items={[data.shop.halal ? "100% Halal" : "Made to order", "Fresh dough", "Home-made sauce", `Order online: ${hostOf(data.site)}`]} />
      </div>
    </TvStage>
  );
}
