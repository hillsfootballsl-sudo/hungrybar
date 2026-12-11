"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PizzaArt } from "@/components/PizzaArt";
import { money } from "@/lib/pricing";
import { fmtClock, fmtDateTime } from "@/lib/time";
import { courierLabel, headline, timeline } from "@/lib/timeline";
import type { Track } from "@/lib/track";
import type { CartLine } from "@/lib/types";
import { ReviewSheet, skipRating } from "./Review";
import { useStore } from "./StoreProvider";
import { Icon } from "./ui";

type O = Track;

const b64ToU8 = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

function PushPrompt({ orderId }: { orderId: string }) {
  const s = useStore();
  const [state, setState] = useState<"hidden" | "ask" | "done" | "denied">("hidden");
  useEffect(() => {
    if (!s.config.vapidKey || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (Notification.permission === "default") setState("ask");
    else if (Notification.permission === "granted") void subscribe(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const subscribe = async (silent = false) => {
    try {
      if (!silent) {
        const p = await Notification.requestPermission();
        if (p !== "granted") return setState("denied");
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(s.config.vapidKey!) }));
      await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), orderId }) });
      setState("done");
    } catch {
      setState("hidden");
    }
  };
  if (state === "hidden") return null;
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-mustard"><Icon name="bell" /></span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{state === "done" ? "Notifications on ✓" : state === "denied" ? "Notifications are blocked" : "Get notified at every step"}</p>
        <p className="text-xs text-char-500">{state === "done" ? "We'll ping this phone as your order moves." : state === "denied" ? "You can allow them in your browser settings." : "We'll only message you about this order."}</p>
      </div>
      {state === "ask" && (
        <div className="flex gap-2">
          <button onClick={() => setState("hidden")} className="btn-ghost btn-sm">Not now</button>
          <button onClick={() => subscribe()} className="btn-dark btn-sm">Allow</button>
        </div>
      )}
    </div>
  );
}

