import { redirect } from "next/navigation";
import { StaffHome } from "@/components/staff/StaffHome";
import { getStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { kitchenRouting } from "@/lib/kitchen";
import { kitchenSections } from "@/lib/kot";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff app" };

/** Home of the Hungry Bar Staff app: the screens this person can open, this device's start screen, install help */
export default async function StaffHomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const s = await getStaff();
  const me = s ? await db.staff.findUnique({ where: { id: s.sid }, select: { name: true, role: true, active: true } }) : null;
  if (!me?.active) {
    const q = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
    redirect(`/staff/login?next=${encodeURIComponent(`/staff${q ? `?${q}` : ""}`)}`);
  }
  const { k } = await kitchenRouting();
  return <StaffHome me={{ name: me.name, role: me.role }} sections={kitchenSections(k).map(({ id, name }) => ({ id, name }))} />;
}
