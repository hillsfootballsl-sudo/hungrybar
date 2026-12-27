import Link from "next/link";
import { StartFresh } from "@/components/admin/StartFresh";
import { PageHeader } from "@/components/admin/ui";
import { getStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { freshCounts } from "@/lib/freshStart";

export const metadata = { title: "Start fresh" };
export const dynamic = "force-dynamic";

export default async function StartFreshPage() {
  // Owner only: it clears the shop's records
  const s = await getStaff();
  const me = s ? await db.staff.findUnique({ where: { id: s.sid }, select: { role: true, active: true } }) : null;
  if (!me?.active || me.role !== "OWNER") {
    return (
      <div className="mx-auto mt-10 max-w-md text-center">
        <p className="text-5xl">🔒</p>
        <h1 className="mt-3 font-condensed text-3xl uppercase">Owner only</h1>
        <p className="mt-2 text-char-500">Start fresh clears the shop&apos;s records, so only the owner can open it.</p>
        <Link href="/admin" className="btn-ghost mt-5 inline-flex">Back to the dashboard</Link>
      </div>
    );
  }
  const counts = await freshCounts();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Start fresh" sub="Clear sales, stock and other records to start again from zero. Your menu, recipes, stock items, staff and settings stay." />
      <StartFresh counts={counts} />
    </div>
  );
}
