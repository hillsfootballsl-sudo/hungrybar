"use client";
// The printable menu for Uber Eats / PickMe (Admin → Menu → Menu PDF): A4 pages with a cover, every
// item's picture and price, and every choice group. "Download PDF" opens the print window, where
// "Save as PDF" makes the file to send.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ItemArt } from "@/components/ItemArt";
import { SopPicture } from "@/components/sop/SopSheetView";
import { fmtRs, PRICE_LISTS, type MenuDoc, type MsGroup, type MsItem, type MsPic } from "@/lib/menuSheet";
import type { Catalog } from "@/lib/types";

interface Shop {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  halal: boolean;
  instagram: string;
}

const PX = 360;

function Pic({ pic, catalog, className }: { pic: MsPic; catalog: Catalog; className: string }) {
  if (pic.kind === "art") return <ItemArt art={pic.art} className={className} />;
  if (pic.kind === "combo")
    return (
      <div className={`relative ${className}`}>
        {pic.parts.map((p, i) => {
          const pos = pic.parts.length === 1 ? "inset-[6%]" : ["left-0 top-0 h-[66%] w-[66%]", "bottom-0 right-0 h-[52%] w-[52%]", "bottom-[2%] left-[4%] h-[40%] w-[40%]"][i];
          return (
            <div key={i} className={`absolute ${pos}`}>
              <Pic pic={p} catalog={catalog} className="h-full w-full" />
            </div>
          );
        })}
      </div>
    );
  return <SopPicture pic={pic} catalog={catalog} px={PX} className={className} />;
}

const priceText = (n: number, required: boolean) => (n > 0 ? `+${fmtRs(n)}` : required ? "Included" : "Free");

function Rule({ g }: { g: MsGroup }) {
  return (
    <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide ${g.required ? "bg-tomato text-white" : "bg-char-100 text-char-600"}`}>
      {g.rule}
    </span>
  );
}

function Group({ g, wide }: { g: MsGroup; wide?: boolean }) {
  return (
    <div className="ms-avoid rounded-lg bg-[#FBF6EC] p-2.5 ring-1 ring-[#EADFC9]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-[12px] font-extrabold uppercase tracking-wide">{g.title}</p>
        <Rule g={g} />
      </div>
      {g.options && (
        <ul className={`mt-1.5 grid gap-x-5 gap-y-0.5 text-[11px] ${wide ? "grid-cols-2 sm:grid-cols-3 print:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 print:grid-cols-2"}`}>
          {g.options.map((o, i) => (
            <li key={i} className="flex items-baseline gap-1.5 border-b border-dotted border-char-200 pb-0.5">
              <span className="min-w-0 flex-1">
                {o.name}
                {o.isDefault && <span className="ml-1 text-[9.5px] font-bold text-char-400">(standard)</span>}
                {o.note && <span className="ml-1 text-[9.5px] text-char-400">{o.note}</span>}
              </span>
              <span className="shrink-0 font-bold tabular-nums">{priceText(o.price, g.required)}</span>
            </li>
          ))}
        </ul>
      )}
      {g.table && (
        <table className="mt-1.5 w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-char-300 text-left">
              <th className="py-0.5 pr-2 font-bold text-char-500">Topping</th>
              {g.table.cols.map((c) => (
                <th key={c} className="py-0.5 pl-2 text-right font-bold text-char-500">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.table.rows.map((r, i) => {
              const head = r.group && r.group !== g.table!.rows[i - 1]?.group;
              return (
                <tr key={i} className={`border-b border-dotted border-char-200 ${head && i ? "border-t border-t-char-200" : ""}`}>
                  <td className="py-0.5 pr-2">
                    {r.name}
                    {head && <span className="ml-1.5 text-[9.5px] font-bold uppercase text-char-400">{r.group}</span>}
                  </td>
                  {r.prices.map((p, k) => (
                    <td key={k} className="py-0.5 pl-2 text-right font-bold tabular-nums">
                      {p === null ? "–" : priceText(p, false)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {g.note && <p className="mt-1.5 text-[10px] leading-snug text-char-500">{g.note}</p>}
    </div>
  );
}

function Item({ it, catalog }: { it: MsItem; catalog: Catalog }) {
  return (
    <article className="ms-avoid rounded-xl bg-white p-3 ring-1 ring-char-100">
      <div className="flex gap-3">
        <div className="grid h-[30mm] w-[30mm] shrink-0 place-items-center rounded-lg bg-[radial-gradient(circle,#FFF8EA,#F1DDB3)] p-1">
          <Pic pic={it.pic} catalog={catalog} className="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
            <h3 className="min-w-0 flex-1 font-display text-[19px] uppercase leading-none">{it.name}</h3>
            {it.prices.length === 1 && <p className="font-display text-[19px] leading-none text-tomato">{fmtRs(it.prices[0].price)}</p>}
          </div>
          {it.tags.length > 0 && (
            <p className="mt-1 flex flex-wrap gap-1">
              {it.tags.map((t) => (
                <span key={t} className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${t === "Vegetarian" ? "bg-basil/15 text-basil" : "bg-mustard/30 text-char"}`}>
                  {t}
                </span>
              ))}
            </p>
          )}
          {it.prices.length > 1 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {it.prices.map((p) => (
                <span key={p.label} className="rounded-md bg-char px-2 py-1 text-[11px] font-bold text-white">
                  {p.label} <span className="ml-1 text-mustard">{fmtRs(p.price)}</span>
                </span>
              ))}
            </div>
          )}
          {it.prices.length === 1 && it.prices[0].label && it.prices[0].label !== "Deal" && !(it.description ?? "").toLowerCase().includes(it.prices[0].label.toLowerCase()) && <p className="mt-0.5 text-[10.5px] font-bold text-char-400">{it.prices[0].label}</p>}
          {it.description && <p className="mt-1 text-[11px] leading-snug text-char-600">{it.description}</p>}
          {it.comes && (
            <p className="mt-1 text-[11px] leading-snug">
              <span className="font-bold">{it.comes.startsWith("Always with") ? "" : "Comes with: "}</span>
              {it.comes}
            </p>
          )}
          {it.uses.length > 0 && (
            <p className="mt-1 text-[10.5px] font-semibold text-char-500">
              Choices from the top of this section: {it.uses.join(" · ")}
            </p>
          )}
        </div>
      </div>
      {it.groups.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {it.groups.map((g, i) => (
            <Group key={i} g={g} wide={(g.options?.length ?? 0) > 6} />
          ))}
        </div>
      )}
    </article>
  );
}

