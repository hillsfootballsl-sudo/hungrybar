"use client";
// The customer's stamp card: one stamp per visit-day, a free item for every full card.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { StampState } from "@/lib/stamps";
import { useStore } from "./StoreProvider";
import { Icon } from "./ui";

const short = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Colombo" });
const dayName = (key: string) => new Date(`${key}T12:00:00+05:30`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Colombo" });
/** Whole days from today (Colombo) to a YYYY-MM-DD date */
export function daysUntil(key: string) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
  return Math.round((Date.parse(`${key}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

/** One line about the comeback discount, for whichever state the customer is in */
export function comebackText(st: StampState): { title: string; sub: string; hot: boolean } | null {
  const c = st.comeback;
  const rule = st.comebackRule;
  if (!rule) return null;
  const cap = rule.max > 0 ? ` (up to Rs. ${rule.max.toLocaleString()})` : "";
  const min = st.minSpend > 0 ? ` on a bill from Rs. ${st.minSpend.toLocaleString()}` : "";
  if (!c) {
    if (st.progress === 0 && st.cards === 0) return { title: `Come back within ${rule.days} days, get ${rule.percent}% off`, sub: `After each stamp you have ${rule.days} days to get your next one with ${rule.percent}% off${cap}.`, hot: false };
    return { title: `Your next stamp starts a new ${rule.days}-day offer`, sub: `Visit again soon: after it you'll have ${rule.days} days to get ${rule.percent}% off the visit after.`, hot: false };
  }
  const left = daysUntil(c.until);
  if (c.availableNow)
    return {
      title: `⚡ ${c.percent}% off your next stamp`,
      sub: `${left <= 0 ? "Last day today!" : left === 1 ? "Ends tomorrow" : `${left} days left`}: order or visit by ${dayName(c.until)}${min} and save ${c.percent}%${cap}. Taken off automatically.`,
      hot: true,
    };
  if (st.stampedToday) return { title: `Next visit: ${c.percent}% off`, sub: `Come back by ${dayName(c.until)}${min} and save ${c.percent}%${cap}.`, hot: false };
  return { title: `✓ ${c.percent}% comeback discount used today`, sub: `It's on today's order. Your stamp lands when it's done.`, hot: false };
}

function ComebackBanner({ st }: { st: StampState }) {
  const t = comebackText(st);
  if (!t) return null;
  return (
    <div className={`relative mt-3 flex items-start gap-3 rounded-2xl p-3 text-left ${t.hot ? "bg-mustard text-char" : "bg-char/25 text-white"}`}>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-condensed text-lg ${t.hot ? "bg-char text-mustard" : "bg-white/15"}`}>%</span>
      <span className="min-w-0">
        <span className="block font-extrabold leading-tight">{t.title}</span>
        <span className={`block text-sm ${t.hot ? "text-char/80" : "text-white/80"}`}>{t.sub}</span>
      </span>
    </div>
  );
}

/** The card itself: circles that fill with a stamp of the logo */
export function StampGrid({ st, compact }: { st: StampState; compact?: boolean }) {
  const cols = st.perCard <= 8 ? 4 : 5;
  return (
    <div className="grid gap-2.5 sm:gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: st.perCard }, (_, i) => {
        const done = i < st.progress;
        const newest = done && i === st.progress - 1 && st.stampedToday;
        const last = i === st.perCard - 1;
        return (
          <div key={i} className={`relative grid aspect-square place-items-center rounded-full ${done ? "bg-cream-100 shadow-inner" : "border-2 border-dashed border-white/50 bg-white/10"}`} aria-label={done ? `Stamp ${i + 1}${st.dates[i] ? `, ${short(st.dates[i])}` : ""}` : `Empty stamp ${i + 1}`}>
            {done ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/logo.png" alt="" className={`h-[78%] w-[78%] -rotate-12 opacity-90 ${newest ? "animate-[stamp_.5s_ease-out]" : ""}`} />
                {!compact && st.dates[i] && <span className="absolute -bottom-1.5 rounded-full bg-char px-1.5 text-[9px] font-bold leading-4 text-white">{short(st.dates[i])}</span>}
              </>
            ) : last ? (
              <Icon name="gift" className="h-1/2 w-1/2 text-white/80" />
            ) : (
              <span className="font-condensed text-lg text-white/60 sm:text-xl">{i + 1}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CounterQr({ phone }: { phone: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const local = `0${phone.slice(2)}`;
  useEffect(() => {
    void import("qrcode").then((QR) => QR.default.toDataURL(local, { margin: 1, width: 240 }).then(setSrc));
  }, [local]);
  return (
    <div className="card flex items-center gap-4 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={`QR code for ${local}`} className="h-24 w-24 shrink-0 rounded-lg" /> : <div className="h-24 w-24 shrink-0 rounded-lg bg-char-50" />}
      <div className="min-w-0">
        <p className="font-extrabold">At the counter?</p>
        <p className="text-sm text-char-500">Show this code, or just tell the cashier your number:</p>
        <p className="mt-1 font-condensed text-2xl tracking-wider">{local.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3")}</p>
      </div>
    </div>
  );
}

/** Full stamp card section (Rewards page) */
export function StampCard({ top }: { top?: boolean } = {}) {
  const s = useStore();
  const st = s.stamps;
  if (!st?.enabled) return null;
  const left = st.perCard - st.progress;
  const inCart = new Set(s.lines.map((l) => l.voucherId).filter(Boolean));
  const use = (v: StampState["vouchers"][number]) => {
    s.add({ kind: v.kind, productId: v.productId, variantId: v.variantId ?? undefined, voucherId: v.id, quantity: 1 }, { silent: true });
    s.showToast(`${v.label} added to your cart`);
    s.setCartOpen(true);
  };

  return (
    <section id="stamps" className={`mx-auto max-w-xl scroll-mt-20 px-4 ${top ? "pt-5" : "pt-8"}`}>
      {top && <h1 className="mb-3 text-center text-sm font-bold uppercase tracking-[.2em] text-char-400">Your rewards</h1>}
      <div className="relative overflow-hidden rounded-[28px] bg-tomato p-5 text-white shadow-xl sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-white/80">{st.cardName}</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight">
              {s.me ? (st.progress === 0 && st.cards === 0 ? "Your first stamp is one visit away" : `${st.progress} of ${st.perCard} stamps`) : `Collect ${st.perCard} stamps, eat free`}
            </p>
          </div>
          {st.levels.length > 1 && <span className="shrink-0 rounded-full bg-char px-3 py-1 text-xs font-bold">Level {st.level}</span>}
        </div>
        <StampGrid st={st} />
        <div className="relative mt-5 rounded-2xl bg-char/25 p-3 text-center">
          {st.nextReward && (
            <p className="font-bold">
              {s.me ? (
                <>
                  {left} more {left === 1 ? "visit" : "visits"} for a <span className="text-mustard">{st.nextReward.replace(/^Free /i, "FREE ")}</span>
                </>
              ) : (
                <>
                  Fill the card for a <span className="text-mustard">{st.nextReward.replace(/^Free /i, "FREE ")}</span>
                </>
              )}
            </p>
          )}
          {s.me && <p className="mt-0.5 text-sm text-white/80">{st.stampedToday ? "✓ You've been stamped today. See you next time!" : "Order or visit today to get your next stamp."}</p>}
        </div>
        {s.me && <ComebackBanner st={st} />}
      </div>

      {s.me && top && !st.stampedToday && (
        <div className="mt-4 text-center">
          <Link href="/menu" className="btn-dark">
            {st.comeback?.availableNow ? `Order now · ${st.comeback.percent}% off + a stamp` : "Order now & get stamped"} <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      )}

      {!s.me && (
        <div className="mt-4 text-center">
          <button onClick={() => s.openLogin()} className="btn-dark">
            Log in to see your card <Icon name="arrow" className="h-4 w-4" />
          </button>
          <p className="mt-2 text-sm text-char-500">Stamps follow your phone number, so give it at the counter and they&apos;ll be waiting here.</p>
        </div>
      )}

      {st.vouchers.length > 0 && (
        <div className="mt-5 space-y-2">
          <p className="text-sm font-bold uppercase tracking-widest text-char-400">Your free {st.vouchers.length === 1 ? "item" : "items"}</p>
          {st.vouchers.map((v) => (
            <div key={v.id} className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-basil bg-basil/5 p-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-basil text-white">
                <Icon name="gift" className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold leading-tight">{v.label}</p>
                <p className="text-xs text-char-500">{v.expiresAt ? `Use by ${new Date(v.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "No expiry"} · online or at the counter</p>
              </div>
              {inCart.has(v.id) ? (
                <span className="text-sm font-bold text-basil">In cart ✓</span>
              ) : (
                <button onClick={() => use(v)} className="btn-primary btn-sm shrink-0">
                  Use now
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {s.me && (
        <div className="mt-5">
          <CounterQr phone={s.me.phone} />
        </div>
      )}

      {st.levels.length > 1 && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-bold uppercase tracking-widest text-char-400">Levels</p>
          <ol className="space-y-2">
            {st.levels.map((l) => {
              const current = s.me && l.level === st.level;
              const passed = s.me && l.level < st.level;
              return (
                <li key={l.level} className={`flex items-center gap-3 rounded-2xl p-3 ${current ? "bg-char text-white" : "bg-char-50"}`}>
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-condensed text-lg ${current ? "bg-mustard text-char" : passed ? "bg-basil text-white" : "bg-white"}`}>{passed ? "✓" : l.level}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold uppercase tracking-wider opacity-70">Level {l.level} · {st.perCard} stamps</span>
                    <span className="block font-bold">{l.label}</span>
                  </span>
                  {current && <span className="text-xs font-bold text-mustard">You&apos;re here</span>}
                </li>
              );
            })}
          </ol>
          {st.restart && <p className="mt-2 text-xs text-char-500">After level {st.levels.length}, you start again at level 1.</p>}
        </div>
      )}

      <ul className="mt-5 space-y-1.5 text-sm text-char-600">
        <li>• One stamp for each day you order: dine-in, takeaway or delivery{st.minSpend > 0 ? ` (bills from Rs. ${st.minSpend.toLocaleString()})` : ""}.</li>
        <li>• {st.perCard} stamps fill a card and unlock a free item. Use it online or at the counter.</li>
        {st.comebackRule && (
          <li>
            • Come back within {st.comebackRule.days} days of a stamp and that visit is {st.comebackRule.percent}% off{st.comebackRule.max > 0 ? ` (up to Rs. ${st.comebackRule.max.toLocaleString()})` : ""}. Miss it and you still get the stamp, just without the discount. It doesn&apos;t add to coupon codes: you get whichever saves more.
          </li>
        )}
        <li>
          • You earn {s.config.rewards.pointName} as well. <Link href="#points" className="font-bold underline">See points</Link>
        </li>
      </ul>
    </section>
  );
}

/** Small card for the account page */
export function StampMini() {
  const s = useStore();
  const st = s.stamps;
  if (!st?.enabled) return null;
  if (!s.me)
    return (
      <button onClick={() => s.openLogin()} className="mt-4 flex w-full items-center gap-4 rounded-[22px] bg-tomato p-4 text-left text-white shadow-lg">
        <div className="w-36 shrink-0 sm:w-44">
          <StampGrid st={st} compact />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-white/80">{st.cardName}</p>
          <p className="text-xl font-extrabold leading-tight">Collect {st.perCard} stamps, eat free</p>
          <p className="text-sm text-white/85">1 stamp every visit{st.comebackRule ? ` · come back within ${st.comebackRule.days} days for ${st.comebackRule.percent}% off` : ""}</p>
          <p className="mt-1.5 inline-block rounded-full bg-white px-3 py-1 text-xs font-extrabold text-tomato">Log in to start →</p>
        </div>
      </button>
    );
  return (
    <Link href="/rewards#stamps" className="mt-4 flex items-center gap-4 rounded-[22px] bg-tomato p-4 text-white shadow-lg">
      <div className="w-36 shrink-0 sm:w-44">
        <StampGrid st={st} compact />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-widest text-white/80">{st.cardName}</p>
        <p className="text-xl font-extrabold">
          {st.progress}/{st.perCard} stamps
        </p>
        <p className="text-sm text-white/85">{st.vouchers.length ? `🎁 ${st.vouchers.length} free ${st.vouchers.length === 1 ? "item" : "items"} to use` : st.nextReward ? `Next: ${st.nextReward}` : ""}</p>
        {st.comeback?.availableNow && (
          <p className="mt-1 inline-block rounded-full bg-mustard px-2 py-0.5 text-xs font-extrabold text-char">
            ⚡ {st.comeback.percent}% off till {dayName(st.comeback.until)}
          </p>
        )}
      </div>
    </Link>
  );
}
