// Uber / PickMe Flash delivery estimates. The restaurant books the ride by hand in the Uber/PickMe app;
// this only works out a fair price to show (and, if the customer chooses, to add to the bill).
import type { CourierRate, DeliverySettings } from "./settings";

export type CourierId = CourierRate["id"];
export type CourierPay = "RIDER" | "BILL";

export interface DeliveryOption {
  id: "OWN" | CourierId;
  name: string;
  fee: number;
  km: number | null;
  eta: number | null; // minutes, our own riders only
}

/** Straight-line distance in km between two map points */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Road km from the shop: from the customer's pin when they shared it, else the delivery area's distance */
export function roadKm(shop: { lat: number; lng: number }, pin: { lat?: number | null; lng?: number | null }, zoneKm: number | null | undefined, cfg: DeliverySettings) {
  if (pin.lat != null && pin.lng != null && shop.lat && shop.lng) return Math.round(haversineKm(shop, { lat: pin.lat, lng: pin.lng }) * cfg.roadFactor * 10) / 10;
  return zoneKm != null && zoneKm > 0 ? zoneKm : null;
}

/** Base fare for the first `baseKm`, then per km; plus the safety buffer; rounded up */
export function courierPrice(rate: CourierRate, km: number, cfg: Pick<DeliverySettings, "buffer" | "roundTo">) {
  const raw = rate.base + Math.max(0, km - rate.baseKm) * rate.perKm;
  const step = Math.max(1, cfg.roundTo);
  return Math.ceil((raw * (1 + cfg.buffer / 100)) / step) * step;
}

export function deliveryOptions(cfg: DeliverySettings, zone: { fee: number; etaMinutes: number } | null, km: number | null): DeliveryOption[] {
  const out: DeliveryOption[] = [];
  if (cfg.ownRiders && zone) out.push({ id: "OWN", name: "Hungry Bar rider", fee: zone.fee, km, eta: zone.etaMinutes });
  for (const c of cfg.couriers) {
    if (!c.enabled || km == null || km > cfg.maxKm) continue;
    out.push({ id: c.id, name: c.name, fee: courierPrice(c, km, cfg), km, eta: null });
  }
  return out;
}

export const courierName = (id: string | null | undefined) => (id === "PICKME" ? "PickMe Flash" : id === "UBER" ? "Uber" : null);
