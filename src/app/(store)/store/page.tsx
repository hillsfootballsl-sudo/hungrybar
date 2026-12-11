import { db } from "@/lib/db";
import { courierPrice } from "@/lib/delivery";
import { getAllSettings } from "@/lib/settings";
import { fmtTime12 } from "@/lib/time";

export const metadata = { title: "Store info & delivery areas" };

export default async function StoreInfo() {
  const [s, zones] = await Promise.all([getAllSettings(), db.deliveryZone.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } })]);
  const partner = (km: number | null) => {
    const on = s.delivery.couriers.filter((c) => c.enabled);
    if (km == null || km <= 0 || km > s.delivery.maxKm || !on.length) return "Uber / PickMe fare";
    return `≈ Rs. ${Math.min(...on.map((c) => courierPrice(c, km, s.delivery))).toLocaleString("en-LK")}`;
  };
  return (
    <div className="mx-auto max-w-4xl px-5 pb-24 pt-8">
      <h1 className="text-3xl h-head md:text-4xl">Hungry Bar, Dehiwala</h1>
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg h-head">Find us</h2>
          <p className="mt-2">{s.shop.address}</p>
          <p className="mt-1 select-all font-bold">{s.shop.phone}</p>
          <a href={s.shop.mapUrl} target="_blank" rel="noreferrer" className="btn-dark btn-sm mt-4">Open in Google Maps</a>
        </section>
        <section className="card p-6">
          <h2 className="text-lg h-head">Opening hours</h2>
          <p className="mt-2 text-3xl font-extrabold text-tomato">{fmtTime12(s.hours.open)} – {fmtTime12(s.hours.close)}</p>
          <p className="text-char-500">{s.hours.note}</p>
          <p className="mt-3 text-sm text-char-500">Ordering online outside these hours? Schedule it for later.</p>
        </section>
      </div>
      <section className="card mt-5 p-6">
        <h2 className="text-lg h-head">Delivery areas</h2>
        {!s.delivery.ownRiders && <p className="mt-1 text-sm text-char-500">We deliver with <b>Uber</b> and <b>PickMe Flash</b>. You pay exactly the fare their app charges: we add nothing on top. Prices below are estimates from the area&apos;s distance.</p>}
        <ul className="mt-3 divide-y divide-char-100">
          {zones.map((z) => (
            <li key={z.id} className="flex items-center justify-between py-3">
              <span className="font-bold">{z.name} <span className="text-sm font-normal text-char-400">· ~{z.etaMinutes} min</span></span>
              {s.delivery.ownRiders ? (
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${z.fee ? "bg-char-50" : "bg-basil text-white"}`}>{z.fee ? `Rs. ${z.fee}` : "FREE"}</span>
              ) : (
                <span className="whitespace-nowrap rounded-full bg-char-50 px-3 py-1 text-xs font-bold">{partner(z.km)}</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