/** Three pictures for the cover: the fullest round pizza, the fullest Detroit box (else a sub or
 *  sandwich, else another pizza) and a fruit juice: only from what's on this menu */
function coverPics(doc: MenuDoc, catalog: Catalog) {
  const items = doc.sections.flatMap((s) => s.items).filter((i) => i.id !== "custom-pizza");
  const shape = (i: MsItem) => (i.pic.kind === "pizza" ? catalog.sizes.find((z) => z.id === (i.pic as { sizeId: string }).sizeId)?.shape : null);
  const full = (i: MsItem) => (i.pic.kind === "pizza" ? Object.values(i.pic.toppings).reduce((a, b) => a + b, 0) : 0);
  const best = (list: MsItem[]) => [...list].sort((a, b) => full(b) - full(a))[0];
  const build = (i: MsItem) => catalog.products.find((p) => p.id === i.id)?.build;
  const juice = items.find((i) => i.pic.kind === "build" && build(i)?.type === "JUICE" && !build(i)?.own);
  const sub = items.find((i) => i.pic.kind === "build" && build(i) && build(i)!.type !== "JUICE" && !build(i)!.own);
  const rounds = [...items.filter((i) => shape(i) === "ROUND")].sort((a, b) => full(b) - full(a));
  const rects = items.filter((i) => shape(i) === "RECT");
  const pep = rects.find((i) => /pepperoni/i.test(i.name));
  return [rounds[0], pep ?? best(rects) ?? sub ?? rounds[1], juice].filter(Boolean) as MsItem[];
}

