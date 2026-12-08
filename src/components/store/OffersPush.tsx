"use client";
// Offer notifications: a one-time ask inside the installed app, and an on/off switch on the
// Account and Rewards pages. Order-update notifications (order tracking page) stay separate:
// allowing those doesn't sign anyone up for offers.
import { useCallback, useEffect, useState } from "react";
import { isIos, isStandalone } from "./Install";
import { useStore } from "./StoreProvider";
import { Icon } from "./ui";

const b64ToU8 = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};
const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

type Status = "loading" | "unsupported" | "ios-install" | "blocked" | "off" | "on";

export function usePushOffers() {
  const s = useStore();
  const key = s.config.vapidKey;
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supported = !!key && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
    if (!supported) return setStatus(isIos() && !isStandalone() && !!key ? "ios-install" : "unsupported");
    if (Notification.permission === "denied") return setStatus("blocked");
    if (Notification.permission === "granted" && ls.get("hb_offers") === "on") return setStatus("on");
    setStatus("off");
  }, [key]);

  const setOffers = useCallback(
    async (on: boolean) => {
      if (!key) return false;
      setBusy(true);
      try {
        if (on && Notification.permission !== "granted") {
          const p = await Notification.requestPermission();
          if (p !== "granted") {
            setStatus(p === "denied" ? "blocked" : "off");
            return false;
          }
        }
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub && !on) {
          ls.set("hb_offers", "off");
          setStatus("off");
          return true;
        }
        sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
        const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), offers: on }) });
        if (!r.ok) throw new Error("save failed");
        ls.set("hb_offers", on ? "on" : "off");
        setStatus(on ? "on" : "off");
        return true;
      } catch {
        return false;
      } finally {
        setBusy(false);
      }
    },
    [key],
  );
  return { status, busy, setOffers };
}

/** On/off switch (Account → Settings, Rewards page) */
export function OffersToggle({ className = "" }: { className?: string }) {
  const p = usePushOffers();
  const s = useStore();
  if (p.status === "loading" || p.status === "unsupported") return null;
  return (
    <div className={`card flex items-center gap-3 p-4 ${className}`}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-mustard">
        <Icon name="bell" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">Offers & free-item alerts</p>
        <p className="text-xs text-char-500">
          {p.status === "on"
            ? "On for this phone. We'll tell you about deals and when you earn a stamp."
            : p.status === "blocked"
              ? "Notifications are blocked for hungrybar.lk. Allow them in your phone's settings, then come back."
              : p.status === "ios-install"
                ? "On iPhone, add Hungry Bar to your Home Screen first (Share → Add to Home Screen), then open it from there."
                : "Be the first to hear about deals, new pizzas and your stamp card."}
        </p>
      </div>
      {(p.status === "on" || p.status === "off") && (
        <button
          disabled={p.busy}
          onClick={async () => {
            const ok = await p.setOffers(p.status !== "on");
            if (!ok && p.status !== "on") s.showToast("Couldn't turn on notifications");
          }}
          role="switch"
          aria-checked={p.status === "on"}
          aria-label="Offer notifications"
          className={`relative h-8 w-14 shrink-0 rounded-full transition ${p.status === "on" ? "bg-basil" : "bg-char-200"}`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${p.status === "on" ? "left-7" : "left-1"}`} />
        </button>
      )}
    </div>
  );
}

/** One-time ask inside the installed app (asks again after 2 weeks if they tap "Not now") */
export function OffersPrompt() {
  const p = usePushOffers();
  const s = useStore();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (p.status !== "off" || !isStandalone()) return;
    if (typeof Notification !== "undefined" && Notification.permission !== "default") return;
    const later = Number(ls.get("hb_offers_later") || 0);
    if (Date.now() < later) return;
    const t = setTimeout(() => setShow(true), 3500);
    return () => clearTimeout(t);
  }, [p.status]);
  if (!show || p.status === "on") return null;
  const notNow = () => {
    ls.set("hb_offers_later", String(Date.now() + 14 * 86400000));
    setShow(false);
  };
  return (
    <div role="dialog" aria-label="Turn on offer notifications" className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-md rounded-3xl bg-char p-4 text-white shadow-2xl lg:bottom-6">
      <div className="flex gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-mustard text-char">
          <Icon name="bell" className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <p className="font-extrabold">Never miss a deal 🍕</p>
          <p className="text-sm text-white/75">Get offers, new pizzas and stamp card news on this phone. No spam, turn it off any time.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={notNow} className="btn btn-sm border border-white/25 text-white">
          Not now
        </button>
        <button
          disabled={p.busy}
          onClick={async () => {
            const ok = await p.setOffers(true);
            setShow(false);
            s.showToast(ok ? "You're in! Offers will come to this phone" : "Notifications weren't allowed");
          }}
          className="btn-mustard btn-sm"
        >
          Turn on
        </button>
      </div>
    </div>
  );
}
