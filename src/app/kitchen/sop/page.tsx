import { SopBookClient } from "@/components/sop/SopBookClient";
import { requireStaff } from "@/lib/auth";
import { loadCatalog } from "@/lib/catalog";
import { loadSopBook } from "@/lib/sopData";

export const dynamic = "force-dynamic";
export const metadata = { title: "Recipe book" };

/** Kitchen recipe book (SOP): how to make every menu item, by kitchen section */
export default async function SopBookPage() {
  await requireStaff(["OWNER", "MANAGER", "CASHIER", "KITCHEN"]);
  const [catalog, book] = await Promise.all([loadCatalog(), loadSopBook()]);
  return <SopBookClient catalog={catalog} book={book} />;
}
