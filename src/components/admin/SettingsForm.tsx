"use client";
import { useState, useTransition } from "react";
import { applyCharityRule, saveSettings } from "@/lib/actions/admin";
import { charityFor } from "@/lib/giving";
import type { CharitySettings, HoursSettings, OrderSettings, RewardsSettings, ShopSettings } from "@/lib/settings";

function Section({ title, children, onSave, dirty, pending, msg }: { title: string; children: React.ReactNode; onSave: () => void; dirty: boolean; pending: boolean; msg?: string | null }) {
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        <div className="flex items-center gap-2">
          {msg && <span className="text-xs text-char-400">{msg}</span>}
          <button className="btn-primary btn-sm" disabled={!dirty || pending} onClick={onSave}>{pending ? "Saving…" : dirty ? "Save" : "Saved"}</button>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">{children}</div>
    </section>
  );
}

function useSection<T>(key: "shop" | "hours" | "orders" | "rewards" | "charity", init: T) {
  const [v, setV] = useState(init);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return {
    v,
    set: (p: Partial<T>) => {
      setV((x) => ({ ...x, ...p }));
      setDirty(true);
    },
    dirty,
    pending,
    msg,
    save: () =>
      start(async () => {
        const r = await saveSettings(key, v);
        setMsg(r.ok ? "Saved ✓" : r.error);
        if (r.ok) setDirty(false);
      }),
  };
}

const T = ({ label, value, onChange, type = "text", hint, wide }: { label: string; value: string | number; onChange: (v: string) => void; type?: string; hint?: string; wide?: boolean }) => (
  <label className={wide ? "md:col-span-2" : ""}>
    <span className="label">{label}</span>
    <input className="input" type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    {hint && <span className="mt-1 block text-xs text-char-400">{hint}</span>}
  </label>
);

/** Puts the charity rule on every item now (after the rule itself is saved) */
function ApplyCharityRule({ disabled }: { disabled: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2 md:col-span-2">
      <button
        type="button"
        className="btn-ghost btn-sm"
        disabled={disabled || pending}
        onClick={() => {
          if (!confirm("Set the charity amount on every menu item by this rule? Amounts you typed by hand on items are replaced. Pizza sizes are not changed.")) return;
          start(async () => {
            const r = await applyCharityRule();
            setMsg(r.ok ? (r.id === "0" ? "Every item already follows the rule ✓" : `Updated ${r.id} item${r.id === "1" ? "" : "s"} ✓`) : r.error);
          });
        }}
      >
        {pending ? "Applying…" : "Apply the rule to every item now"}
      </button>
      {disabled && <span className="text-xs text-char-400">Save the rule first.</span>}
      {msg && <span className="text-xs text-char-400">{msg}</span>}
    </div>
  );
}

