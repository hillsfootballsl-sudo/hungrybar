import { ReceiptDesigner } from "@/components/admin/ReceiptDesigner";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { getAllSettings, loadKotRouting } from "@/lib/settings";

export const metadata = { title: "Receipt designer" };

export default async function ReceiptPage() {
  const [s, routing, cats] = await Promise.all([
    getAllSettings(),
    loadKotRouting(),
    db.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, products: { where: { active: true }, orderBy: { sortOrder: "asc" }, take: 1, select: { id: true, name: true, kind: true } } },
    }),
  ]);
  const categories = cats.map((c) => ({ id: c.id, name: c.name, deals: c.products[0]?.kind === "COMBO", sample: c.products[0] ?? null }));
  return (
    <div>
      <PageHeader title="Receipt designer" sub="What you see here is what the 80mm Bluetooth printer prints. Connect the printer on this device to test." />
      <ReceiptDesigner initial={s.receipt} shop={s.shop} pointName={s.rewards.pointName} kitchen={s.kitchen} routing={routing} categories={categories} />
    </div>
  );
}
