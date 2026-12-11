import { ActionButton } from "@/components/admin/FormDialog";
import { Badge, Card, lkr, PageHeader, Stat, Table } from "@/components/admin/ui";
import { removeMeal } from "@/lib/actions/staffMeals";
import { type MealItem, mealsBetween } from "@/lib/staffMeals";
import { colomboDateKey, fmtDateTime, startOfColomboDay } from "@/lib/time";

export const metadata = { title: "Staff meals" };

const monthName = (m: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
function shiftMonth(m: string, by: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function StaffMeals({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const now = colomboDateKey().slice(0, 7);
  const m = sp.m && /^\d{4}-\d{2}$/.test(sp.m) && sp.m <= now ? sp.m : now;
  const { meals, totals, people } = await mealsBetween(startOfColomboDay(`${m}-01`), startOfColomboDay(`${shiftMonth(m, 1)}-01`));
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(now, -i));
  return (
    <div>
      <PageHeader
        title="Staff meals"
        sub={<>Food eaten by the team. Stock comes off exactly like a sale and the cost (at cost price) is an expense: <b>Staff food</b> in Reports. To record one on the POS, add the items to the ticket, then tap <b>🍽️ Staff meal</b> and pick who is eating.</>}
      />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Month">
        {months.map((x) => (
          <a key={x} href={`/admin/staff-meals${x === now ? "" : `?m=${x}`}`} className={`rounded-full px-3 py-1 text-sm font-bold ${x === m ? "bg-char text-cream" : "bg-white"}`}>
            {monthName(x)}
          </a>
        ))}
      </nav>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Staff meals" value={totals.meals} sub={monthName(m)} />
        <Stat label="Cost to us" value={lkr(totals.cost)} sub={`food ${lkr(totals.food)} · packaging ${lkr(totals.packaging)}`} />
        <Stat label="Menu value" value={lkr(totals.value)} sub="what customers would pay" />
        <Stat label="Average meal" value={lkr(totals.meals ? totals.cost / totals.meals : 0)} sub="cost per meal" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card title="By person">
          {people.length === 0 ? (
            <p className="text-sm text-char-400">No staff meals this month.</p>
          ) : (
            <Table head={["Who", "Meals", "Cost", "Menu value"]}>
              {people.map((p) => (
                <tr key={p.name}>
                  <td className="font-bold">{p.name}</td>
                  <td>{p.meals}</td>
                  <td className="font-bold">{lkr(p.cost)}</td>
                  <td className="text-char-500">{lkr(p.value)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title={`Meals in ${monthName(m)}`}>
          {meals.length === 0 ? (
            <p className="text-sm text-char-400">Nothing recorded yet.</p>
          ) : (
            <Table head={["When", "Who", "What", "Cost", "Menu value", "Recorded by", ""]}>
              {meals.map((x) => (
                <tr key={x.id} className={x.removedAt ? "opacity-50" : ""}>
                  <td className="whitespace-nowrap text-char-500">
                    {fmtDateTime(x.createdAt)}
                    <span className="block text-xs">#{x.number}</span>
                  </td>
                  <td className="font-bold">{x.staffName}</td>
                  <td>
                    {((x.items ?? []) as unknown as MealItem[]).map((i, n) => (
                      <span key={n} className="block">
                        {i.quantity}× {i.name}
                        {i.sizeName && <span className="text-char-400"> · {i.sizeName}</span>}
                      </span>
                    ))}
                    {x.note && <span className="block text-xs text-char-400">“{x.note}”</span>}
                  </td>
                  <td className={x.removedAt ? "line-through" : "font-bold"}>{lkr(x.cost)}</td>
                  <td className="text-char-500">{lkr(x.menuValue)}</td>
                  <td className="text-char-500">{x.byName ?? "—"}</td>
                  <td className="whitespace-nowrap">
                    {x.removedAt ? (
                      <Badge tone="bad">Removed by {x.removedBy}</Badge>
                    ) : (
                      <ActionButton action={removeMeal.bind(null, x.id)} confirm={`Remove staff meal #${x.number} for ${x.staffName}? The stock goes back and it leaves the totals.`}>
                        Remove
                      </ActionButton>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
