import { KitchenClient } from "@/components/staff/KitchenClient";
import { requireStaff } from "@/lib/auth";
import { loadCatalog } from "@/lib/catalog";
import { loadSopBook } from "@/lib/sopData";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kitchen" };

export default async function KitchenPage() {
  const staff = await requireStaff(["OWNER", "MANAGER", "CASHIER", "KITCHEN"]);
  const [catalog, book] = await Promise.all([loadCatalog(), loadSopBook()]);
  return <KitchenClient catalog={catalog} book={book} staffName={staff.name} />;
}