export function SettingsForm({ shop, hours, orders, rewards, charity, itemCategories, packaging }: { shop: ShopSettings; hours: HoursSettings; orders: OrderSettings; rewards: RewardsSettings; charity: CharitySettings; itemCategories: { slug: string; name: string }[]; packaging: { id: string; name: string }[] }) {
  const s = useSection("shop", shop);
  const h = useSection("hours", hours);
  const o = useSection("orders", orders);
  const l = useSection("rewards", rewards);
  const c = useSection("charity", charity);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Shop details" onSave={s.save} dirty={s.dirty} pending={s.pending} msg={s.msg}>
        <T label="Name" value={s.v.name} onChange={(v) => s.set({ name: v })} />
        <T label="Tagline" value={s.v.tagline} onChange={(v) => s.set({ tagline: v })} />
        <T label="Address" value={s.v.address} onChange={(v) => s.set({ address: v })} wide />
        <T label="Phone" value={s.v.phone} onChange={(v) => s.set({ phone: v })} />
        <T label="WhatsApp (digits, e.g. 94701414516)" value={s.v.whatsapp} onChange={(v) => s.set({ whatsapp: v.replace(/\D/g, "") })} />
        <T label="Instagram handle" value={s.v.instagram} onChange={(v) => s.set({ instagram: v.replace("@", "") })} />
        <T label="Google Maps link" value={s.v.mapUrl} onChange={(v) => s.set({ mapUrl: v })} />
        <T label="Established" value={s.v.since} onChange={(v) => s.set({ since: v })} />
        <label className="flex items-center gap-2 pt-6 text-sm font-bold"><input type="checkbox" className="accent-tomato" checked={s.v.halal} onChange={(e) => s.set({ halal: e.target.checked })} /> Show 100% Halal badge</label>
      </Section>
      <Section title="Opening hours (shown on website)" onSave={h.save} dirty={h.dirty} pending={h.pending} msg={h.msg}>
        <T label="Opens" type="time" value={h.v.open} onChange={(v) => h.set({ open: v })} />
        <T label="Closes" value={h.v.close} onChange={(v) => h.set({ close: v })} hint="24:00 = midnight" />
        <T label="Note" value={h.v.note} onChange={(v) => h.set({ note: v })} wide />
        <p className="text-xs text-char-400 md:col-span-2">Each menu category also has its own serving hours (Menu → Edit category). Online orders outside these hours must be scheduled.</p>
      </Section>
      <Section title="Ordering" onSave={o.save} dirty={o.dirty} pending={o.pending} msg={o.msg}>
        <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-tomato" checked={o.v.acceptingOnline} onChange={(e) => o.set({ acceptingOnline: e.target.checked })} /> Accepting online orders</label>
        <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-tomato" checked={o.v.autoAcceptWeb} onChange={(e) => o.set({ autoAcceptWeb: e.target.checked })} /> Auto-accept online orders</label>
        <T label="Uber Eats keeps (commission %)" type="number" value={o.v.platformCommission.UBER} onChange={(v) => o.set({ platformCommission: { ...o.v.platformCommission, UBER: Number(v) } })} hint="Used until you type what Uber really paid for an order" />
        <T label="PickMe Food keeps (commission %)" type="number" value={o.v.platformCommission.PICKME} onChange={(v) => o.set({ platformCommission: { ...o.v.platformCommission, PICKME: Number(v) } })} hint="Used until you type what PickMe really paid for an order" />
        <T label="Uber Eats prices: menu + %" type="number" value={o.v.platformMarkup?.UBER ?? 0} onChange={(v) => o.set({ platformMarkup: { ...o.v.platformMarkup, UBER: Math.max(0, Number(v)) } })} hint="Our prices on the Uber app. 25 = Rs 1,000 on the menu is Rs 1,250 on Uber" />
        <T label="PickMe Food prices: menu + %" type="number" value={o.v.platformMarkup?.PICKME ?? 0} onChange={(v) => o.set({ platformMarkup: { ...o.v.platformMarkup, PICKME: Math.max(0, Number(v)) } })} hint="The POS uses these prices on Uber / PickMe tickets" />
        <T label="Round app prices up to Rs" type="number" value={o.v.platformRoundTo ?? 10} onChange={(v) => o.set({ platformRoundTo: Math.max(1, Number(v)) })} hint="10 = Rs 1,237.50 becomes Rs 1,240" />
        <label>
          <span className="label">Carry bag stock item</span>
          <select className="input" value={o.v.bagIngredientId ?? ""} onChange={(e) => o.set({ bagIngredientId: e.target.value || null })}>
            <option value="">— none —</option>
            {packaging.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <T label="Bags per takeaway/delivery order" type="number" value={o.v.bagsPerOrder} onChange={(v) => o.set({ bagsPerOrder: Number(v) })} />
        <T label="Prep time (minutes, for pickup ETA)" type="number" value={o.v.prepMinutes} onChange={(v) => o.set({ prepMinutes: Number(v) })} />
        <T label="Owner phone for low-stock SMS" value={o.v.ownerAlertPhone} onChange={(v) => o.set({ ownerAlertPhone: v })} hint="Needs an SMS provider configured" />
      </Section>
      <Section title="Hungry Rewards (points)" onSave={l.save} dirty={l.dirty} pending={l.pending} msg={l.msg}>
        <label className="flex items-center gap-2 text-sm font-bold md:col-span-2"><input type="checkbox" className="accent-tomato" checked={l.v.enabled} onChange={(e) => l.set({ enabled: e.target.checked })} /> Points programme switched on</label>
        <T label="Programme name" value={l.v.programName} onChange={(v) => l.set({ programName: v })} />
        <T label="Points name" value={l.v.pointName} onChange={(v) => l.set({ pointName: v })} />
        <T label="Spend Rs … to earn 1 point" type="number" value={l.v.rupeesPerPoint} onChange={(v) => l.set({ rupeesPerPoint: Math.max(1, Number(v)) })} hint="10 = 1 point per Rs 10" />
        <T label="Points expire after (months)" type="number" value={l.v.expiryMonths} onChange={(v) => l.set({ expiryMonths: Math.max(1, Number(v)) })} />
        <T label="Welcome bonus (after first order)" type="number" value={l.v.welcomeBonus} onChange={(v) => l.set({ welcomeBonus: Math.max(0, Number(v)) })} />
        <T label="Birthday bonus" type="number" value={l.v.birthdayBonus} onChange={(v) => l.set({ birthdayBonus: Math.max(0, Number(v)) })} />
        <T label="Anniversary bonus" type="number" value={l.v.anniversaryBonus} onChange={(v) => l.set({ anniversaryBonus: Math.max(0, Number(v)) })} />
        <T label="Bonus points valid for (days)" type="number" value={l.v.bonusValidDays} onChange={(v) => l.set({ bonusValidDays: Math.max(1, Number(v)) })} />
        <T label="Send birthday bonus … days before" type="number" value={l.v.bonusDaysBefore} onChange={(v) => l.set({ bonusDaysBefore: Math.max(0, Number(v)) })} />
        <p className="text-xs text-char-400 md:col-span-2">The rewards menu (what points can buy) is in Admin → Customers & rewards.</p>
      </Section>
      <Section title="Charity programme (hungrybar.lk/charity)" onSave={c.save} dirty={c.dirty} pending={c.pending} msg={c.msg}>
        <label className="flex items-center gap-2 text-sm font-bold md:col-span-2"><input type="checkbox" className="accent-tomato" checked={c.v.enabled} onChange={(e) => c.set({ enabled: e.target.checked })} /> Show the charity programme to customers</label>
        <T label="Programme name" value={c.v.name} onChange={(v) => c.set({ name: v })} />
        <T label="Who it supports" value={c.v.supports} onChange={(v) => c.set({ supports: v })} hint="e.g. Meals for children at a home in Dehiwala" />
        <label className="md:col-span-2">
          <span className="label">Your story (a few lines, shown on the charity page)</span>
          <textarea className="input min-h-[110px] py-3" maxLength={1500} value={c.v.story} onChange={(e) => c.set({ story: e.target.value })} placeholder="Why you give, who you work with, what the money has done so far…" />
        </label>
        <T label="Partner's website or Instagram (optional)" value={c.v.link} onChange={(v) => c.set({ link: v.trim() })} wide />
        <label className="flex items-center gap-2 text-sm font-bold md:col-span-2"><input type="checkbox" className="accent-tomato" checked={c.v.showDonations} onChange={(e) => c.set({ showDonations: e.target.checked })} /> List each donation on the page (date, amount and its note)</label>
        <div className="rounded-xl bg-cream-100 p-3 md:col-span-2">
          <p className="text-sm font-bold">How much each product gives</p>
          <p className="mt-0.5 text-xs text-char-500">Pizzas: the amount on each pizza size (Menu → Pizza sizes). Deals: the total of the items inside. Everything else follows this rule:</p>
          <div className="mt-3 grid grid-cols-2 items-end gap-x-3 gap-y-2">
            <label>
              <span className="label">Everything else (%)</span>
              <input className="input" type="number" step="0.1" min={0} value={c.v.percent} onChange={(e) => c.set({ percent: Number(e.target.value) })} />
            </label>
            <p className="pb-2 text-xs text-char-400">Rs 500 → Rs {charityFor(500, c.v.percent)} · Rs 1,000 → Rs {charityFor(1000, c.v.percent)}</p>
            {itemCategories.map((cat) => (
              <label key={cat.slug}>
                <span className="label truncate">{cat.name} (Rs)</span>
                <input className="input" type="number" min={0} placeholder={`${c.v.percent}% of price`} value={c.v.fixed[cat.slug] ?? ""} onChange={(e) => c.set({ fixed: { ...c.v.fixed, [cat.slug]: e.target.value === "" ? 0 : Number(e.target.value) } })} />
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-char-400">Blank = the % rule, rounded to the nearest Rs 5 (at least Rs 5). New items and price changes in the menu editor fill in the amount by this rule; you can still type your own on any item.</p>
          <div className="mt-2"><ApplyCharityRule disabled={c.dirty} /></div>
        </div>
        <p className="text-xs text-char-400 md:col-span-2">Record each donation you make in Sectors &amp; money → Charity, with a note customers can read; the totals on the page update by themselves.</p>
      </Section>
    </div>
  );
}
