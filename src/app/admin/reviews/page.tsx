import Link from "next/link";
import { Card, PageHeader, Stat, Table } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { REVIEW_TAGS } from "@/lib/reviewTags";
import { fmtDateTime } from "@/lib/time";

export const metadata = { title: "Reviews" };

const stars = (n: number) => (
  <span className="whitespace-nowrap text-mustard">
    {"★".repeat(n)}
    <span className="text-char-100">{"★".repeat(5 - n)}</span>
  </span>
);

export default async function Reviews({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const since = new Date(Date.now() - 30 * 86400000);
  const filter = sp.stars && /^[1-5]$/.test(sp.stars) ? Number(sp.stars) : null;
  const [recent, list, completed] = await Promise.all([
    db.review.findMany({ where: { createdAt: { gte: since } }, select: { rating: true, tags: true } }),
    db.review.findMany({
      where: filter ? { rating: filter } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { order: { select: { id: true, number: true, type: true, courier: true, total: true } }, customer: { select: { name: true, phone: true } } },
    }),
    db.order.count({ where: { status: "COMPLETED", completedAt: { gte: since }, customerId: { not: null } } }),
  ]);
  const n = recent.length;
  const avg = n ? recent.reduce((s, r) => s + r.rating, 0) / n : 0;
  const dist = [5, 4, 3, 2, 1].map((k) => ({ k, c: recent.filter((r) => r.rating === k).length }));
  const tagCount = (t: string) => recent.filter((r) => r.tags.includes(t)).length;
  const topBad = [...REVIEW_TAGS.bad].map((t) => ({ t, c: tagCount(t) })).filter((x) => x.c > 0).sort((a, b) => b.c - a.c);
  const topGood = [...REVIEW_TAGS.good].map((t) => ({ t, c: tagCount(t) })).filter((x) => x.c > 0).sort((a, b) => b.c - a.c);

  return (
    <div>
      <PageHeader title="Reviews" sub="Customers rate their order when it's completed (on the tracking page, or the next time they open the app)." />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Average, last 30 days" value={n ? `${avg.toFixed(1)} ★` : "–"} sub={`${n} ${n === 1 ? "review" : "reviews"}`} tone={n && avg < 4 ? "bad" : n ? "good" : undefined} />
        <Stat label="Rated" value={completed ? `${Math.round((n / completed) * 100)}%` : "–"} sub={`of ${completed} completed member orders`} />
        <Stat label="Unhappy (1–3 ★)" value={dist.filter((d) => d.k <= 3).reduce((s, d) => s + d.c, 0)} sub="You get a notification for each one" />
      </div>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="Stars (30 days)">
          <ul className="space-y-1.5 text-sm">
            {dist.map((d) => (
              <li key={d.k} className="flex items-center gap-3">
                <Link href={`?stars=${d.k}`} className="w-16 font-bold">{d.k} ★</Link>
                <span className="h-3 flex-1 overflow-hidden rounded-full bg-char-50">
                  <span className="block h-full rounded-full bg-mustard" style={{ width: `${n ? (d.c / n) * 100 : 0}%` }} />
                </span>
                <span className="w-8 text-right">{d.c}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="What customers mention (30 days)">
          <p className="text-sm font-bold text-basil">Loved: {topGood.length ? topGood.map((x) => `${x.t} (${x.c})`).join(" · ") : "–"}</p>
          <p className="mt-2 text-sm font-bold text-tomato">Problems: {topBad.length ? topBad.map((x) => `${x.t} (${x.c})`).join(" · ") : "none 🎉"}</p>
        </Card>
      </div>
      <Card title={filter ? `${filter}-star reviews` : "All reviews"} actions={filter ? <Link href="/admin/reviews" className="btn-ghost btn-sm">Show all</Link> : null}>
        {list.length === 0 ? (
          <p className="p-4 text-sm text-char-400">No reviews yet. They appear here as customers rate their orders.</p>
        ) : (
          <Table head={["When", "Rating", "What they said", "Customer", "Order"]}>
            {list.map((r) => (
              <tr key={r.id} className={r.rating <= 2 ? "bg-tomato/5" : ""}>
                <td className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt)}</td>
                <td>{stars(r.rating)}</td>
                <td>
                  {r.tags.length > 0 && <p className="text-xs font-bold">{r.tags.join(" · ")}</p>}
                  {r.comment && <p className="text-sm">“{r.comment}”</p>}
                </td>
                <td className="text-sm">
                  {r.customer?.name ?? "Guest"}
                  {r.customer?.phone && <span className="block text-xs text-char-400">0{r.customer.phone.slice(2)}</span>}
                </td>
                <td className="text-sm">
                  <Link href={`/admin/orders/${r.order.id}`} className="font-bold underline">#{1000 + r.order.number}</Link>
                  <span className="block text-xs text-char-400">{r.order.type.replace("_", "-").toLowerCase()}{r.order.courier ? ` · ${r.order.courier === "PICKME" ? "PickMe" : "Uber"}` : ""}</span>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