export function MenuSheet({ catalog, doc, shop, hours, dated }: { catalog: Catalog; doc: MenuDoc; shop: Shop; hours: string; dated: string }) {
  const meta = PRICE_LISTS.find((p) => p.id === doc.list)!;
  const title = meta.app ? `Menu for ${meta.app}` : "Menu";
  const root = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(-1);
  useEffect(() => {
    // pictures paint one at a time: the PDF waits for them all
    const t = setInterval(() => setPending(root.current?.querySelectorAll("[data-pic-pending]").length ?? 0), 400);
    return () => clearInterval(t);
  }, [doc]);
  const ready = pending === 0;
  // "from" prices use the menu items, not the bare build-your-own pizza base
  const fromPrice = (items: MsItem[]) => {
    const menu = items.filter((i) => i.id !== "custom-pizza");
    return Math.min(...(menu.length ? menu : items).flatMap((i) => i.prices.map((p) => p.price)).filter((n) => n > 0));
  };
  const footer = `${shop.name} · ${title} · ${dated}`.replace(/"/g, "'");

  return (
    <div>
      <style>{`
        @page { size: A4; margin: 11mm 11mm 13mm; @bottom-center { content: "${footer}  ·  page " counter(page) " of " counter(pages); font-size: 8pt; color: #8a8178; } }
        .ms-doc { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @media print {
          html, body, .staff { background: #fff !important; }
          .ms-avoid { break-inside: avoid; }
          .ms-head { break-after: avoid; }
          .ms-cover { break-after: page; }
        }
      `}</style>

      {/* screen only: which prices, and the download button */}
      <div className="mb-4 space-y-3 print:hidden">
        <div className="flex flex-wrap gap-2">
          {PRICE_LISTS.map((p) => (
            <Link key={p.id} href={`?for=${p.slug}`} className={`rounded-full px-4 py-2 text-sm font-bold ${p.id === doc.list ? "bg-char text-white" : "bg-white ring-1 ring-char-200"}`}>
              {p.label}
            </Link>
          ))}
          <button onClick={() => window.print()} disabled={!ready} className="btn-primary ml-auto disabled:opacity-60">
            {ready ? "⬇ Download PDF" : "Drawing the pictures…"}
          </button>
        </div>
        <p className="text-sm text-char-500">
          {doc.list === "WEB"
            ? "Prices as on the website and the POS."
            : `${meta.app} prices: the menu price + ${doc.markup}%, rounded up to Rs ${doc.roundTo} (Settings → Orders), the same prices the POS uses for ${meta.app} tickets.`}{" "}
          In the print window pick <b>Save as PDF</b> and paper size <b>A4</b>. {doc.itemCount} items.
        </p>
      </div>

      <div ref={root} data-ready={ready ? "1" : "0"} className="print-page ms-doc mx-auto max-w-[210mm] space-y-4 bg-white p-4 text-char shadow-sm ring-1 ring-char-100 sm:p-6 print:max-w-none print:p-0 print:shadow-none print:ring-0">
        {/* ── cover ── */}
        <section className="ms-cover">
          <div className="rounded-2xl bg-char-800 p-6 text-cream">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo.png" alt="" className="h-24 w-24 shrink-0" />
              <div className="min-w-0">
                <p className="font-display text-5xl uppercase leading-none">{shop.name}</p>
                <p className="mt-1 text-sm text-cream/80">{shop.tagline}</p>
                {shop.halal && <p className="mt-2 inline-block rounded-md bg-basil px-2 py-1 text-xs font-extrabold uppercase tracking-wide text-white">100% halal · made to order</p>}
              </div>
            </div>
            <p className="mt-6 font-display text-4xl uppercase leading-none text-mustard">{title}</p>
            <p className="mt-2 text-sm text-cream/80">
              {doc.list === "WEB" ? "Prices in Sri Lankan Rupees (Rs)." : `Prices in Sri Lankan Rupees (Rs) are our ${meta.app} prices.`} Valid from {dated}.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-[12px]">
            <div className="rounded-xl bg-[#FBF6EC] p-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-char-400">Address</p>
              <p className="font-bold">{shop.address}</p>
            </div>
            <div className="rounded-xl bg-[#FBF6EC] p-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-char-400">Phone</p>
              <p className="font-bold">{shop.phone}</p>
              {shop.instagram && <p className="text-char-500">Instagram @{shop.instagram}</p>}
            </div>
            <div className="rounded-xl bg-[#FBF6EC] p-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-char-400">Hours</p>
              <p className="whitespace-pre-line font-bold">{hours}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {coverPics(doc, catalog).map((it) => (
                <div key={it.id} className="relative h-[44mm] overflow-hidden rounded-xl bg-[radial-gradient(circle,#FFF8EA,#F1DDB3)]">
                  <div className="absolute inset-2">
                    <Pic pic={it.pic} catalog={catalog} className="h-full w-full" />
                  </div>
                </div>
              ))}
          </div>

          <div className="mt-3 rounded-xl p-3.5 ring-1 ring-char-100">
            <p className="font-display text-xl uppercase">How to read this menu</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] leading-snug">
              <li>Each item shows its picture, its price (one price per size where it comes in sizes) and what it comes with.</li>
              <li>
                <b>Choice groups</b> are what the customer can pick. <span className="rounded bg-tomato px-1 text-[10px] font-extrabold text-white">REQUIRED</span> means they must pick (for example a crust);{" "}
                <span className="rounded bg-char-100 px-1 text-[10px] font-extrabold">OPTIONAL</span> means they may add. The amount next to a choice is added to the item price; &ldquo;Included&rdquo; and &ldquo;Free&rdquo; cost nothing.
              </li>
              <li>Choices that apply to every item in a section (crust, extra toppings, bread, sweetness, ice) are listed once at the top of that section.</li>
              <li>&ldquo;(standard)&rdquo; marks what an item comes with when the customer changes nothing.</li>
            </ul>
          </div>

          <div className="mt-3 rounded-xl p-3.5 ring-1 ring-char-100">
            <p className="font-display text-xl uppercase">Contents</p>
            {/* a long menu lists its sections in two columns, so the cover stays one page */}
            <div className={doc.sections.length > 6 ? "mt-2 grid grid-cols-2 items-start gap-x-6" : "mt-2"}>
              {(doc.sections.length > 6
                ? [doc.sections.slice(0, Math.ceil(doc.sections.length / 2)), doc.sections.slice(Math.ceil(doc.sections.length / 2))]
                : [doc.sections]
              ).map((col, i) => (
                <table key={i} className="w-full text-[12px]">
                  <tbody>
                    {col.map((s) => (
                      <tr key={s.id} className="border-b border-dotted border-char-200">
                        <td className="py-1 font-bold">{s.name}</td>
                        <td className="whitespace-nowrap py-1 text-char-500">{s.items.length} {s.items.length === 1 ? "item" : "items"}</td>
                        <td className="whitespace-nowrap py-1 text-right font-bold tabular-nums">from {fmtRs(fromPrice(s.items))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
          </div>
        </section>

        {/* ── sections ── */}
        {doc.sections.map((s) => (
          <section key={s.id} className="space-y-2.5 pt-2">
            {/* the heading never ends a page on its own: it stays with the block under it */}
            <div className="ms-avoid space-y-2.5">
              <div className="rounded-xl bg-tomato px-4 py-2.5 text-white">
                <h2 className="font-display text-3xl uppercase leading-none">{s.name}</h2>
                {s.tagline && <p className="mt-0.5 text-[12px] text-white/85">{s.tagline}</p>}
              </div>
              {s.shared.length > 0 ? (
                <div className="space-y-1.5 rounded-xl p-2.5 ring-2 ring-mustard">
                  <p className="px-0.5 text-[11px] font-extrabold uppercase tracking-wide text-char-600">Choices for the {s.name.toLowerCase()} in this section</p>
                  {s.shared.map((g, i) => (
                    <Group key={i} g={g} wide={!g.options?.some((o) => o.note)} />
                  ))}
                </div>
              ) : (
                s.items[0] && <Item it={s.items[0]} catalog={catalog} />
              )}
            </div>
            {s.items.slice(s.shared.length > 0 ? 0 : 1).map((it) => (
              <Item key={it.id} it={it} catalog={catalog} />
            ))}
          </section>
        ))}
        <p className="pt-2 text-center text-[10px] text-char-400">
          {shop.name} · {shop.address} · {shop.phone} · prices valid from {dated}
        </p>
      </div>
    </div>
  );
}
