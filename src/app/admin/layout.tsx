import { AdminNav } from "@/components/admin/AdminNav";
import { MANAGERS, requireStaff } from "@/lib/auth";
import { staffMetadata, staffViewport } from "@/lib/staffMeta";

export const dynamic = "force-dynamic";
export const metadata = { ...staffMetadata, title: { default: "Admin", template: "%s · Hungry Bar Admin" } };
export const viewport = staffViewport;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStaff(MANAGERS);
  return (
    <div className="staff flex min-h-screen">
      <AdminNav name={s.name} role={s.role} />
      <main className="min-w-0 flex-1 px-4 pb-16 pt-20 lg:px-8 print:!p-0">{children}</main>
    </div>
  );
}
