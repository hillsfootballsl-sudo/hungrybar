"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { unavailableAt } from "@/lib/availability";
import { isFreeLine, money } from "@/lib/pricing";
import { usePromo } from "./CartPanel";
import { useSlots } from "./LocationModal";
import { useStore } from "./StoreProvider";
import { Icon } from "./ui";
import { startNav } from "./NavProgress";

type DeliveryOption = { id: "OWN" | "PICKME" | "UBER"; name: string; fee: number; km: number | null; eta: number | null };
type Quote = {
  subtotal: number; promoDiscount: number; promoError?: string; discount: number; deliveryFee: number; total: number; pointsNeeded: number; pointsBalance: number | null; pointsEarnable: number;
  comebackDiscount: number;
  comeback: { percent: number; until: string; availableNow: boolean; applied: boolean; why: "min" | "promo" | "later" | "channel" | null; needed: number } | null;
  stampEarnable: boolean;
  delivery: { options: DeliveryOption[]; courier: { id: "PICKME" | "UBER"; name: string; fee: number; km: number; pay: "RIDER" | "BILL" } | null; needsChoice: boolean; couriersOn: boolean; payRider: boolean; addToBill: boolean; cashOnDelivery: boolean } | null;
};
const dayName = (ymd: string) => new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo", weekday: "short", day: "numeric", month: "short" });

