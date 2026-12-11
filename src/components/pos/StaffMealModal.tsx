"use client";
import { useState } from "react";
import { Modal } from "@/components/staff/ui";
import { isFreeLine, money } from "@/lib/pricing";
import type { PricedLine } from "@/lib/types";

type Priced = PricedLine;
const ROLE: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager", CASHIER: "Cashier", KITCHEN: "Kitchen", RIDER: "Rider" };

/** Who is eating the ticket's items. Nothing is charged; stock comes off and the cost is kept as staff food. */
export function StaffMealModal({ team, me, priced, onClose, onSave }: { team: { id: string; name: string; role: string }[]; me: string; priced: Priced[]; onClose: () => void; onSave: (eaterId: string, note: string) => Promise<boolean> }) {
  const [who, setWho] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const value = priced.reduce((s, p) => s + p.lineTotal, 0);
  const rewards = priced.some((p) => isFreeLine(p.line) || p.line.rewardId || p.line.voucherId);
  const save = async () => {
    if (!who || busy) return;
    setBusy(true);
    const okd = await onSave(who, note.trim());
    if (!okd) setBusy(false);
  };
  return (
    <Modal open onClose={onClose} title="🍽️ Staff meal">
      <p className="text-sm text-char-500">Food for the team. Nothing is charged: the stock comes off and the cost is kept as <b>staff food</b> in Reports.</p>
      <p className="mt-4 text-xs font-bold uppercase tracking-widest text-char-400">Who is eating?</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {team.map((t) => (
          <button
            key={t.id}
            onClick={() => setWho(t.id)}
            aria-pressed={who === t.id}
            className={`rounded-xl border-2 px-3 py-2 text-left transition ${who === t.id ? "border-tomato bg-tomato-50" : "border-char-100 hover:border-char-300"}`}
          >
            <span className="block truncate font-bold">{t.name}{t.id === me ? " (me)" : ""}</span>
            <span className="text-xs uppercase tracking-wide text-char-400">{ROLE[t.role] ?? t.role}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-xl bg-cream-100 p-3 text-sm">
        {priced.map((p) => (
          <div key={p.line.key} className="flex justify-between gap-3">
            <span className="min-w-0">
              {p.line.quantity}× {p.name}
              {p.sizeName && <span className="text-char-400"> · {p.sizeName}</span>}
            </span>
            <span className="shrink-0 text-char-400 line-through">{money(p.lineTotal)}</span>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t border-char-100 pt-2 font-bold">
          <span>Menu value (not charged)</span>
          <span>{money(value)}</span>
        </div>
      </div>
      {rewards && <p className="mt-3 rounded-lg bg-tomato-50 p-2 text-sm font-bold text-tomato">Take the free reward items off the ticket first: they can&apos;t go on a staff meal.</p>}
      <input className="input mt-3 w-full" placeholder="Note (optional), e.g. dinner break" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={onClose} className="btn-ghost h-12">Cancel</button>
        <button onClick={save} disabled={!who || busy || rewards} className="btn-primary h-12">
          {busy ? "Saving…" : who ? `Record for ${team.find((t) => t.id === who)?.name.split(" ")[0]}` : "Pick who is eating"}
        </button>
      </div>
    </Modal>
  );
}
