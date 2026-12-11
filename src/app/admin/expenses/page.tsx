import Link from "next/link";
import { BillButton, DeleteExpense, ExpenseButton } from "@/components/admin/ExpenseForms";
import { Badge, Card, lkr, PageHeader, Stat } from "@/components/admin/ui";
import { getStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { catOf, dueDate, expensesMonth, isMonth, monthName, paidLabel, shiftMonth } from "@/lib/expenses";
import { colomboDateKey } from "@/lib/time";

export const metadata = { title: "Expenses" };

const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Colombo" });

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  // Owner only, like Reports: salaries and bills are the business's accounts
  const s = await getStaff();
  const me = s ? await db.staff.findUnique({ where: { id: s.sid }, select: { role: true, active: true } }) : null;
  if (!me?.active || me.role !== "OWNER") {
    return (
      <div className="mx-auto mt-10 max-w-md text-center">
        <p className="text-5xl">🔒</p>
        <h1 className="mt-3 font-condensed text-3xl uppercase">Owner only</h1>
        <p className="mt-2 text-char-500">Expenses hold salaries and the shop&apos;s bills, so only the owner can open them.</p>
        <Link href="/admin" className="btn-ghost mt-5 inline-flex">Back to the dashboard</Link>
      </div>
    );
  }
  const sp = await searchParams;
  const now = colomboDateKey().slice(0, 7);
  const m = isMonth(sp.m) && sp.m <= now ? sp.m : now;
  const d = await expensesMonth(m);
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(now, -i));
  const staff = d.staff;
  const top = [...d.byCat].sort((a, b) => b.amount - a.amount);
  const salaries = d.byCat.find((c) => c.key === "SALARY")?.amount ?? 0;
  const change = d.prevTotal > 0 ? Math.round(((d.total - d.prevTotal) / d.prevTotal) * 100) : null;
  const activeBills = d.bills.filter((b) => b.active);
  const oldBills = d.bills.filter((b) => !b.active);

  return (
    <div>
      <PageHeader
        title="Expenses"
        sub={
          <>
            Rent, electricity, water, salaries, marketing, the website… everything the shop spends that isn&apos;t stock. They come off the profit in{" "}
            <Link href={`/admin/reports?p=${m === now ? "mtd" : `m:${m}`}&tab=money`} className="font-bold underline">Reports → Money</Link>. Stock bought is in Purchases.
          </>
        }
        actions={<ExpenseButton staff={staff} label="+ Add expense" />}
      />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Month">
        {months.map((x) => (
          <a key={x} href={`/admin/expenses${x === now ? "" : `?m=${x}`}`} className={`rounded-full px-3 py-1 text-sm font-bold ${x === m ? "bg-char text-cream" : "bg-white"}`} aria-current={x === m ? "page" : undefined}>
            {monthName(x, true)}
          </a>
        ))}
      </nav>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={`Spent in ${monthName(m, true)}`} value={lkr(d.total)} sub={change == null ? `${d.list.length} payments` : `${change > 0 ? "+" : ""}${change}% vs ${monthName(shiftMonth(m, -1), true)} (${lkr(d.prevTotal)})`} tone={change != null && change > 10 ? "bad" : undefined} />
        <Stat label="Monthly bills" value={`${d.billsPaid} of ${activeBills.length} paid`} sub={d.billsDue ? `${d.billsDue} still to pay${d.dueAmount ? ` · about ${lkr(d.dueAmount)}` : ""}` : activeBills.length ? "All paid ✓" : "Add rent, bills and salaries below"} tone={d.billsDue ? "bad" : activeBills.length ? "good" : undefined} />
        <Stat label="Salaries" value={lkr(salaries)} sub={d.total ? `${Math.round((salaries / d.total) * 100)}% of spending` : "—"} />
        <Stat label="Biggest cost" value={top[0] ? `${top[0].icon} ${top[0].label}` : "—"} sub={top[0] ? lkr(top[0].amount) : "Nothing yet"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card title={`Monthly bills · ${monthName(m)}`} actions={<BillButton staff={staff} label="+ Monthly bill" />}>
          {activeBills.length === 0 ? (
            <div className="rounded-xl bg-char-50 p-4 text-sm">
              <p className="font-bold">Add the costs that come every month</p>
              <p className="mt-1 text-char-500">Rent, CEB electricity, water, each person&apos;s salary, the website and app subscriptions… Then each month this list shows what is paid and what is still to pay, and one tap records the payment.</p>
            </div>
          ) : (
            <ul className="divide-y divide-char-100">
              {activeBills.map((b) => {
                const paid = b.expenses[0];
                const due = dueDate(m, b.dueDay);
                const late = !paid && due < colomboDateKey();
                const c = catOf(b.category);
                return (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-char-50 text-xl" aria-hidden>{c.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{b.name}</span>
                      <span className="block text-xs text-char-400">
                        {c.label} · due {dayLabel(new Date(`${due}T12:00:00+05:30`))} · {b.amount ? `usually ${lkr(b.amount)}` : "amount changes"} · {paidLabel(b.paidFrom).toLowerCase()}
                      </span>
                    </span>
                    {paid ? (
                      <Badge tone="good">✓ Paid {lkr(paid.amount)} · {dayLabel(paid.date)}</Badge>
                    ) : (
                      <ExpenseButton staff={staff} bill={{ ...b, payeeId: b.payeeId }} month={m} dueDay={due} label={late ? "Pay now · late" : "Mark paid"} className={late ? "btn-sm btn bg-tomato text-white" : "btn-primary btn-sm"} />
                    )}
                    <BillButton staff={staff} bill={{ id: b.id, name: b.name, category: b.category, amount: b.amount, dueDay: b.dueDay, paidFrom: b.paidFrom, payeeId: b.payeeId, active: b.active }} label="Edit" className="rounded-md px-2 py-1 text-xs font-bold text-char-500 hover:bg-char-50" />
                  </li>
                );
              })}
            </ul>
          )}
          {oldBills.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-bold text-char-500">Stopped bills ({oldBills.length})</summary>
              <ul className="mt-2 space-y-1">
                {oldBills.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2">
                    <span>{catOf(b.category).icon} {b.name}</span>
                    <BillButton staff={staff} bill={{ id: b.id, name: b.name, category: b.category, amount: b.amount, dueDay: b.dueDay, paidFrom: b.paidFrom, payeeId: b.payeeId, active: b.active }} label="Edit" className="rounded-md px-2 py-1 text-xs font-bold text-char-500 hover:bg-char-50" />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>

        <Card title="Where the money went">
          {top.length === 0 ? (
            <p className="text-sm text-char-400">Nothing spent in {monthName(m)} yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {top.map((c) => (
                <li key={c.key}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-bold">{c.icon} {c.label}</span>
                    <span className="whitespace-nowrap font-bold">{lkr(c.amount)} <span className="font-normal text-char-400">{Math.round((c.amount / d.total) * 100)}%</span></span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-char-50">
                    <div className="h-2 rounded-full bg-tomato" style={{ width: `${Math.max(2, (c.amount / top[0].amount) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title={`Paid in ${monthName(m)}`} className="mt-4" actions={<ExpenseButton staff={staff} label="+ Add" className="btn-ghost btn-sm" />}>
        {d.list.length === 0 ? (
          <p className="text-sm text-char-400">No expenses recorded for {monthName(m)}.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-char-100 text-left text-xs uppercase tracking-wider text-char-400">
                  <th className="px-4 py-2">Date</th>
                  <th className="px-2 py-2">What</th>
                  <th className="px-2 py-2">Paid from</th>
                  <th className="px-2 py-2 text-right">Amount</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {d.list.map((e) => {
                  const c = catOf(e.category);
                  const bill = d.bills.find((b) => b.id === e.billId);
                  const what = [bill?.name ?? c.label, e.payeeName && !bill?.name.includes(e.payeeName) ? e.payeeName : null].filter(Boolean).join(" · ");
                  return (
                    <tr key={e.id} className="border-b border-char-50 align-top">
                      <td className="whitespace-nowrap px-4 py-2">{dayLabel(e.date)}</td>
                      <td className="px-2 py-2">
                        <span className="font-bold">{c.icon} {what}</span>
                        {e.note && <span className="block text-xs text-char-500">{e.note}</span>}
                        {e.byName && <span className="block text-[11px] text-char-400">added by {e.byName}</span>}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-char-500">{paidLabel(e.paidFrom)}</td>
                      <td className="whitespace-nowrap px-2 py-2 text-right font-bold">{lkr(e.amount)}</td>
                      <td className="px-4 py-2 text-right"><DeleteExpense id={e.id} what={`${what} (${lkr(e.amount)})`} /></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td className="px-4 py-2" colSpan={3}>Total</td>
                  <td className="px-2 py-2 text-right">{lkr(d.total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
