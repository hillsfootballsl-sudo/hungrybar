"use client";
// Admin editor for kitchen sections: which menu categories print on which kitchen ticket.
// Controlled by ReceiptDesigner, which also previews and test-prints the split tickets.
import { useTransition } from "react";
import { saveSettings } from "@/lib/actions/admin";
import { type KitchenSettings, type KitchenStation } from "@/lib/kot";

export interface CategoryOption {
  id: string;
  name: string;
  deals?: boolean; // a category of deals: each deal is split into its parts, so it has no section of its own
}

const MAX = 6;

export function KitchenSections({
  value,
  onChange,
  categories,
  saved,
  onSaved,
  toast,
}: {
  value: KitchenSettings;
  onChange: (k: KitchenSettings) => void;
  categories: CategoryOption[];
  saved: boolean;
  onSaved: () => void;
  toast: (msg: string, bad?: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const k = value;
  const setStation = (id: string, p: Partial<KitchenStation>) =>
    onChange({
      ...k,
      stations: k.stations.map((s) => (s.id === id ? { ...s, ...p } : s)),
    });
  const sectionOf = (catId: string) =>
    k.stations.find((s) => s.categoryIds.includes(catId))?.id ?? "";
  const moveCategory = (catId: string, to: string) =>
    onChange({
      ...k,
      stations: k.stations.map((s) => ({
        ...s,
        categoryIds:
          s.id === to
            ? [...s.categoryIds.filter((c) => c !== catId), catId]
            : s.categoryIds.filter((c) => c !== catId),
      })),
    });
  const add = () => {
    const id = `s_${Math.random().toString(36).slice(2, 8)}`;
    onChange({
      ...k,
      stations: [
        ...k.stations,
        {
          id,
          name: `Section ${k.stations.length + 1}`,
          categoryIds: [],
          copies: 1,
        },
      ],
    });
  };
  const remove = (id: string) =>
    onChange({ ...k, stations: k.stations.filter((s) => s.id !== id) });
  const save = () =>
    start(async () => {
      const r = await saveSettings("kitchen", k);
      if (r.ok) {
        onSaved();
        toast("Kitchen sections saved");
      } else toast(r.error, true);
    });

  return (
    <section className="card space-y-4 p-4">
      <div>
        <h2 className="text-lg font-black">Kitchen tickets by section</h2>
        <p className="text-sm text-char-400">
          Each section gets its own kitchen ticket (KOT) on its own printer.
          Anything not in a section goes on the main ticket, printed by the
          receipt printer.
        </p>
        <p className="mt-1 text-sm text-char-400">
          Each section can also have its own kitchen tablet: scan that
          section&apos;s code in{" "}
          <a href="/admin/tablets" className="font-bold underline">Staff app &amp; tablets</a>{" "}
          (or open <b>/kitchen</b> and tap the section at the top). That tablet
          then shows and rings only for its own items; the order is ready when
          every section has finished.
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input
          type="checkbox"
          className="h-4 w-4 accent-tomato"
          checked={k.splitKot}
          onChange={(e) => onChange({ ...k, splitKot: e.target.checked })}
        />
        Print a separate kitchen ticket for each section
      </label>

      {k.splitKot && (
        <>
          <div className="space-y-2">
            <p className="label">Sections</p>
            {k.stations.length === 0 && (
              <p className="text-sm text-char-400">
                No sections yet. Add one, then choose its categories below.
              </p>
            )}
            {k.stations.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-2">
                <input
                  className="input min-w-0 flex-1"
                  value={s.name}
                  maxLength={30}
                  onChange={(e) => setStation(s.id, { name: e.target.value })}
                  aria-label="Section name"
                />
                <select
                  className="input w-auto"
                  value={s.copies}
                  onChange={(e) =>
                    setStation(s.id, { copies: Number(e.target.value) })
                  }
                  aria-label={`${s.name} copies`}
                >
                  {[1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "copy" : "copies"}
                    </option>
                  ))}
                </select>
                <button
                  className="btn-ghost btn-sm text-tomato"
                  onClick={() => remove(s.id)}
                >
                  Remove
                </button>
              </div>
            ))}
            {k.stations.length < MAX && (
              <button className="btn-ghost btn-sm" onClick={add}>
                + Add section
              </button>
            )}
          </div>

          <label className="block">
            <span className="label">
              Main ticket name (everything else, printed by the receipt printer)
            </span>
            <input
              className="input"
              value={k.mainName}
              maxLength={30}
              onChange={(e) => onChange({ ...k, mainName: e.target.value })}
            />
          </label>

          <div>
            <p className="label">Which ticket each category goes on</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {categories.map((c) => (
                <label
                  key={c.id}
                  className="block rounded-lg border border-char-100 px-3 py-2"
                >
                  <span className="mb-1 block text-sm font-bold">{c.name}</span>
                  {c.deals ? (
                    <span className="block py-1.5 text-sm text-char-400">
                      Split: each part prints with its own section
                    </span>
                  ) : (
                    <select
                      className="input py-1.5 text-sm"
                      value={sectionOf(c.id)}
                      onChange={(e) => moveCategory(c.id, e.target.value)}
                    >
                      {k.stations.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name || "Unnamed"}
                        </option>
                      ))}
                      <option value="">
                        {k.mainName || "Main"} (main printer)
                      </option>
                    </select>
                  )}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-char-400">
              Deal parts are marked &quot;Part of …&quot; on each ticket.
              Build-your-own pizzas go with Pizzas.
            </p>
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          className="btn-primary"
          disabled={pending || saved}
          onClick={save}
        >
          {saved ? "Saved ✓" : pending ? "Saving…" : "Save sections"}
        </button>
        <p className="text-xs text-char-400">
          Then pair each section&apos;s printer on the POS tablet: 🖨️ button at
          the top → Kitchen sections.
        </p>
      </div>
    </section>
  );
}
