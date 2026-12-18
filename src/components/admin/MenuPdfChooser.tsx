"use client";
// Menu PDF → "What's on this menu": tick the sections and items the delivery apps sell, and set the
// address and opening hours the cover shows. One choice for every price list; new menu items show up
// on their own until they're unticked here.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSettings } from "@/lib/actions/admin";
import type { MenuPdfSettings } from "@/lib/settings";

type Choice = { slug: string; name: string; items: { slug: string; name: string }[] };

export function MenuPdfChooser({ choices, init, shopAddress, shopHours }: { choices: Choice[]; init: MenuPdfSettings; shopAddress: string; shopHours: string }) {
  const router = useRouter();
  const [v, setV] = useState(init);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (p: Partial<MenuPdfSettings>) => {
    setV((x) => ({ ...x, ...p }));
    setDirty(true);
    setMsg(null);
  };
  // ticked = on the menu = not in the "leave out" list
  const flip = (list: string[], slug: string, on: boolean) => (on ? list.filter((s) => s !== slug) : [...list, slug]);
  const offS = new Set(v.hideSections);
  const offI = new Set(v.hideItems);
  const total = choices.reduce((n, c) => n + c.items.length, 0);
  const shown = choices.reduce((n, c) => n + (offS.has(c.slug) ? 0 : c.items.filter((i) => !offI.has(i.slug)).length), 0);
  const save = () =>
    start(async () => {
      const r = await saveSettings("menuPdf", v);
      setMsg(r.ok ? "Saved ✓ The PDF below is updated." : r.error);
      if (r.ok) {
        setDirty(false);
        router.refresh();
      }
    });

  return (
    <details className="group mb-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-char-100 print:hidden">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-bold">What&apos;s on this menu</span>
        <span className="text-sm text-char-500">
          {shown} of {total} items · cover address &amp; hours
        </span>
        <span className="ml-auto text-sm font-bold text-tomato group-open:hidden">Change ▾</span>
        <span className="ml-auto hidden text-sm font-bold text-tomato group-open:inline">Close ▴</span>
      </summary>

      <p className="mt-3 text-sm text-char-500">Untick what you don&apos;t sell on the delivery apps. A deal goes too when one of its parts is unticked. New items you add to the menu show up here ticked.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {choices.map((c) => {
          const on = !offS.has(c.slug);
          return (
            <div key={c.slug} className={`rounded-xl p-3 ring-1 ${on ? "ring-char-200" : "bg-char-50 ring-char-100"}`}>
              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" className="h-4 w-4 accent-tomato" checked={on} onChange={(e) => set({ hideSections: flip(v.hideSections, c.slug, e.target.checked) })} />
                {c.name}
                {!on && <span className="text-xs font-normal text-char-400">left out</span>}
              </label>
              <div className={`mt-2 flex flex-wrap gap-x-4 gap-y-1.5 pl-6 text-sm ${on ? "" : "opacity-50"}`}>
                {c.items.map((i) => (
                  <label key={i.slug} className="flex items-center gap-1.5">
                    <input type="checkbox" className="accent-tomato" disabled={!on} checked={!offI.has(i.slug)} onChange={(e) => set({ hideItems: flip(v.hideItems, i.slug, e.target.checked) })} />
                    {i.name}
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label>
          <span className="label">Address on the cover</span>
          <input className="input" value={v.address} placeholder={shopAddress} onChange={(e) => set({ address: e.target.value })} />
        </label>
        <label>
          <span className="label">Opening hours on the cover (one line each)</span>
          <textarea className="input" rows={3} value={v.hours} placeholder={shopHours} onChange={(e) => set({ hours: e.target.value })} />
        </label>
      </div>
      <p className="mt-1 text-xs text-char-400">Leave blank to use the website&apos;s address and hours (Settings). These only change the PDF.</p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={save} disabled={!dirty || pending} className="btn-primary disabled:opacity-60">
          {pending ? "Saving…" : "Save and update the PDF"}
        </button>
        {msg && <span className="text-sm font-bold">{msg}</span>}
      </div>
    </details>
  );
}