export function TrackClient({ initial }: { initial: O }) {
  const s = useStore();
  const params = useSearchParams();
  const [o, setO] = useState(initial);
  const [rateOpen, setRateOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = async () => {
    const r = await fetch(`/api/orders/${o.id}`, { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    setO((x) => ({ ...x, ...j }));
    if (j.status === "COMPLETED") void s.refreshMe();
  };
  useEffect(() => {
    if (["COMPLETED", "CANCELLED"].includes(o.status)) return;
    const t = setInterval(refresh, 6000);
    const vis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [o.id, o.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // "How was it?" once it's done (straight away if they came from the notification)
  useEffect(() => {
    if (o.status !== "COMPLETED" || o.rating) return;
    if (o.hasCustomer && !s.me) return;
    const fromPush = params.get("rate") === "1";
    let skippedBefore = false;
    try {
      skippedBefore = localStorage.getItem(`hb_rate_skip_${o.id}`) === "1";
    } catch {}
    if (skippedBefore && !fromPush) return;
    const t = setTimeout(() => setRateOpen(true), fromPush ? 300 : 1800);
    return () => clearTimeout(t);
  }, [o.status, o.rating, o.id, o.hasCustomer, s.me, params]);

  const steps = useMemo(() => timeline(o), [o]);
  const cancelled = o.status === "CANCELLED";
  const head = headline(steps, cancelled);
  const pizza = o.items.find((i) => i.kind === "PIZZA")?.line as CartLine | undefined;
  const rider = courierLabel(o.courier);
  const doneCount = steps.filter((x) => x.state === "done").length;
  const pct = cancelled ? 0 : Math.min(100, Math.round((doneCount / steps.length) * 100));
  const etaLine =
    o.status === "COMPLETED" || cancelled
      ? null
      : o.scheduledFor
        ? null
        : o.type === "DELIVERY"
          ? `Usually ${o.eta}–${o.eta + 15} min after ordering`
          : `Usually ready in ${s.config.prepMinutes}–${s.config.prepMinutes + 5} min`;

  const confirmReceived = async () => {
    setConfirming(true);
    const r = await fetch(`/api/orders/${o.id}/received`, { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setConfirming(false);
    if (!r.ok) return setMsg(j.error ?? "Couldn't update. Please try again.");
    await refresh();
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-28 pt-6">
      <div className="overflow-hidden rounded-[28px] bg-char text-white">
        <div className="doodles-dark grid grid-cols-[1fr_auto] items-center gap-4 p-5 md:p-8">
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-[.25em] text-mustard">Order #{o.code}</p>
            <h1 className="mt-1 text-3xl h-head md:text-5xl">{cancelled ? "Cancelled" : head?.title}</h1>
            <p className="mt-1 text-white/80">{cancelled ? o.cancelReason || "This order was cancelled. Call us if this is unexpected." : head?.sub}</p>
            {o.scheduledFor && !cancelled && o.status !== "COMPLETED" && <p className="mt-3 inline-block rounded-full bg-mustard px-3 py-1 text-sm font-bold text-char">Scheduled · {fmtDateTime(o.scheduledFor)}</p>}
            {etaLine && <p className="mt-2 text-sm text-white/60">Placed {fmtClock(o.createdAt)} · {etaLine}</p>}
            {o.paymentMethod === "PAYHERE" && <p className="mt-2 text-sm">{o.paymentStatus === "PAID" ? "✅ Card payment received" : o.paymentStatus === "FAILED" ? "❌ Card payment failed — pay cash or call us" : "⏳ Waiting for card payment"}</p>}
          </div>
          {pizza?.sizeId ? (
            <div className={`h-28 w-28 md:h-40 md:w-40 ${o.status === "PREPARING" ? "animate-wiggle" : ""}`}>
              <PizzaArt catalog={s.catalog} sizeId={pizza.sizeId} crustId={pizza.crustId} toppings={pizza.toppings ?? {}} sliced={doneCount >= 4} steam={o.status === "PREPARING" || o.status === "READY"} board={false} className="h-full w-full" />
            </div>
          ) : (
            <span className="text-6xl md:text-7xl">{head?.icon ?? "🍕"}</span>
          )}
        </div>
        {!cancelled && (
          <div className="px-5 pb-5 md:px-8">
            <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Order progress">
              <div className="h-full rounded-full bg-mustard transition-[width] duration-700" style={{ width: `${Math.max(6, pct)}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          {!cancelled && (
            <section className="card p-5" aria-label="Order progress">
              <ol className="relative">
                {steps.map((st, i) => (
                  <li key={st.key} className="relative flex gap-4 pb-6 last:pb-0">
                    {i < steps.length - 1 && <span className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 ${st.state === "done" ? "bg-basil" : "bg-char-100"}`} aria-hidden="true" />}
                    <span
                      className={`relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg ${
                        st.state === "done" ? "bg-basil text-white" : st.state === "now" ? "bg-mustard ring-4 ring-mustard/30" : "bg-char-50 grayscale"
                      }`}
                    >
                      {st.state === "done" ? <Icon name="check" className="h-5 w-5" /> : st.icon}
                      {st.state === "now" && <span className="absolute inset-0 animate-ping rounded-full bg-mustard/40" aria-hidden="true" />}
                    </span>
                    <div className={`min-w-0 flex-1 pt-1 ${st.state === "next" ? "opacity-40" : ""}`}>
                      <div className="flex items-baseline justify-between gap-3">
                        <p className={`font-bold ${st.state === "now" ? "text-lg" : ""}`}>{st.title}</p>
                        {st.at && <span className="shrink-0 text-xs font-bold text-char-400">{fmtClock(st.at)}</span>}
                      </div>
                      {st.state !== "next" && <p className="text-sm text-char-500">{st.sub}</p>}
                      {st.key === "pickedup" && st.state !== "next" && o.courierLink && (
                        <a href={o.courierLink} target="_blank" rel="noreferrer noopener" className="btn-dark btn-sm mt-2">
                          <Icon name="pin" className="h-4 w-4" /> Track your {rider ?? ""} rider
                        </a>
                      )}
                      {st.key === "ontheway" && st.state === "now" && rider && (
                        <div className="mt-3 rounded-2xl bg-cream-100 p-3">
                          <p className="text-sm">Got your order?</p>
                          <button onClick={confirmReceived} disabled={confirming} className="btn-primary btn-sm mt-2 w-full">
                            {confirming ? "Updating…" : "Yes, I got it 👍"}
                          </button>
                          {msg && <p className="mt-2 text-xs font-bold text-tomato">{msg}</p>}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {o.status === "COMPLETED" && (
            <section className="card flex items-center gap-4 p-5">
              <span className="text-4xl">{o.rating ? "⭐" : "🍕"}</span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{o.rating ? `You rated it ${o.rating} star${o.rating > 1 ? "s" : ""}. Thanks!` : "How was your order?"}</p>
                <p className="text-sm text-char-500">{o.rating ? "Your feedback goes straight to the owner." : "Tell us in 5 seconds."}</p>
              </div>
              {!o.rating && (!o.hasCustomer || s.me) && (
                <button onClick={() => setRateOpen(true)} className="btn-primary btn-sm">
                  Rate
                </button>
              )}
            </section>
          )}

          <div className="card p-5">
            <h2 className="text-lg h-head">Items</h2>
            <ul className="mt-2 divide-y divide-char-100 text-sm">
              {o.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-bold">{i.quantity}× {i.name} {i.sizeName && <span className="font-normal text-char-400">· {i.sizeName}</span>}</p>
                    {i.summary && <p className="text-xs text-tomato-700">{i.summary}</p>}
                  </div>
                  <span className="font-bold">{i.lineTotal ? money(i.lineTotal) : <span className="text-basil">FREE</span>}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-1 border-t border-char-100 pt-3 text-sm">
              {o.discount > 0 && <div className="flex justify-between text-basil"><dt>{o.discountNote || "Discount"}</dt><dd>−{money(o.discount)}</dd></div>}
              {o.type === "DELIVERY" && (
                <div className="flex justify-between">
                  <dt>Delivery{rider ? ` by ${rider}` : ""}</dt>
                  <dd>{o.courierPay === "RIDER" ? "pay the rider" : o.courier ? (o.courierLink ? `${money(o.deliveryFee)} (${rider}'s fare)` : `≈ ${money(o.deliveryFee)}`) : o.deliveryFee ? money(o.deliveryFee) : "FREE"}</dd>
                </div>
              )}
              <div className="flex justify-between text-lg font-extrabold"><dt>Total</dt><dd>{money(o.total)}</dd></div>
            </dl>
            {o.courierPay === "RIDER" && o.courierFee > 0 && (
              <p className="mt-3 rounded-xl bg-mustard/20 p-3 text-sm">
                🛵 Please pay the {rider} rider about <b>{money(o.courierFee)}</b> in cash for the delivery{o.paymentMethod === "CASH" && o.paymentStatus !== "PAID" ? `, plus ${money(o.total)} for your food` : ""}.
              </p>
            )}
          </div>
        </div>
        <div className="space-y-3">
          {!["COMPLETED", "CANCELLED"].includes(o.status) && <PushPrompt orderId={o.id} />}
          {o.pointsEarned > 0 && !cancelled && (
            <div className="card bg-mustard/20 p-4">
              <p className="font-extrabold">⭐ {o.status === "COMPLETED" ? `${o.pointsEarned} points added` : `${o.pointsEarned} points on the way`}</p>
              <p className="text-xs text-char-500">{o.status === "COMPLETED" ? "Your stamp card and points are updated in Rewards." : "Points and your stamp are added when the order is completed."}</p>
            </div>
          )}
          {o.charity > 0 && !cancelled && s.config.charity.enabled && (
            <Link href="/charity" className="card flex items-center gap-3 bg-cream-100 p-4 hover:ring-1 hover:ring-mustard">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mustard text-char"><Icon name="heart" fill className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{money(o.charity)} {o.status === "COMPLETED" ? "went" : "goes"} to charity</span>
                <span className="block text-xs text-char-500">from this order, through {s.config.charity.name}</span>
              </span>
              <Icon name="right" className="h-5 w-5 text-char-400" />
            </Link>
          )}
          <a href={`https://wa.me/${s.config.shop.whatsapp}?text=${encodeURIComponent(`Hi Hungry Bar! About my order #${o.code}`)}`} target="_blank" rel="noreferrer" className="btn w-full bg-[#25D366] text-white">WhatsApp us</a>
          <p className="text-center text-sm">or call <a href={`tel:${s.config.shop.phone.replace(/\s/g, "")}`} className="font-bold underline">{s.config.shop.phone}</a></p>
          <Link href="/menu" className="btn-dark w-full">Order more</Link>
        </div>
      </div>
      <ReviewSheet
        order={{ id: o.id, code: o.code, items: o.items.map((i) => i.name) }}
        open={rateOpen}
        onClose={() => {
          setRateOpen(false);
          skipRating(o.id);
        }}
        onDone={(rating) => setO((x) => ({ ...x, rating }))}
      />
    </div>
  );
}
