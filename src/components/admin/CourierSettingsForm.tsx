"use client";
// Admin → Delivery & tables → Uber / PickMe Flash: rates used to price website deliveries we book by hand.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSettings } from "@/lib/actions/admin";
import { courierPrice } from "@/lib/delivery";
import type { DeliverySettings, ShopSettings } from "@/lib/settings";

export function CourierSettingsForm({ initial, shop }: { initial: DeliverySettings; shop: ShopSettings }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pin, setPin] = useState({ lat: String(shop.lat ?? ""), lng: String(shop.lng ?? "") });
  const [saved, setSaved] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const up = (p: Partial<DeliverySettings>) => {
    setV((x) => ({ ...x, ...p }));
    setSaved(false);
    setMsg(null);
  };
  const setRate = (i: number, p: Partial<DeliverySettings["couriers"][number]>) => up({ couriers: v.couriers.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const save = () =>
    start(async () => {
      const lat = Number(pin.lat);
      const lng = Number(pin.lng);
      if (!(lat > 5 && lat < 10 && lng > 79 && lng < 82)) return setMsg({ ok: false, text: "The shop pin should be in Sri Lanka (lat about 6.85, lng about 79.86)" });
      const [a, b] = await Promise.all([saveSettings("delivery", v), lat !== shop.lat || lng !== shop.lng ? saveSettings("shop", { ...shop, lat, lng }) : Promise.resolve({ ok: true as const })]);
      if (a.ok && b.ok) {
        setSaved(true);
        setMsg({ ok: true, text: "Saved ✓" });
        router.refresh();
      } else setMsg({ ok: false, text: (!a.ok ? a.error : !b.ok ? b.error : null) ?? "Couldn't save" });
    });
  const here = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setPin({ lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) });
        setSaved(false);
      },
      () => setMsg({ ok: false, text: "Couldn't get this device's location" }),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  const num = (x: string) => (x === "" ? 0 : Number(x));

  return (
    <div className="space-y-4 text-sm">
      <label className="flex items-center gap-2 font-bold">
        <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.ownRiders} onChange={(e) => up({ ownRiders: e.target.checked })} />
        Our own riders also deliver website orders (fee per delivery area)
      </label>
      {!v.ownRiders && <p className="-mt-2 text-xs text-char-500">Off: website delivery goes only by Uber / PickMe Flash, and the customer pays their fare. Our riders can still take phone orders from the POS.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {v.couriers.map((c, i) => (
          <div key={c.id} className={`rounded-xl border p-3 ${c.enabled ? "border-char-100" : "border-dashed border-char-100 opacity-60"}`}>
            <label className="flex items-center gap-2 font-bold">
              <input type="checkbox" className="h-4 w-4 accent-tomato" checked={c.enabled} onChange={(e) => setRate(i, { enabled: e.target.checked })} />
              {c.id === "PICKME" ? "PickMe Flash" : "Uber"}
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <label>
                <span className="label">Base fare (Rs)</span>
                <input className="input" type="number" min={0} value={c.base} onChange={(e) => setRate(i, { base: num(e.target.value) })} />
              </label>
              <label>
                <span className="label">Covers km</span>
                <input className="input" type="number" min={0} step={0.5} value={c.baseKm} onChange={(e) => setRate(i, { baseKm: num(e.target.value) })} />
              </label>
              <label>
                <span className="label">Then per km</span>
                <input className="input" type="number" min={0} value={c.perKm} onChange={(e) => setRate(i, { perKm: num(e.target.value) })} />
              </label>
            </div>
            <label className="mt-2 block">
              <span className="label">Name customers see</span>
              <input className="input" value={c.name} maxLength={30} onChange={(e) => setRate(i, { name: e.target.value })} />
            </label>
            <p className="mt-2 text-xs text-char-500">
              Customers see: {[2, 4, 6, 8].map((km) => `${km} km ≈ Rs. ${courierPrice(c, km, v)}`).join(" · ")}
            </p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <label>
          <span className="label">Margin on the estimate (%)</span>
          <input className="input" type="number" min={0} max={100} value={v.buffer} onChange={(e) => up({ buffer: num(e.target.value) })} />
          <span className="mt-1 block text-xs text-char-400">0 = the customer pays exactly the partner&apos;s fare</span>
        </label>
        <label>
          <span className="label">Round up to (Rs)</span>
          <input className="input" type="number" min={1} value={v.roundTo} onChange={(e) => up({ roundTo: num(e.target.value) })} />
        </label>
        <label>
          <span className="label">Road km = straight km ×</span>
          <input className="input" type="number" min={1} max={3} step={0.05} value={v.roadFactor} onChange={(e) => up({ roadFactor: num(e.target.value) })} />
        </label>
        <label>
          <span className="label">Furthest (km)</span>
          <input className="input" type="number" min={1} value={v.maxKm} onChange={(e) => up({ maxKm: num(e.target.value) })} />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.addToBill} onChange={(e) => up({ addToBill: e.target.checked })} />
          Customer can add the delivery to their bill (we pay the rider)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.payRider} onChange={(e) => up({ payRider: e.target.checked })} />
          Customer can pay the rider in cash
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.cashOnDelivery} onChange={(e) => up({ cashOnDelivery: e.target.checked })} />
          Cash on delivery for the food is OK (the rider collects it)
        </label>
      </div>
      <div className="rounded-xl bg-char-50 p-3">
        <p className="font-bold">Shop map pin (prices are measured from here)</p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label>
            <span className="label">Latitude</span>
            <input className="input w-36" value={pin.lat} onChange={(e) => (setPin((x) => ({ ...x, lat: e.target.value })), setSaved(false))} inputMode="decimal" />
          </label>
          <label>
            <span className="label">Longitude</span>
            <input className="input w-36" value={pin.lng} onChange={(e) => (setPin((x) => ({ ...x, lng: e.target.value })), setSaved(false))} inputMode="decimal" />
          </label>
          <button type="button" className="btn-ghost btn-sm" onClick={here}>
            📍 Use this device&apos;s location
          </button>
          <a className="btn-ghost btn-sm" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${pin.lat},${pin.lng}`}>
            Check on map ↗
          </a>
        </div>
        <p className="mt-1 text-xs text-char-400">Tap “Use this device&apos;s location” while standing in the shop, or copy the numbers from Google Maps (long-press the shop).</p>
      </div>
      <p className="text-xs text-char-400">
        Prices: the customer&apos;s pinned location (or the delivery area&apos;s distance below) → road km → base fare + per km after the base km → plus the safety margin → rounded up. Check them against the PickMe and Uber apps now and then and adjust.
      </p>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending || saved} onClick={save}>
          {saved ? "Saved ✓" : pending ? "Saving…" : "Save delivery settings"}
        </button>
        {msg && <span className={`font-bold ${msg.ok ? "text-basil" : "text-tomato"}`}>{msg.text}</span>}
      </div>
    </div>
  );
}
