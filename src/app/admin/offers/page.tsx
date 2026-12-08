import { OfferComposer } from "@/components/admin/OfferComposer";
import { Badge, Card, PageHeader, Stat, Table } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { vapidKeys } from "@/lib/env";
import { fmtDateTime } from "@/lib/time";

export const metadata = { title: "Offers & notifications" };
export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const [all, members, orderOnly, campaigns, categories] = await Promise.all([
    db.pushSubscription.count({ where: { offers: true, OR: [{ customerId: null }, { customer: { marketingOk: true } }] } }),
    db.pushSubscription.count({ where: { offers: true, customerId: { not: null }, customer: { marketingOk: true } } }),
    db.pushSubscription.count({ where: { offers: false } }),
    db.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    db.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { name: true, slug: true } }),
  ]);
  const links = [
    { value: "/", label: "Home page" },
    { value: "/menu", label: "Full menu" },
    ...categories.map((c) => ({ value: `/menu?c=${c.slug}`, label: `Menu · ${c.name}` })),
    { value: "/rewards", label: "Rewards & stamp card" },
  ];
  return (
    <div>
      <PageHeader title="Offers & notifications" sub="Send an offer straight to the phones of customers who turned on notifications in the Hungry Bar app or website." />
      {!vapidKeys() && <p className="mb-4 rounded-xl bg-tomato-50 p-4 text-sm font-bold text-tomato-700">Notifications aren&apos;t set up on this site yet: the VAPID keys are missing (see README → Going live → step 4).</p>}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Phones with offers on" value={all.toLocaleString()} />
        <Stat label="…of signed-in members" value={members.toLocaleString()} />
        <Stat label="Order updates only" value={orderOnly.toLocaleString()} sub="won't get offers" />
      </div>
      <Card title="New notification" className="mb-4">
        <OfferComposer links={links} counts={{ ALL: all, MEMBERS: members }} />
      </Card>
      <Card title="Sent">
        <Table head={["When", "Notification", "Who", "Delivered", ""]}>
          {campaigns.map((c) => (
            <tr key={c.id}>
              <td className="whitespace-nowrap text-char-500">{fmtDateTime(c.createdAt)}</td>
              <td>
                <p className="font-bold">{c.title}</p>
                <p className="text-xs text-char-400">{c.body}</p>
              </td>
              <td>{c.audience === "MEMBERS" ? "Members" : "Everyone"}</td>
              <td className="whitespace-nowrap">
                {c.sent.toLocaleString()} / {c.total.toLocaleString()}
                {c.failed > 0 && <span className="text-xs text-char-400"> · {c.failed} gone</span>}
              </td>
              <td>{c.done ? <Badge tone="good">Sent</Badge> : <Badge tone="warn">Stopped</Badge>}</td>
            </tr>
          ))}
        </Table>
        {campaigns.length === 0 && <p className="p-4 text-sm text-char-400">Nothing sent yet.</p>}
      </Card>
    </div>
  );
}
