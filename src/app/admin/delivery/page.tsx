import { CourierSettingsForm } from "@/components/admin/CourierSettingsForm";
import { ActionButton, FormDialog } from "@/components/admin/FormDialog";
import { PrintButton } from "@/components/admin/PrintButton";
import { QrImage } from "@/components/admin/QrImage";
import { Card, lkr, PageHeader, Table } from "@/components/admin/ui";
import { rotateTableToken, saveTable, saveZone } from "@/lib/actions/admin";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "Delivery & tables" };

export default async function Delivery() {
  const [zones, tables, delivery, shop, courierStats] = await Promise.all([
    db.deliveryZone.findMany({ orderBy: { sortOrder: "asc" } }),
    db.diningTable.findMany({ orderBy: { label: "asc" } }),
    getSetting("delivery"),
    getSetting("shop"),
    db.order.aggregate({ where: { courier: { not: null }, courierPay: "BILL", courierCost: { not: null }, status: { not: "CANCELLED" }, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } }, _sum: { courierFee: true, courierCost: true }, _count: true }),
  ]);
  const site = siteUrl();
  const zoneFields = [
    { name: "name", label: "Area", type: "text" as const },
    { name: "fee", label: "Our rider's fee (Rs)", type: "number" as const, half: true, hint: delivery.ownRiders ? "0 = free" : "Only for our own riders (off for the website)" },
    { name: "etaMinutes", label: "Typical time (min)", type: "number" as const, half: true },
    { name: "km", label: "Road distance from the shop (km)", type: "number" as const, half: true, step: "0.1", hint: "Prices Uber/PickMe when the customer doesn't pin their location" },
    { name: "sortOrder", label: "Order", type: "number" as const, half: true },
    { name: "active", label: "Delivering here", type: "checkbox" as const, half: true },
  ];
  const tableFields = [
    { name: "label", label: "Table label", type: "text" as const, half: true },
    { name: "seats", label: "Seats", type: "number" as const, half: true },
    { name: "active", label: "Active", type: "checkbox" as const },
  ];
  return (
    <div>
      <PageHeader title="Delivery & tables" />
      <Card title="Uber / PickMe Flash delivery (we book the rider)" className="mb-4">
        {courierStats._count > 0 && (
          <p className="mb-3 rounded-xl bg-cream-100 p-3 text-sm">
            Last 30 days, {courierStats._count} deliveries on the bill: we estimated <b>{lkr(courierStats._sum.courierFee ?? 0)}</b>, the real fares were <b>{lkr(courierStats._sum.courierCost ?? 0)}</b>.{" "}
            {(() => {
              const est = courierStats._sum.courierFee ?? 0;
              const real = courierStats._sum.courierCost ?? 0;
              const off = est ? Math.round(((real - est) / est) * 100) : 0;
              return Math.abs(off) < 5 ? "The estimates are close ✓" : `The estimates are ${Math.abs(off)}% too ${off > 0 ? "low: raise" : "high: lower"} the base fare or per-km price below so customers see a closer price.`;
            })()}
            {" "}Unpaid bills are changed to the real fare when staff type it, so customers pay exactly the partner&apos;s price.
          </p>
        )}
        <CourierSettingsForm initial={delivery} shop={shop} />
      </Card>
      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <Card title="Delivery areas" actions={<FormDialog trigger="+ Area" triggerClass="btn-ghost btn-sm" title="New delivery area" action={saveZone} initial={{ fee: 0, etaMinutes: 40, sortOrder: 50, active: true }} fields={zoneFields} />}>
          <Table head={["Area", "Fee", "ETA", "Km", ""]}>
            {zones.map((z) => (
              <tr key={z.id} className={z.active ? "" : "opacity-40"}>
                <td className="font-bold">{z.name}</td>
                <td>{z.fee ? lkr(z.fee) : "FREE"}</td>
                <td>{z.etaMinutes} min</td>
                <td>{z.km ?? <span className="text-tomato" title="Set the distance so Uber/PickMe can be priced without a pin">–</span>}</td>
                <td><FormDialog trigger="Edit" triggerClass="btn-ghost btn-sm" title={`Edit ${z.name}`} action={saveZone} initial={z} fields={zoneFields} /></td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Table QR codes" actions={<div className="flex gap-2"><PrintButton label="🖨️ Print QR cards" /><FormDialog trigger="+ Table" triggerClass="btn-ghost btn-sm" title="New table" action={saveTable} initial={{ seats: 4, active: true }} fields={tableFields} /></div>}>
          <p className="mb-3 text-sm text-char-500">Customers scan → menu opens in dine-in mode for that table → order goes straight to the POS & kitchen. If a QR is misused, rotate it to invalidate the old one.</p>
          <div className="print-area grid grid-cols-2 gap-3 md:grid-cols-3">
            {tables.map((t) => (
              <div key={t.id} className={`rounded-xl border-2 border-char bg-white p-3 text-center ${t.active ? "" : "opacity-40"}`} style={{ breakInside: "avoid" }}>
                <p className="font-display text-xs uppercase tracking-widest">Hungry Bar</p>
                <p className="font-display text-3xl">Table {t.label}</p>
                <QrImage text={`${site}/t/${t.token}`} label={`QR for table ${t.label}`} />
                <p className="text-xs font-bold">Scan to order · pay at counter or by card</p>
                <div className="mt-2 flex justify-center gap-1 print:hidden">
                  <FormDialog trigger="Edit" triggerClass="btn-ghost btn-sm" title={`Table ${t.label}`} action={saveTable} initial={t} fields={tableFields} />
                  <ActionButton action={rotateTableToken.bind(null, t.id)} confirm="Make a new QR? The old printed one will stop working.">↻ New QR</ActionButton>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
