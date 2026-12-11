"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Modal } from "@/components/staff/ui";
import { createExpense, deleteBill, deleteExpense, upsertBill } from "@/lib/actions/expenses";
import { EXPENSE_CATS, PAID_FROM } from "@/lib/expenseCats";

type Person = { id: string; name: string; role: string };
export type BillView = { id: string; name: string; category: string; amount: number; dueDay: number; paidFrom: string; payeeId: string | null; active: boolean };

const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const clean = (v: string) => v.replace(/[^\d.]/g, "");

function useSave() {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const save = (fn: () => Promise<{ ok: boolean; error?: string; note?: string }>, done: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return setErr(r.error ?? "Couldn't save");
      setErr(null);
      done();
      if (r.note) alert(r.note);
      router.refresh();
    });
  return { pending, err, setErr, save };
}

function CatPicker({ value, onChange }: { value: string; onChange: (k: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
      {EXPENSE_CATS.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onChange(c.key)}
          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm font-bold ${value === c.key ? "border-char bg-char text-cream" : "border-char-100 bg-white hover:border-char-300"}`}
          aria-pressed={value === c.key}
          title={c.hint}
        >
          <span aria-hidden>{c.icon}</span>
          <span className="min-w-0 leading-tight">{c.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Add a one-off expense, or pay this month's monthly bill (`bill` given) */
export function ExpenseButton({ staff, bill, month, dueDay, label, className = "btn-primary" }: { staff: Person[]; bill?: BillView; month?: string; dueDay?: string; label: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState(bill?.category ?? "ELECTRICITY");
  const [amount, setAmount] = useState(bill?.amount ? String(bill.amount) : "");
  const [day, setDay] = useState(dueDay && dueDay < today() ? dueDay : today());
  const [paidFrom, setPaidFrom] = useState(bill?.paidFrom ?? "BANK");
  const [payeeId, setPayeeId] = useState(bill?.payeeId ?? "");
  const [note, setNote] = useState("");
  const [repeat, setRepeat] = useState(false);
  const [repeatName, setRepeatName] = useState("");
  const { pending, err, setErr, save } = useSave();
  const hint = EXPENSE_CATS.find((c) => c.key === cat)?.hint;
  // a fresh form every time it opens (the button stays on the page between entries)
  const start = () => {
    setCat(bill?.category ?? "ELECTRICITY");
    setAmount(bill?.amount ? String(bill.amount) : "");
    setDay(dueDay && dueDay < today() ? dueDay : today());
    setPaidFrom(bill?.paidFrom ?? "BANK");
    setPayeeId(bill?.payeeId ?? "");
    setNote("");
    setRepeat(false);
    setRepeatName("");
    setErr(null);
    setOpen(true);
  };
  return (
    <>
      <button type="button" className={className} onClick={start}>{label}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={bill ? `Pay ${bill.name}` : "Add an expense"}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save(
              () => createExpense({ category: cat, amount: Number(amount), day, paidFrom, payeeId: cat === "SALARY" ? payeeId || null : null, note: note || null, billId: bill?.id ?? null, month: bill ? month : null, repeat: !bill && repeat, repeatName: repeatName || null }),
              () => setOpen(false),
            );
          }}
        >
          {!bill && (
            <div>
              <span className="label">What for?</span>
              <CatPicker value={cat} onChange={setCat} />
              {hint && <p className="mt-1 text-xs text-char-400">{hint}</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">Amount (Rs)</span>
              <input className="input text-lg" inputMode="decimal" autoFocus={!!bill} required value={amount} onChange={(e) => setAmount(clean(e.target.value))} placeholder="0" />
            </label>
            <label>
              <span className="label">Date</span>
              <input className="input" type="date" required value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
            <label>
              <span className="label">Paid from</span>
              <select className="input" value={paidFrom} onChange={(e) => setPaidFrom(e.target.value)}>
                {PAID_FROM.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </label>
            {cat === "SALARY" ? (
              <label>
                <span className="label">Paid to</span>
                <select className="input" value={payeeId} onChange={(e) => setPayeeId(e.target.value)}>
                  <option value="">— several / other —</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            ) : (
              <span />
            )}
          </div>
          {paidFrom === "DRAWER" && <p className="rounded-lg bg-mustard/25 px-3 py-2 text-xs font-bold">It is also taken out of the open shift&apos;s cash, so the till count stays right.</p>}
          <label className="block">
            <span className="label">Note (optional)</span>
            <input className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={cat === "MARKETING" ? "Instagram ads, Dec week 2" : cat === "ELECTRICITY" ? "Account no. / units" : "Bill no., what it was"} />
          </label>
          {!bill && (
            <div className="rounded-xl bg-char-50 p-3">
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" className="h-4 w-4 accent-tomato" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Comes every month (rent, bills, salary)
              </label>
              {repeat && <input className="input mt-2" value={repeatName} maxLength={60} onChange={(e) => setRepeatName(e.target.value)} placeholder="Name on the monthly list, e.g. CEB electricity" />}
            </div>
          )}
          {err && <p className="rounded-lg bg-tomato-50 p-2 text-sm font-bold text-tomato-700">{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={pending || !(Number(amount) > 0)}>{pending ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/** Add or change a monthly bill (rent, electricity, a salary…) */
export function BillButton({ staff, bill, label, className = "btn-ghost btn-sm" }: { staff: Person[]; bill?: BillView; label: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Omit<BillView, "id">>(bill ?? { name: "", category: "RENT", amount: 0, dueDay: 1, paidFrom: "BANK", payeeId: null, active: true });
  const [amount, setAmount] = useState(bill?.amount ? String(bill.amount) : "");
  const { pending, err, setErr, save } = useSave();
  const up = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const start = () => {
    setV(bill ?? { name: "", category: "RENT", amount: 0, dueDay: 1, paidFrom: "BANK", payeeId: null, active: true });
    setAmount(bill?.amount ? String(bill.amount) : "");
    setErr(null);
    setOpen(true);
  };
  return (
    <>
      <button type="button" className={className} onClick={start}>{label}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={bill ? `Edit ${bill.name}` : "Add a monthly bill"}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save(() => upsertBill({ ...v, id: bill?.id, amount: Number(amount || 0), payeeId: v.category === "SALARY" ? v.payeeId : null }), () => setOpen(false));
          }}
        >
          <div>
            <span className="label">What for?</span>
            <CatPicker value={v.category} onChange={(category) => up({ category })} />
          </div>
          <label className="block">
            <span className="label">Name</span>
            <input className="input" required maxLength={60} value={v.name} onChange={(e) => up({ name: e.target.value })} placeholder={v.category === "SALARY" ? "Salary · Kasun" : v.category === "RENT" ? "Shop rent" : "CEB electricity"} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">Usual amount (Rs)</span>
              <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(clean(e.target.value))} placeholder="0 = changes each month" />
            </label>
            <label>
              <span className="label">Due on day</span>
              <input className="input" type="number" min={1} max={31} value={v.dueDay} onChange={(e) => up({ dueDay: Number(e.target.value) })} />
            </label>
            <label>
              <span className="label">Usually paid from</span>
              <select className="input" value={v.paidFrom} onChange={(e) => up({ paidFrom: e.target.value })}>
                {PAID_FROM.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </label>
            {v.category === "SALARY" ? (
              <label>
                <span className="label">Paid to</span>
                <select className="input" value={v.payeeId ?? ""} onChange={(e) => up({ payeeId: e.target.value || null })}>
                  <option value="">— several / other —</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            ) : (
              <span />
            )}
          </div>
          {bill && (
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.active} onChange={(e) => up({ active: e.target.checked })} /> Still paying this every month
            </label>
          )}
          {err && <p className="rounded-lg bg-tomato-50 p-2 text-sm font-bold text-tomato-700">{err}</p>}
          <div className="flex items-center justify-between gap-2">
            {bill ? (
              <button
                type="button"
                className="text-sm font-bold text-tomato underline"
                onClick={() => window.confirm(`Delete “${bill.name}” from the monthly bills? Payments already made stay in the accounts.`) && save(() => deleteBill(bill.id), () => setOpen(false))}
              >
                Delete bill
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function DeleteExpense({ id, what }: { id: string; what: string }) {
  const { pending, save } = useSave();
  return (
    <button
      type="button"
      disabled={pending}
      className="rounded-md px-2 py-1 text-xs font-bold text-tomato hover:bg-tomato-50"
      onClick={() => window.confirm(`Delete ${what}? Use this only for a mistake.`) && save(() => deleteExpense(id), () => {})}
      aria-label={`Delete ${what}`}
    >
      {pending ? "…" : "Delete"}
    </button>
  );
}
