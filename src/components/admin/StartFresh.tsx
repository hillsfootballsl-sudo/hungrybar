"use client";
// Start fresh: tick what to clear, download the backup, type the words, press the button.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { startFresh } from "@/lib/actions/fresh";
import { CONFIRM_WORDS, FRESH_GROUPS, type FreshGroup } from "@/lib/freshGroups";

export function StartFresh({ counts }: { counts: Record<FreshGroup, { n: number; detail: string }> }) {
  const router = useRouter();
  const [on, setOn] = useState<Set<FreshGroup>>(() => new Set(FRESH_GROUPS.filter((g) => g.on).map((g) => g.id)));
  const [backedUp, setBackedUp] = useState(false);
  const [words, setWords] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const flip = (id: FreshGroup, v: boolean) =>
    setOn((s) => {
      const n = new Set(s);
      if (v) n.add(id);
      else n.delete(id);
      return n;
    });
  // deleting customer accounts takes their points and stamps with them
  const picked = new Set(on);
  if (picked.has("CUSTOMERS")) picked.add("REWARDS");
  const ready = picked.size > 0 && words.trim().toUpperCase() === CONFIRM_WORDS;
  const go = () =>
    start(async () => {
      const r = await startFresh({ groups: [...picked], confirm: words });
      setMsg(r.ok ? { ok: true, text: "Done. Everything you ticked is cleared." } : { ok: false, text: r.error });
      if (r.ok) {
        setWords("");
        router.refresh();
      }
    });

  return (
    <div className="space-y-4">
      <section className="card p-4">
        <h2 className="font-bold">1. Tick what to clear</h2>
        <div className="mt-3 space-y-2">
          {FRESH_GROUPS.map((g) => {
            const checked = picked.has(g.id);
            const forced = g.id === "REWARDS" && on.has("CUSTOMERS");
            const c = counts[g.id];
            return (
              <label key={g.id} className={`flex gap-3 rounded-xl p-3 ring-1 ${checked ? "bg-tomato/5 ring-tomato/40" : "ring-char-100"}`}>
                <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-tomato" checked={checked} disabled={forced} onChange={(e) => flip(g.id, e.target.checked)} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <b>{g.label}</b>
                    <span className="text-sm text-char-500">{c.n === 0 ? "nothing to clear" : c.detail}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-char-600">{g.clears}</span>
                  {g.keeps && <span className="mt-0.5 block text-sm text-basil">Stays: {g.keeps}</span>}
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-char-500">
          Never cleared: the menu and prices, recipes and kitchen recipe sheets, stock items and suppliers, staff and PINs, settings, delivery zones, tables, promo codes, banners and the monthly bill list.
        </p>
      </section>

      <section className="card p-4">
        <h2 className="font-bold">2. Download a backup</h2>
        <p className="mt-1 text-sm text-char-600">One file with everything this page can clear: orders, stock, shifts, staff meals, expenses and customers. Keep it safe. Nothing can be brought back without it.</p>
        <a href="/admin/start-fresh/backup" download onClick={() => setBackedUp(true)} className="btn-ghost mt-3 inline-flex">
          ⬇ Download backup
        </a>
        {backedUp && <span className="ml-3 text-sm font-bold text-basil">Downloading ✓</span>}
      </section>

      <section className="card p-4 ring-2 ring-tomato/50">
        <h2 className="font-bold">3. Clear</h2>
        <p className="mt-1 text-sm text-char-600">
          This can&apos;t be undone. Type <b>{CONFIRM_WORDS}</b> and press the button.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input className="input max-w-xs uppercase" value={words} onChange={(e) => setWords(e.target.value)} placeholder={CONFIRM_WORDS} autoComplete="off" aria-label={`Type ${CONFIRM_WORDS}`} />
          <button onClick={go} disabled={!ready || pending} className="btn-primary disabled:opacity-50">
            {pending ? "Clearing…" : `Clear ${picked.size} ${picked.size === 1 ? "thing" : "things"} now`}
          </button>
        </div>
        {!backedUp && <p className="mt-2 text-sm text-char-500">Tip: download the backup first (step 2).</p>}
        {msg && <p className={`mt-3 rounded-xl p-3 text-sm font-bold ${msg.ok ? "bg-basil/10 text-basil" : "bg-tomato/10 text-tomato"}`}>{msg.text}</p>}
      </section>
    </div>
  );
}
