import { SopAdmin } from "@/components/admin/SopAdmin";
import { PageHeader } from "@/components/admin/ui";
import { MANAGERS, requireStaff } from "@/lib/auth";
import { loadCatalog } from "@/lib/catalog";
import { loadSopBook } from "@/lib/sopData";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kitchen recipes" };

export default async function SopAdminPage() {
  await requireStaff(MANAGERS);
  const [catalog, book] = await Promise.all([loadCatalog(), loadSopBook()]);
  return (
    <div>
      <PageHeader
        title="Kitchen recipes (SOP)"
        sub={
          <>
            The step-by-step sheet for every menu item, on the kitchen tablets (<a className="font-bold underline" href="/kitchen/sop" target="_blank" rel="noreferrer">Recipe book</a>) and when staff tap an item on an order. Grams come straight from your recipes, so the
            sheet always matches what stock is charged for. Set your oven and sizes here, and change any item&apos;s wording or steps.
          </>
        }
      />
      <SopAdmin catalog={catalog} book={book} />
    </div>
  );
}