function Step({ n, title, children, action, id }: { n: number; title: string; children: React.ReactNode; action?: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="card scroll-mt-28 p-5 md:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-lg h-head">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-char text-sm text-white">{n}</span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function CheckoutClient() {
  const s = useStore();
  const router = useRouter();
  const [promo, setPromo] = usePromo();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [pay, setPay] = useState<"CASH" | "PAYHERE">("CASH");
  const [courier, setCourier] = useState<"PICKME" | "UBER" | null>(null);
  const [courierPay, setCourierPay] = useState<"RIDER" | "BILL">("BILL");
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [retry, setRetry] = useState(0); // re-asks for the total after a dropped connection
  const m = s.mode;
  const slots = useSlots();

  useEffect(() => {
    if (s.me) {
      setName((n) => n || s.me!.name || "");
      const a = s.me.addresses.find((x) => x.zoneId === m.zoneId) ?? s.me.addresses[0];
      if (a && !address) {
        setAddress(a.address);
        setLandmark(a.landmark ?? "");
      }
    }
  }, [s.me]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s.ready && !m.type) s.openLocation();
  }, [s.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!s.lines.length || !m.type) return;
    const t = setTimeout(async () => {
      const del = m.type === "DELIVERY";
      let r: Response, j: Quote & { error?: string };
      try {
        r = await fetch("/api/checkout/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lines: s.lines, type: m.type, zoneId: del ? m.zoneId : null, promoCode: promo || null, courier: del ? courier : null, courierPay: del && courier ? courierPay : null, lat: geo?.lat ?? null, lng: geo?.lng ?? null }),
        });
        j = await r.json();
      } catch {
        setErr("No internet connection. Trying again…");
        setTimeout(() => setRetry((x) => x + 1), 4000);
        return;
      }
      if (r.ok) {
        setQuote(j);
        setErr(null);
      } else {
        setErr(j.error ?? "Something went wrong. Please try again.");
        if (courier && /Pin your location|isn't available/.test(j.error ?? "")) setCourier(null);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [s.lines, m.type, m.zoneId, promo, s.me, courier, courierPay, geo, retry]);

  // our riders switched off: start with the first Uber/PickMe option that has a price
  const opts = quote?.delivery?.options ?? [];
  useEffect(() => {
    if (!quote?.delivery?.needsChoice || courier) return;
    const first = opts.find((o) => o.id !== "OWN");
    if (first) setCourier(first.id as "PICKME" | "UBER");
  }, [quote?.delivery?.needsChoice, opts.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // the delivery charge can only be paid in the ways the shop allows
  useEffect(() => {
    const d = quote?.delivery;
    if (!d) return;
    if (courierPay === "RIDER" && !d.payRider) setCourierPay("BILL");
    if (courierPay === "BILL" && !d.addToBill) setCourierPay("RIDER");
  }, [quote?.delivery, courierPay]);
  const cashBlocked = !!quote?.delivery?.courier && !quote.delivery.cashOnDelivery;
  useEffect(() => {
    if (cashBlocked && pay === "CASH" && s.config.payhere) setPay("PAYHERE");
  }, [cashBlocked, pay, s.config.payhere]);

  const pinLocation = () => {
    if (!navigator.geolocation) return setErr("Your phone can't share its location. Please type your address.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeo({ lat: p.coords.latitude, lng: p.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setErr("Couldn't get your location. Allow location for hungrybar.lk, or type your address.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  if (!s.ready || s.me === undefined) return <div className="h-[60vh]" />;
  if (!s.lines.length)
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl h-head">Your cart is empty</h1>
        <Link href="/menu" className="btn-primary mt-6">Browse the menu</Link>
      </div>
    );

  const needsLogin = m.type !== "DINE_IN" && !s.me;
  const scheduled = m.when !== "ASAP" ? new Date(m.when) : null;
  const closedNow = unavailableAt(s.catalog, s.lines, scheduled ?? new Date());
  // Never a silent grey button: say what's missing and take the customer there
  type Blocker = { msg: string; go: () => void };
  const focus = (sel: string) => () => {
    const el = document.querySelector<HTMLElement>(sel);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => el?.focus({ preventScroll: true }), 350);
  };
  const blocker: Blocker | null = !s.config.accepting
    ? { msg: `We're not taking online orders right now. Please call ${s.config.shop.phone}.`, go: () => {} }
    : !m.type
      ? { msg: "Choose delivery or pickup", go: () => s.openLocation() }
      : needsLogin
        ? { msg: "Sign in with your mobile number to place the order", go: () => s.openLogin() }
        : !name.trim()
          ? { msg: "Add your name", go: focus("#co-name") }
          : m.type === "DELIVERY" && !m.zoneId
            ? { msg: "Choose your delivery area", go: () => s.openLocation() }
            : m.type === "DELIVERY" && address.trim().length <= 5
              ? { msg: "Add your house number and street", go: focus("#co-addr") }
              : m.type === "DELIVERY" && quote?.delivery?.needsChoice
                ? { msg: "Choose who delivers your order", go: focus("#who-delivers") }
                : closedNow.length
                  ? { msg: `${closedNow.join(", ")} ${closedNow.length > 1 ? "aren't" : "isn't"} available right now. Schedule it for later.`, go: () => s.openLocation() }
                  : cashBlocked && pay === "CASH"
                    ? { msg: "Cash isn't available with Uber / PickMe delivery. Choose card payment.", go: focus("#co-pay") }
                    : null;
  // the total couldn't be worked out (an item sold out, a bad coupon…): the button opens the cart to fix it
  const stuck = !quote && !!err && !/internet/.test(err);
  const tryPlace = () => {
    if (stuck) return s.setCartOpen(true);
    if (busy || !quote) return;
    if (blocker) {
      setNudge(true);
      blocker.go();
      return;
    }
    void place();
  };
  const chosen = quote?.delivery?.courier ?? null;

  const place = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/checkout/place", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: s.lines, type: m.type, zoneId: m.type === "DELIVERY" ? m.zoneId : null, address: m.type === "DELIVERY" ? address : null, landmark: m.type === "DELIVERY" ? landmark : null,
          lat: geo?.lat ?? null, lng: geo?.lng ?? null, tableToken: m.type === "DINE_IN" ? m.tableToken : null, scheduledFor: scheduled?.toISOString() ?? null,
          promoCode: promo || null, paymentMethod: pay, name, note: note || null,
          courier: m.type === "DELIVERY" ? courier : null, courierPay: m.type === "DELIVERY" && courier ? courierPay : null,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (s.me && m.type === "DELIVERY") {
        const rest = s.me.addresses.filter((a) => a.address !== address);
        void fetch("/api/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, addresses: [{ label: "Home", address, landmark, zoneId: m.zoneId ?? undefined }, ...rest].slice(0, 5) }) });
      }
      s.clear();
      setPromo("");
      void s.refreshMe();
      if (j.pay) {
        const st = await fetch(`/api/payhere/start?order=${j.id}`).then((x) => x.json());
        if (st.action) {
          const f = document.createElement("form");
          f.method = "POST";
          f.action = st.action;
          for (const [k, v] of Object.entries(st.fields)) {
            const i = document.createElement("input");
            i.type = "hidden";
            i.name = k;
            i.value = String(v ?? "");
            f.appendChild(i);
          }
          document.body.appendChild(f);
          f.submit();
          return;
        }
      }
      startNav();
      router.push(`/order/${j.id}?new=1`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-48 pt-6 md:px-6 lg:pb-32">
      <Link href="/menu" className="-ml-1 inline-flex items-center gap-1 px-1 py-2 text-sm font-bold text-char-500"><Icon name="left" className="h-4 w-4" /> Back to menu</Link>
      <h1 className="mt-2 text-3xl h-head md:text-4xl">Checkout</h1>
      {!s.config.accepting && <p className="mt-4 rounded-2xl bg-mustard/30 p-4 font-bold">We&apos;re not taking online orders right now. Please call {s.config.shop.phone}.</p>}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5">
          <Step id="co-step-details" n={1} title={needsLogin ? "Sign in to continue" : "Your details"}>
            {needsLogin ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-char-50 p-4">
                <p className="text-sm">Sign in with your mobile number to place the order and <b>earn ~{quote?.pointsEarnable ?? 0} points</b>.</p>
                <button onClick={() => s.openLogin()} className="btn-dark">Sign in with phone</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="co-name">Name</label>
                  <input id="co-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} />
                </div>
                {s.me && (
                  <div>
                    <span className="label">Mobile</span>
                    <p className="flex h-[50px] items-center rounded-xl bg-char-50 px-4 font-bold">+{s.me.phone}</p>
                  </div>
                )}
              </div>
            )}
          </Step>

          <Step n={2} title={m.type === "DELIVERY" ? "Delivery address" : m.type === "DINE_IN" ? "Dine-in" : "Pickup"} action={<button onClick={() => s.openLocation()} className="-my-2 px-1 py-2.5 text-sm font-bold text-tomato underline">Change</button>}>
            {m.type === "DELIVERY" ? (
              <div className="space-y-3">
                <p className="flex items-center gap-2 rounded-xl bg-char-50 px-3 py-2 text-sm font-bold"><Icon name="bike" className="h-4 w-4 text-tomato" /> {s.zone?.name} · {chosen ? `${chosen.name} · ${chosen.km} km` : s.config.ownRiders ? `${s.zone?.fee ? money(s.zone.fee) : "FREE delivery"} · ~${s.zone?.eta} min` : "by Uber or PickMe Flash"}</p>
                {(s.me?.addresses.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {s.me!.addresses.map((a, i) => (
                      <button key={i} onClick={() => { setAddress(a.address); setLandmark(a.landmark ?? ""); if (a.zoneId) s.setMode({ zoneId: a.zoneId }); }} className={`chip ${address === a.address ? "border-char bg-char text-white" : ""}`}>📍 {a.address.slice(0, 30)}</button>
                    ))}
                  </div>
                )}
                <div>
                  <label className="label" htmlFor="co-addr">House no. & street</label>
                  <textarea id="co-addr" className="input min-h-[80px]" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} placeholder="No. 12, Galle Road, Dehiwala" autoComplete="street-address" />
                </div>
                <div>
                  <label className="label" htmlFor="co-lm">Landmark (helps our rider)</label>
                  <input id="co-lm" className="input" value={landmark} onChange={(e) => setLandmark(e.target.value)} maxLength={200} placeholder="Opposite the mosque, blue gate" />
                </div>
                <button onClick={pinLocation} disabled={locating} className={`btn-sm btn ${geo ? "bg-basil text-white" : "btn-ghost"}`}>
                  <Icon name="pin" className="h-4 w-4" /> {locating ? "Finding you…" : geo ? "Exact location pinned ✓" : "Pin my exact location"}
                </button>

                {quote?.delivery && (quote.delivery.couriersOn || quote.delivery.needsChoice) ? (
                  <div className="border-t border-char-100 pt-4">
                    <p id="who-delivers" tabIndex={-1} className="label scroll-mt-28 outline-none">{s.config.ownRiders ? "Who delivers?" : "Choose Uber or PickMe Flash"}</p>
                    {!s.config.ownRiders && <p className="-mt-1 mb-2 text-xs text-char-400">You pay exactly the fare their app charges. We add nothing on top.</p>}
                    <div className="grid grid-cols-1 gap-2">
                      {opts.map((o) => {
                        const active = o.id === "OWN" ? !courier : courier === o.id;
                        return (
                          <button
                            key={o.id}
                            onClick={() => setCourier(o.id === "OWN" ? null : (o.id as "PICKME" | "UBER"))}
                            className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-char ring-2 ring-char" : "border-char-100"}`}
                            aria-pressed={active}
                          >
                            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${o.id === "PICKME" ? "bg-[#ffd400] text-char" : o.id === "UBER" ? "bg-char text-white" : "bg-tomato text-white"}`}>
                              {o.id === "PICKME" ? "PM" : o.id === "UBER" ? "Uber" : <Icon name="bike" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-bold">{o.name}</span>
                              <span className="block text-xs text-char-400">{o.id === "OWN" ? `~${o.eta} min` : `${o.km} km · we book it for you · their fare`}</span>
                            </span>
                            <span className="whitespace-nowrap font-extrabold">{o.id === "OWN" ? (o.fee ? money(o.fee) : "FREE") : `≈ ${money(o.fee)}`}</span>
                          </button>
                        );
                      })}
                      {!opts.some((o) => o.id !== "OWN") && !geo && (
                        <button onClick={pinLocation} className="flex items-center gap-3 rounded-2xl border border-dashed border-char-200 p-3 text-left">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#ffd400] text-sm font-extrabold">PM</span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-bold">Uber or PickMe Flash</span>
                            <span className="block text-xs text-char-400">Pin your location to see their prices</span>
                          </span>
                          <Icon name="pin" />
                        </button>
                      )}
                    </div>
                    {chosen && (
                      <div className="mt-3 rounded-2xl bg-char-50 p-3">
                        <p className="text-sm font-bold">How do you want to pay the {chosen.name} delivery?</p>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(
                            [
                              ["BILL", "Add it to my bill", `≈ ${money(chosen.fee)}. Set to the exact fare when we book`, quote?.delivery?.addToBill],
                              ["RIDER", "Pay the rider in cash", `The fare in their app, about ${money(chosen.fee)}`, quote?.delivery?.payRider],
                            ] as const
                          )
                            .filter((x) => x[3])
                            .map(([k, t, d]) => (
                              <button key={k} onClick={() => setCourierPay(k)} className={`rounded-xl border bg-white p-3 text-left ${courierPay === k ? "border-char ring-2 ring-char" : "border-char-100"}`} aria-pressed={courierPay === k}>
                                <span className="block text-sm font-bold">{t}</span>
                                <span className="block text-xs text-char-400">{d}</span>
                              </button>
                            ))}
                        </div>
                        <p className="mt-2 text-xs text-char-400">We book a {chosen.name} rider as soon as your food is ready, and you can follow them here. {money(chosen.fee)} is an estimate from the distance ({chosen.km} km): you pay exactly what {chosen.name} charges{chosen.pay === "BILL" && pay === "PAYHERE" ? " (paying online now charges the estimate)" : ""}.</p>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            ) : m.type === "DINE_IN" ? (
              <p className="font-bold">Table {m.tableLabel}. We&apos;ll bring it to you.</p>
            ) : (
              <p className="font-bold">Pick up at {s.config.shop.address}. Ready in ~{s.config.prepMinutes} minutes.</p>
            )}
            <div className="mt-4 flex items-center justify-between rounded-xl border border-char-100 px-3 py-2.5 text-sm">
              <span className="flex items-center gap-2 font-bold"><Icon name="clock" className="h-4 w-4" /> {scheduled ? `Scheduled: ${scheduled.toLocaleString("en-GB", { timeZone: "Asia/Colombo", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true })}` : "As soon as possible"}</span>
              <button onClick={() => s.openLocation()} className="-my-2 px-1 py-2.5 font-bold text-tomato underline">Change</button>
            </div>
            {closedNow.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mustard/25 p-3 text-sm font-bold">
                <span>We&apos;re closed at that time.</span>
                {slots[0] && <button onClick={() => s.setMode({ when: slots[0].iso })} className="btn-dark btn-sm">Schedule for {slots[0].day.toLowerCase()} {slots[0].label}</button>}
              </div>
            )}
          </Step>

          <Step id="co-pay" n={3} title="Payment">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ["CASH", "💵", m.type === "DELIVERY" ? "Cash on delivery" : m.type === "DINE_IN" ? "Pay at the table" : "Pay on pickup", chosen ? (cashBlocked ? "Not available with Uber / PickMe" : `Pay the ${chosen.name} rider`) : m.type === "DELIVERY" ? "Pay our rider" : "Cash or card at the shop"],
                  ["PAYHERE", "💳", "Card / eZ Cash", s.config.payhere ? "Secure payment by PayHere" : "Coming soon"],
                ] as const
              ).map(([k, icon, t, d]) => (
                <button key={k} disabled={(k === "PAYHERE" && !s.config.payhere) || (k === "CASH" && cashBlocked)} onClick={() => setPay(k)} className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition disabled:opacity-45 ${pay === k ? "border-char ring-2 ring-char" : "border-char-100"}`}>
                  <span className="text-2xl">{icon}</span>
                  <span>
                    <span className="block font-bold">{t}</span>
                    <span className="text-xs text-char-400">{d}</span>
                  </span>
                </button>
              ))}
            </div>
            <label className="label mt-4" htmlFor="co-note">Note for us (optional)</label>
            <input id="co-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ring the bell twice, extra napkins…" />
          </Step>
        </div>

        <aside className="lg:sticky lg:top-[calc(var(--hdr)+16px)] lg:self-start">
          <div className="card overflow-hidden">
            <div className="p-5">
              <h2 className="text-lg h-head">Order summary</h2>
              <ul className="mt-3 divide-y divide-char-100 text-sm">
                {s.priced.map((p) => (
                  <li key={p.line.key} className="flex justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="font-bold">{p.line.quantity}× {isFreeLine(p.line) ? "🎁 " : ""}{p.name}</p>
                      <p className="truncate text-xs text-char-400">{[p.sizeName, p.summary].filter(Boolean).join(" · ")}</p>
                    </div>
                    <span className="whitespace-nowrap font-bold">{isFreeLine(p.line) ? <span className="text-basil">FREE</span> : money(p.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = (new FormData(e.currentTarget).get("code") as string).trim().toUpperCase(); setPromo(v); }}>
                <input name="code" defaultValue={promo} key={promo} className="input py-2.5 uppercase" placeholder="Coupon code" aria-label="Coupon code" />
                <button className="btn-ghost btn-sm">Apply</button>
              </form>
              {quote?.promoError && promo && <p className="mt-1 text-xs font-bold text-tomato">{quote.promoError}</p>}
              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-bold">{money(quote?.subtotal ?? s.subtotal)}</dd></div>
                {!!quote?.comebackDiscount && <div className="flex justify-between text-basil"><dt>🎟️ Comeback {quote.comeback?.percent}% off</dt><dd className="font-bold">−{money(quote.comebackDiscount)}</dd></div>}
                {!!quote && quote.discount - quote.comebackDiscount > 0 && <div className="flex justify-between text-basil"><dt>Coupon {promo}</dt><dd className="font-bold">−{money(quote.discount - quote.comebackDiscount)}</dd></div>}
                {m.type === "DELIVERY" && (
                  <div className="flex justify-between">
                    <dt>Delivery{chosen ? ` · ${chosen.name}` : ""}</dt>
                    <dd className="font-bold">{chosen?.pay === "RIDER" ? <span className="font-normal text-char-500">≈ {money(chosen.fee)} to rider</span> : chosen ? `≈ ${money(quote?.deliveryFee ?? chosen.fee)}` : quote?.deliveryFee ? money(quote.deliveryFee) : s.config.ownRiders ? "FREE" : <span className="font-normal text-char-500">choose Uber or PickMe</span>}</dd>
                  </div>
                )}
                {!!quote?.pointsNeeded && <div className="flex justify-between text-basil"><dt>Points used</dt><dd className="font-bold">{quote.pointsNeeded.toLocaleString()} pts</dd></div>}
              </dl>
              <div className="mt-3 flex items-baseline justify-between border-t border-char-100 pt-3">
                <span className="font-extrabold">Total</span>
                <span className="text-3xl font-extrabold text-tomato">{money(quote?.total ?? s.subtotal)}</span>
              </div>
              {chosen?.pay === "BILL" && pay !== "PAYHERE" && <p className="mt-1 text-right text-xs text-char-400">The delivery part becomes the exact {chosen.name} fare when we book the rider.</p>}
              {quote && (s.config.rewards.enabled || quote.stampEarnable) && (
                <p className="mt-2 flex items-center gap-2 rounded-xl bg-mustard/20 px-3 py-2 text-sm font-bold">
                  <Icon name="star" className="h-4 w-4" /> You&apos;ll earn {[s.config.rewards.enabled ? `${quote.pointsEarnable} points` : null, quote.stampEarnable && !s.stamps?.stampedToday ? "1 stamp" : null].filter(Boolean).join(" + ")}
                </p>
              )}
              {quote?.comeback && !quote.comeback.applied && quote.comeback.why === "min" && quote.comeback.availableNow && (
                <p className="mt-2 rounded-xl bg-basil/10 px-3 py-2 text-sm font-bold text-basil">🎟️ Add {money(quote.comeback.needed)} more to get {quote.comeback.percent}% off + your next stamp</p>
              )}
              {quote?.comeback && !quote.comeback.applied && quote.comeback.why === "promo" && (
                <p className="mt-2 rounded-xl bg-char-50 px-3 py-2 text-xs">Your coupon saves more than your {quote.comeback.percent}% comeback offer, so we used the coupon. The offer stays until {dayName(quote.comeback.until)}.</p>
              )}
              {err && <p className="mt-3 rounded-xl bg-tomato-50 p-3 text-sm font-bold text-tomato-700">{err}</p>}
              {blocker && <p className={`mt-3 rounded-xl p-3 text-sm font-bold ${nudge ? "bg-tomato-50 text-tomato-700" : "bg-char-50 text-char-600"}`}>👉 {blocker.msg}</p>}
              <button disabled={busy || (!quote && !stuck)} onClick={tryPlace} className={`btn-primary mt-4 h-14 w-full text-lg ${blocker ? "opacity-60" : ""}`}>
                {busy ? "Placing…" : stuck ? "Review your cart" : !quote ? "Working out your total…" : pay === "PAYHERE" ? "Pay & place order" : "Place order"}
              </button>
              <p className="mt-2 text-center text-xs text-char-400">By ordering you agree to our <Link href="/terms" className="underline">terms</Link>.</p>
            </div>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom,0px))] z-40 border-t border-char-100 bg-white/95 px-4 py-2.5 shadow-[0_-6px_20px_rgba(0,0,0,.08)] backdrop-blur lg:hidden">
        <div className="mx-auto max-w-xl">
          {(err || (nudge && blocker)) && <p className="mb-1.5 truncate text-xs font-bold text-tomato-700">{err ?? `👉 ${blocker!.msg}`}</p>}
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-char-400">Total</p>
              <p className="whitespace-nowrap text-xl font-extrabold leading-tight text-tomato">{money(quote?.total ?? s.subtotal)}</p>
            </div>
            <button disabled={busy || (!quote && !stuck)} onClick={tryPlace} className={`btn-primary h-12 flex-1 text-base ${blocker ? "opacity-60" : ""}`}>
              {busy ? "Placing…" : stuck ? "Review your cart" : !quote ? "Working out total…" : pay === "PAYHERE" ? "Pay & place order" : "Place order"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
