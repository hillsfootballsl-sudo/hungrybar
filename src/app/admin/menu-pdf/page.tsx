import { MenuSheet } from "@/components/admin/MenuSheet";
import { PageHeader } from "@/components/admin/ui";
import { loadCatalog } from "@/lib/catalog";
import { buildMenuDoc, priceListOf } from "@/lib/menuSheet";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "Menu PDF" };
export const dynamic = "force-dynamic";

export default async function MenuPdfPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const { for: slug } = await searchParams;
  const [catalog, shop, hours, orders] = await Promise.all([loadCatalog(), getSetting("shop"), getSetting("hours"), getSetting("orders")]);
  const list = priceListOf(slug);
  const markup = list === "WEB" ? 0 : (orders.platformMarkup?.[list] ?? 0);
  const doc = buildMenuDoc(catalog, { list, markup, roundTo: orders.platformRoundTo ?? 10 });
  const dated = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Colombo" });
  return (
    <div>
      <div className="print:hidden">
        <PageHeader title="Menu PDF" sub="The whole menu with pictures, prices and every choice, to send to Uber Eats or PickMe (or print). It always uses the menu as it is now." />
      </div>
      <MenuSheet catalog={catalog} doc={doc} shop={shop} hours={hours.note || `${hours.open}–${hours.close}`} dated={dated} />
    </div>
  );
}
