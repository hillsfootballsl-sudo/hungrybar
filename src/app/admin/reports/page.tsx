import Link from "next/link";
import { ReportsView } from "@/components/admin/reports/ReportsView";
import { getStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildReport, parseFilters } from "@/lib/reports";
import { addDays, colomboDateKey } from "@/lib/time";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Owner only. Check the live staff record, not just the login token, so a changed role takes effect at once.
  const s = await getStaff();
  const me = s ? await db.staff.findUnique({ where: { id: s.sid }, select: { role: true, active: true } }) : null;
  if (!me?.active || me.role !== "OWNER") {
    return (
      <div className="mx-auto mt-10 max-w-md text-center">
        <p className="text-5xl">🔒</p>
        <h1 className="mt-3 font-condensed text-3xl uppercase">Owner only</h1>
        <p className="mt-2 text-char-500">Reports show the business&apos;s accounts, so only the owner can open them. Please ask the owner if you need a number.</p>
        <Link href="/admin" className="btn-ghost mt-5 inline-flex">Back to the dashboard</Link>
      </div>
    );
  }
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const report = await buildReport(filters);
  const today = colomboDateKey();
  const months: string[] = [];
  for (let m = today.slice(0, 7), i = 0; i < 24; i++) {
    months.push(m);
    m = addDays(m + "-01", -1).slice(0, 7);
  }
  const tab = typeof sp.tab === "string" ? sp.tab : "overview";
  return <ReportsView report={report} months={months} today={today} initialTab={tab} />;
}
