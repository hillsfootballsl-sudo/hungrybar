import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/auth";
import { charityTotals, customerCharity } from "@/lib/charity";
import { db } from "@/lib/db";
import { memo } from "@/lib/memo";
import { money } from "@/lib/pricing";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getSetting("charity");
  return { title: c.name, description: "A fixed amount from everything you order at Hungry Bar goes to charity. See how much our customers have given together." };
}

function Heart({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 20s-7-4.5-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 5c-2.3 4.5-9.3 9-9.3 9z" />
    </svg>
  );
}

export default async function CharityPage() {
  const settings = await getSetting("charity");
  if (!settings.enabled) notFound();
  const [totals, sizes, items, deals, me] = await Promise.all([
    charityTotals(),
    memo("charity-sizes", 60_000, () => db.pizzaSize.findMany({ where: { active: true, charity: { gt: 0 } }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, charity: true, shape: true } })),
    memo("charity-items-by-category", 60_000, () =>
      db.productVariant.findMany({
        where: { active: true, charity: { gt: 0 }, sizeId: null, product: { active: true, kind: "ITEM", category: { active: true } } },
        select: { id: true, charity: true, name: true, product: { select: { name: true, sortOrder: true, category: { select: { id: true, name: true, sortOrder: true } } } } },
      }),
    ),
    memo("charity-deals", 60_000, () => db.product.count({ where: { active: true, kind: "COMBO" } })),
    getCustomer().catch(() => null),
  ]);
  const mine = me ? await customerCharity(me.id) : null;
  // One row per menu section: "Rs 20 each", or the range with each item's amount underneath
  const groups = new Map<string, { name: string; sort: number; list: { name: string; amount: number; sort: number }[] }>();
  for (const v of items) {
    const c = v.product.category;
    const g = groups.get(c.id) ?? { name: c.name, sort: c.sortOrder, list: [] };
    g.list.push({ name: v.product.name + (v.name && !["Regular", "Glass", "Personal", "1 pc", "500ml", "8 inch"].includes(v.name) ? ` (${v.name})` : ""), amount: v.charity, sort: v.product.sortOrder });
    groups.set(c.id, g);
  }
  const sections = [...groups.values()].sort((a, b) => a.sort - b.sort).map((g) => {
    const amounts = g.list.map((x) => x.amount);
    const lo = Math.min(...amounts), hi = Math.max(...amounts);
    return { ...g, lo, hi, list: g.list.sort((a, b) => a.amount - b.amount || a.sort - b.sort) };
  });
  const started = totals.raised > 0 || totals.given > 0; // no "Rs. 0" boxes before the first completed order
  const paras = settings.story.split(/\n{2,}|\r\n\r\n/).map((x) => x.trim()).filter(Boolean);
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });

  return (
    <div className="pb-24">
      <section className="doodles-dark px-5 pb-12 pt-10 text-white md:pb-16 md:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[.14em] text-mustard">
            <Heart className="h-4 w-4" /> {settings.name}
          </span>
          <h1 className="mt-4 font-condensed text-[clamp(2.6rem,9vw,4.8rem)] uppercase leading-[.92]">Every order gives back</h1>
          <p className="mx-auto mt-4 max-w-xl text-base font-semibold text-white/80 md:text-lg">
            A fixed amount from everything you order (pizzas, subs, juices, the lot) goes into our charity fund. It isn&apos;t added to your bill: it comes out of what you already pay.
          </p>
          {settings.supports && (
            <p className="mx-auto mt-4 max-w-xl rounded-2xl bg-white/10 px-4 py-3 text-sm font-bold text-white/90">
              Who it supports: <span className="text-mustard">{settings.supports}</span>
            </p>
          )}
        </div>
        <div className={`mx-auto mt-8 grid max-w-3xl gap-3 ${started ? "grid-cols-2 md:grid-cols-3" : "md:grid-cols-2"}`}>
          {!started && (
            <div className="rounded-3xl bg-white/[.08] p-4 text-center ring-1 ring-white/10 md:p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-white/60">Running total</p>
              <p className="mt-1 text-lg font-extrabold leading-tight">Starts with your next order</p>
              <p className="text-xs text-white/55">The total raised and given will show here.</p>
            </div>
          )}
          {started && (
          <>
          <div className="rounded-3xl bg-white/[.08] p-4 text-center ring-1 ring-white/10 md:p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-white/60">Raised together</p>
            <p className="mt-1 text-2xl font-extrabold text-mustard md:text-3xl">{money(totals.raised)}</p>
            <p className="text-xs text-white/55">from {totals.orders.toLocaleString()} order{totals.orders === 1 ? "" : "s"}</p>
          </div>
          <div className="rounded-3xl bg-white/[.08] p-4 text-center ring-1 ring-white/10 md:p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-white/60">Given so far</p>
            <p className="mt-1 text-2xl font-extrabold md:text-3xl">{money(totals.given)}</p>
            <p className="text-xs text-white/55">{totals.donationsCount ? `in ${totals.donationsCount} donation${totals.donationsCount === 1 ? "" : "s"}` : "first donation coming up"}</p>
          </div>
          </>
          )}
          <div className={`rounded-3xl bg-tomato p-4 text-center md:p-5 ${started ? "col-span-2 md:col-span-1" : ""}`}>
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">{mine ? "Your share" : "Yours could be here"}</p>
            {mine ? (
              <>
                <p className="mt-1 text-2xl font-extrabold md:text-3xl">{money(mine.total)}</p>
                <p className="text-xs text-white/80">from your {mine.orders} order{mine.orders === 1 ? "" : "s"}. Thank you!</p>
              </>
            ) : (
              <>
                <p className="mt-1 text-lg font-extrabold leading-tight">Sign in to see what you&apos;ve given</p>
                <Link href="/account" className="mt-2 inline-block text-xs font-extrabold underline">Go to my account</Link>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-5">
        <section className="mt-10">
          <h2 className="text-2xl font-extrabold md:text-3xl">How it works</h2>
          <ol className="mt-4 grid gap-3 md:grid-cols-3">
            {[
              ["You order", "Anything on the menu, online, by phone or in the shop."],
              ["We set money aside", "A fixed amount for each item is recorded on your order and counted once it's completed."],
              ["We give it out", "We donate from the fund and record every donation, so the totals above stay honest."],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-3xl bg-cream-100 p-4">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-char text-sm font-extrabold text-white">{i + 1}</span>
                <p className="mt-2 font-extrabold">{t}</p>
                <p className="text-sm text-char-500">{d}</p>
              </li>
            ))}
          </ol>
          {(sizes.length > 0 || sections.length > 0) && (
            <div className="card mt-4 divide-y divide-char-100">
              {sizes.map((sz) => (
                <div key={sz.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="font-bold">{sz.shape === "RECT" ? sz.name : `${sz.name} pizza`}</span>
                  <span className="flex shrink-0 items-center gap-1.5 font-extrabold text-tomato"><Heart className="h-4 w-4" /> {money(sz.charity)}</span>
                </div>
              ))}
              {sections.map((g) => (
                <div key={g.name} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold">{g.name}</span>
                    <span className="flex shrink-0 items-center gap-1.5 font-extrabold text-tomato">
                      <Heart className="h-4 w-4" /> {g.lo === g.hi ? <>{money(g.lo)}<span className="text-xs font-bold text-char-400">each</span></> : `${money(g.lo)}–${g.hi}`}
                    </span>
                  </div>
                  {g.lo !== g.hi && <p className="mt-0.5 text-xs leading-relaxed text-char-500">{g.list.map((x) => `${x.name} ${money(x.amount)}`).join(" · ")}</p>}
                </div>
              ))}
              {deals > 0 && (
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="font-bold">Deals &amp; combos</span>
                  <span className="text-right text-sm font-bold text-char-500">The amounts of everything inside, added up</span>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="mt-10">
          <h2 className="text-2xl font-extrabold md:text-3xl">Our story</h2>
          {paras.length ? (
            <div className="mt-3 space-y-3 text-char-600">
              {paras.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          ) : (
            <p className="mt-3 text-char-600">
              Good food should do some good too. That&apos;s why part of everything from our kitchen goes into a fund we give away. Every rupee is counted by the same system that rings up your order, and every donation we make is recorded against it.
            </p>
          )}
          {settings.link && (
            <a href={settings.link} target="_blank" rel="noreferrer" className="btn-ghost mt-4">
              See who we support
            </a>
          )}
        </section>

        {totals.donations.length > 0 && (
          <section className="mt-10">
            <h2 className="text-2xl font-extrabold md:text-3xl">Recent donations</h2>
            <ul className="card mt-4 divide-y divide-char-100">
              {totals.donations.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-bold">{d.note || "Donation"}</p>
                    <p className="text-xs text-char-400">{fmtDate(d.date)}</p>
                  </div>
                  <span className="shrink-0 font-extrabold">{money(d.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-12 rounded-[28px] bg-char p-6 text-center text-white md:p-8">
          <p className="font-condensed text-3xl uppercase md:text-4xl">Hungry? Do some good.</p>
          <p className="mt-1 text-white/70">Every order counts.</p>
          <Link href="/menu?c=pizzas" className="btn-primary mt-5">Order a pizza</Link>
        </div>
      </div>
    </div>
  );
}
