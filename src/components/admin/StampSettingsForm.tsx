"use client";
// Admin → Customers & rewards → Stamp card rules and the free item for each level.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSettings } from "@/lib/actions/admin";
import { type Econ, worstCase } from "@/lib/loyaltyCalc";
import type { StampSettings } from "@/lib/settings";

export interface ProductChoice {
  id: string;
  name: string;
  variants: { id: string; name: string }[];
}

const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString("en-US")}`;

export function StampSettingsForm({ initial, products, econ }: { initial: StampSettings; products: ProductChoice[]; econ: Econ }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const up = (p: Partial<StampSettings>) => {
    setV((x) => ({ ...x, ...p }));
    setSaved(false);
    setMsg(null);
  };
  const setLevel = (i: number, p: Partial<StampSettings["levels"][number]>) => up({ levels: v.levels.map((l, j) => (j === i ? { ...l, ...p } : l)) });
  const pickProduct = (i: number, productId: string) => {
    const p = products.find((x) => x.id === productId);
    const old = products.find((x) => x.id === v.levels[i].productId);
    const autoLabel = !v.levels[i].label || v.levels[i].label === `Free ${old?.name ?? ""}`;
    setLevel(i, { productId, variantId: p?.variants[0]?.id ?? null, ...(autoLabel && p ? { label: `Free ${p.name}` } : {}) });
  };
  const [bill, setBill] = useState(Math.max(initial.minSpend, 1500));
  const wc = worstCase(v, econ, bill);
  const save = () =>
    start(async () => {
      const r = await saveSettings("stamps", v);
      if (r.ok) {
        setSaved(true);
        setMsg({ ok: true, text: "Stamp card saved ✓" });
        router.refresh();
      } else setMsg({ ok: false, text: r.error ?? "Couldn't save" });
    });

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 font-bold">
        <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.enabled} onChange={(e) => up({ enabled: e.target.checked })} />
        Stamp card is on (shown on the website, app and POS)
      </label>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          <span className="label">Card name</span>
          <input className="input" value={v.cardName} maxLength={40} onChange={(e) => up({ cardName: e.target.value })} />
        </label>
        <label>
          <span className="label">Stamps to fill a card</span>
          <input className="input" type="number" min={3} max={20} value={v.perCard} onChange={(e) => up({ perCard: Number(e.target.value) })} />
        </label>
        <label>
          <span className="label">Smallest bill for a stamp (Rs)</span>
          <input className="input" type="number" min={0} step={50} value={v.minSpend} onChange={(e) => up({ minSpend: Number(e.target.value) })} />
        </label>
        <label>
          <span className="label">Use free item within (days, 0 = forever)</span>
          <input className="input" type="number" min={0} value={v.validDays} onChange={(e) => up({ validDays: Number(e.target.value) })} />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.countDelivery} onChange={(e) => up({ countDelivery: e.target.checked })} />
          Delivery orders count as a visit
        </label>
        <label className="flex items-center gap-2">
          After the last level:
          <select className="input w-auto py-1" value={v.afterLast} onChange={(e) => up({ afterLast: e.target.value as StampSettings["afterLast"] })}>
            <option value="restart">start again at level 1</option>
            <option value="stay">keep giving the last level&apos;s item</option>
          </select>
        </label>
      </div>

      <div className="rounded-xl border border-basil/30 bg-basil/5 p-3">
        <label className="flex items-center gap-2 font-bold">
          <input type="checkbox" className="h-4 w-4 accent-tomato" checked={v.comebackEnabled} onChange={(e) => up({ comebackEnabled: e.target.checked })} />
          Comeback offer: % off when they come back for their next stamp in time
        </label>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <label>
            <span className="label">Come back within (days)</span>
            <input className="input" type="number" min={1} max={60} value={v.comebackDays} onChange={(e) => up({ comebackDays: Number(e.target.value) })} disabled={!v.comebackEnabled} />
          </label>
          <label>
            <span className="label">Discount (%)</span>
            <input className="input" type="number" min={1} max={50} value={v.comebackPercent} onChange={(e) => up({ comebackPercent: Number(e.target.value) })} disabled={!v.comebackEnabled} />
          </label>
          <label>
            <span className="label">At most (Rs per order)</span>
            <input className="input" type="number" min={0} step={50} value={v.comebackMax} onChange={(e) => up({ comebackMax: Number(e.target.value) })} disabled={!v.comebackEnabled} />
          </label>
        </div>
        <p className="mt-2 text-xs text-char-500">
          After each stamp the customer has {v.comebackDays} days to come back. If they do, that visit gets {v.comebackPercent}% off (up to {rs(v.comebackMax)}) and the next stamp. Miss it and the next visit is just stamped as normal. It never stacks with a promo code (the bigger one is used) and needs the smallest bill above.
        </p>
      </div>

      <div className="rounded-xl border border-char-100 p-3">
        <p className="font-bold">Never at a loss</p>
        <label className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          Discounts are cut so every order keeps at least
          <input className="input w-20 py-1" type="number" min={0} max={80} value={v.profitFloor} onChange={(e) => up({ profitFloor: Number(e.target.value) })} />
          % profit after food, packaging, royalty and charity.
        </label>
        <div className="mt-3 rounded-lg bg-char-50 p-3 text-sm">
          <p className="font-bold">
            Worst case: a regular who comes back every {v.comebackDays} days and spends
            <input className="input mx-2 inline-block w-28 py-1" type="number" min={100} step={100} value={bill} onChange={(e) => setBill(Number(e.target.value) || 0)} aria-label="Bill per visit" />
            each visit
          </p>
          <ul className="mt-2 space-y-1">
            <li>Spends {rs(wc.spendPerCard)} over one card of {v.perCard} visits</li>
            <li>Comeback discounts: {rs(wc.discounts)}</li>
            {wc.freeItem && <li>Free item: {wc.freeItem.label} (menu {rs(wc.freeItem.price)}, costs you {rs(wc.freeItem.cost)})</li>}
            <li>Points from those visits buy up to {rs(wc.points.value)} of food (costs you {rs(wc.points.cost)})</li>
          </ul>
          <p className="mt-2">
            They get back <b>{wc.givePct}%</b> at menu prices. It really costs you <b>{wc.costPct}%</b> of what they spend.{" "}
            <span className={`font-bold ${wc.profitPct >= 15 ? "text-basil" : wc.profitPct >= 0 ? "text-orange-600" : "text-tomato"}`}>
              Profit left on this customer: {wc.profitPct}% {wc.profitPct >= 15 ? "✓" : wc.profitPct >= 0 ? "(thin)" : "— LOSS, lower the discount or raise the smallest bill"}
            </span>
          </p>
          <p className="mt-1 text-xs text-char-400">Uses your real costs from the last 30 days (food etc. ≈ {Math.round(econ.costPct * 100)}% of menu prices) and the most generous points reward.</p>
        </div>
      </div>

      <div>
        <p className="label">Levels: what each full card gives for free</p>
        <div className="space-y-2">
          {v.levels.map((l, i) => {
            const p = products.find((x) => x.id === l.productId);
            return (
              <div key={i} className="grid items-center gap-2 rounded-xl border border-char-100 p-2 sm:grid-cols-[auto_1fr_1fr_auto_auto]">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-char font-bold text-white">{i + 1}</span>
                <select className="input" value={l.productId} onChange={(e) => pickProduct(i, e.target.value)} aria-label={`Level ${i + 1} free item`}>
                  <option value="">Choose the free item…</option>
                  {products.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <input className="input" value={l.label} maxLength={60} placeholder="What customers see, e.g. Free Mojito" onChange={(e) => setLevel(i, { label: e.target.value })} aria-label={`Level ${i + 1} name`} />
                {p && p.variants.length > 1 ? (
                  <select className="input w-auto" value={l.variantId ?? ""} onChange={(e) => setLevel(i, { variantId: e.target.value || null })} aria-label={`Level ${i + 1} size`}>
                    {p.variants.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span />
                )}
                <button className="btn-ghost btn-sm text-tomato" onClick={() => up({ levels: v.levels.filter((_, j) => j !== i) })} disabled={v.levels.length <= 1}>
                  Remove
                </button>
              </div>
            );
          })}
        </div>
        {v.levels.length < 10 && (
          <button className="btn-ghost btn-sm mt-2" onClick={() => up({ levels: [...v.levels, { label: "", productId: "", variantId: null }] })}>
            + Add level
          </button>
        )}
        <p className="mt-2 text-xs text-char-400">
          One stamp per customer per day (dine-in, takeaway{v.countDelivery ? ", delivery" : ""}; not Uber/PickMe). Card 1 gives level 1&apos;s item, card 2 level 2&apos;s, and so on. Changes apply to cards completed from now on.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending || saved} onClick={save}>
          {saved ? "Saved ✓" : pending ? "Saving…" : "Save stamp card"}
        </button>
        {msg && <span className={`text-sm font-bold ${msg.ok ? "text-basil" : "text-tomato"}`}>{msg.text}</span>}
      </div>
    </div>
  );
}
