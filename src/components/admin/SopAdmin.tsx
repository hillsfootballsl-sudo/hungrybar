"use client";
// Admin → Kitchen recipes: the numbers every sheet uses (oven, times, stretch sizes, slices) and each
// item's own changes (wording, hidden steps, extra steps, checks), with a live preview of the sheet.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { SopSheetView } from "@/components/sop/SopSheetView";
import { saveProductSop, saveSopSettings } from "@/lib/actions/sop";
import {
  sizeRule,
  sopIndex,
  sopSheet,
  type ProductSop,
  type SopBook,
  type SopExtraStep,
  type SopSettings,
} from "@/lib/sop";
import type { Catalog } from "@/lib/types";

const KIND_LABEL: Record<string, string> = {
  PIZZA: "Pizza",
  DETROIT: "Detroit",
  SIDE: "Side",
  SUB: "Mini sub",
  SANDWICH: "Sandwich",
  JUICE: "Juice",
  MOJITO: "Mojito",
  DRINK: "Drink",
  ITEM: "Item",
  COMBO: "Deal",
};
const COOKS = new Set(["PIZZA", "DETROIT", "SIDE"]);

function useSave() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  const save = (
    fn: () => Promise<{ ok: true } | { ok: false; error: string }>,
    done?: () => void,
  ) =>
    start(async () => {
      setMsg(null);
      const r = await fn();
      if (r.ok) {
        setMsg({
          ok: true,
          text: "Saved. Every kitchen tablet shows it from the next refresh.",
        });
        router.refresh();
        done?.();
      } else setMsg({ ok: false, text: r.error });
    });
  return { pending, msg, save, setMsg };
}

function KitchenNumbers({
  catalog,
  settings,
}: {
  catalog: Catalog;
  settings: SopSettings;
}) {
  const [v, setV] = useState<SopSettings>(settings);
  const [hyg, setHyg] = useState(settings.hygiene.join("\n"));
  const { pending, msg, save } = useSave();
  const set = (p: Partial<SopSettings>) => setV((x) => ({ ...x, ...p }));
  const num = (k: keyof SopSettings, label: string, hint?: string) => (
    <label>
      <span className="label">{label}</span>
      <input
        className="input"
        type="number"
        value={v[k] as number}
        onChange={(e) =>
          set({ [k]: Number(e.target.value) } as Partial<SopSettings>)
        }
      />
      {hint && (
        <span className="mt-0.5 block text-xs text-char-400">{hint}</span>
      )}
    </label>
  );
  const sizes = catalog.sizes;
  return (
    <section className="card p-4 md:p-5">
      <h2 className="font-display text-2xl uppercase">Kitchen numbers</h2>
      <p className="text-sm text-char-500">
        Used on every recipe sheet. Change them to match your oven and your
        sizes; grams always come from the recipes (Menu and Builders &amp;
        recipes).
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <label className="col-span-2 md:col-span-1">
          <span className="label">What staff call the oven</span>
          <input
            className="input"
            value={v.ovenName}
            onChange={(e) => set({ ovenName: e.target.value })}
          />
        </label>
        {num("pizzaTemp", "Pizza oven (°C)")}
        {num("detroitTemp", "Detroit (°C)")}
        {num("sidesTemp", "Sides (°C)", "Garlic bread etc. Lasagna: 200 °C")}
        <label>
          <span className="label">Edge without sauce</span>
          <input
            className="input"
            value={v.rim}
            onChange={(e) => set({ rim: e.target.value })}
          />
        </label>
        {num("toastSecs", "Sandwich press (seconds)")}
        {num("blendSecs", "Blend juices (seconds)")}
      </div>
      <h3 className="mt-5 font-bold">Pizza sizes</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-char-400">
              <th className="py-1">Size</th>
              <th className="py-1">Stretch to</th>
              <th className="py-1">Bake (min)</th>
              <th className="py-1">Slices</th>
            </tr>
          </thead>
          <tbody>
            {sizes.map((s) => {
              const d = sizeRule({ ...s, id: "_default" }, v);
              const o = v.sizes[s.id] ?? {};
              const put = (p: Partial<typeof o>) =>
                set({ sizes: { ...v.sizes, [s.id]: { ...o, ...p } } });
              return (
                <tr key={s.id} className="border-t border-char-50">
                  <td className="py-1.5 pr-2 font-bold">{s.name}</td>
                  <td className="py-1.5 pr-2">
                    <input
                      className="input"
                      placeholder={d.stretch}
                      value={o.stretch ?? ""}
                      onChange={(e) => put({ stretch: e.target.value })}
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      className="input"
                      type="number"
                      placeholder={String(d.bakeMins)}
                      value={o.bakeMins ?? ""}
                      onChange={(e) =>
                        put({
                          bakeMins:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                    />
                  </td>
                  <td className="py-1.5">
                    <input
                      className="input"
                      type="number"
                      placeholder={String(d.slices)}
                      value={o.slices ?? ""}
                      onChange={(e) =>
                        put({
                          slices:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-1 text-xs text-char-400">
          Blank = the number shown in grey.
        </p>
      </div>
      <label className="mt-4 block">
        <span className="label">Before you start (one per line, up to 8)</span>
        <textarea
          className="input min-h-[110px] py-2"
          value={hyg}
          onChange={(e) => setHyg(e.target.value)}
        />
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            save(() =>
              saveSopSettings({
                ...v,
                hygiene: hyg
                  .split("\n")
                  .map((x) => x.trim())
                  .filter(Boolean),
              }),
            )
          }
        >
          {pending ? "Saving…" : "Save kitchen numbers"}
        </button>
        {msg && (
          <p
            className={`text-sm font-bold ${msg.ok ? "text-basil" : "text-tomato"}`}
          >
            {msg.text}
          </p>
        )}
      </div>
    </section>
  );
}

function ItemEditor({
  catalog,
  book,
  productId,
  onClose,
}: {
  catalog: Catalog;
  book: SopBook;
  productId: string;
  onClose: () => void;
}) {
  const product = catalog.products.find((p) => p.id === productId)!;
  const saved = book.products[productId]?.sop ?? null;
  const [d, setD] = useState<ProductSop>(() => ({
    mins: saved?.mins ?? null,
    temp: saved?.temp ?? null,
    note: saved?.note ?? "",
    edits: { ...(saved?.edits ?? {}) },
    extra: [...(saved?.extra ?? [])],
    checks: saved?.checks ?? [],
  }));
  const [checks, setChecks] = useState((saved?.checks ?? []).join("\n"));
  const { pending, msg, save } = useSave();
  // keep the admin page behind still while the editor is open
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, []);
  const plainBook = useMemo<SopBook>(
    () => ({
      ...book,
      products: {
        ...book.products,
        [productId]: { ...book.products[productId], sop: null },
      },
    }),
    [book, productId],
  );
  const standard = useMemo(
    () => sopSheet(catalog, plainBook, { productId }),
    [catalog, plainBook, productId],
  );
  const draft: ProductSop = {
    ...d,
    checks: checks
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean),
  };
  const previewBook = useMemo<SopBook>(
    () => ({
      ...book,
      products: {
        ...book.products,
        [productId]: { ...book.products[productId], sop: draft },
      },
    }),
    [book, productId, JSON.stringify(draft)],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  const preview = useMemo(
    () => sopSheet(catalog, previewBook, { productId }),
    [catalog, previewBook, productId],
  );
  if (!standard) return null;
  const edit = (key: string, p: { text?: string; hide?: boolean }) =>
    setD((x) => ({
      ...x,
      edits: { ...x.edits, [key]: { ...x.edits?.[key], ...p } },
    }));
  const addAfter = (after: string) =>
    setD((x) => ({
      ...x,
      extra: [...(x.extra ?? []), { after, title: "", text: "", mins: null }],
    }));
  const setExtra = (i: number, p: Partial<SopExtraStep>) =>
    setD((x) => ({
      ...x,
      extra: (x.extra ?? []).map((e, k) => (k === i ? { ...e, ...p } : e)),
    }));
  const dropExtra = (i: number) =>
    setD((x) => ({ ...x, extra: (x.extra ?? []).filter((_, k) => k !== i) }));
  const cooks = COOKS.has(standard.kind);

  return (
    <div
      className="fixed inset-0 z-[90] flex overscroll-contain bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-label={`Recipe sheet: ${product.name}`}
    >
      <div className="flex w-full flex-col bg-cream-100 lg:flex-row">
        <div className="flex max-h-[55dvh] w-full flex-col border-b border-char-100 bg-white lg:max-h-none lg:w-[460px] lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-2 border-b border-char-100 px-4 py-3">
            <p className="min-w-0 flex-1 truncate font-display text-2xl uppercase">
              {product.name}
            </p>
            <button onClick={onClose} className="btn-ghost btn-sm">
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            <label className="block">
              <span className="label">Note at the top (optional)</span>
              <input
                className="input"
                maxLength={200}
                value={d.note ?? ""}
                placeholder="e.g. Contains nuts · Use the blue chopping board"
                onChange={(e) => setD({ ...d, note: e.target.value })}
              />
            </label>
            {cooks && (
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="label">
                    {standard.kind === "SIDE" ? "Heat" : "Bake"} (minutes)
                  </span>
                  <input
                    className="input"
                    type="number"
                    placeholder={String(standard.stats.cookMins ?? "")}
                    value={d.mins ?? ""}
                    onChange={(e) =>
                      setD({
                        ...d,
                        mins:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  <span className="label">Oven (°C)</span>
                  <input
                    className="input"
                    type="number"
                    placeholder={String(standard.stats.temp ?? "")}
                    value={d.temp ?? ""}
                    onChange={(e) =>
                      setD({
                        ...d,
                        temp:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                {standard.kind !== "SIDE" && (
                  <p className="col-span-2 -mt-1 text-xs text-char-400">
                    For every size of this pizza. Blank = the time for each size
                    in Kitchen numbers.
                  </p>
                )}
              </div>
            )}
            <div>
              <p className="label">Steps</p>
              <p className="mb-2 text-xs text-char-400">
                Grams come from the recipe. Change the wording, hide a step you
                don&apos;t do, or add your own.
              </p>
              <ol className="space-y-2">
                {[
                  { key: "", title: "At the very start", text: "" },
                  ...standard.steps,
                ].map((st, i) => {
                  const e = d.edits?.[st.key] ?? {};
                  const extras = (d.extra ?? [])
                    .map((x, k) => ({ x, k }))
                    .filter(({ x }) => x.after === st.key);
                  return (
                    <li
                      key={st.key || "start"}
                      className={
                        st.key
                          ? "rounded-xl bg-cream-50 p-2.5 ring-1 ring-char-100"
                          : ""
                      }
                    >
                      {st.key ? (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-tomato text-sm font-bold text-white">
                              {i}
                            </span>
                            <p
                              className={`min-w-0 flex-1 font-bold ${e.hide ? "text-char-300 line-through" : ""}`}
                            >
                              {st.title}
                            </p>
                            <label className="flex items-center gap-1 text-xs font-bold">
                              <input
                                type="checkbox"
                                className="accent-tomato"
                                checked={!!e.hide}
                                onChange={(ev) =>
                                  edit(st.key, { hide: ev.target.checked })
                                }
                              />{" "}
                              Hide
                            </label>
                          </div>
                          {!e.hide && (
                            <textarea
                              className="input mt-2 min-h-[70px] py-2 text-sm"
                              placeholder={st.text}
                              value={e.text ?? ""}
                              onChange={(ev) =>
                                edit(st.key, { text: ev.target.value })
                              }
                              aria-label={`Wording for ${st.title}`}
                            />
                          )}
                        </>
                      ) : null}
                      {extras.map(({ x, k }) => (
                        <div
                          key={k}
                          className="mt-2 rounded-xl border-2 border-dashed border-basil/50 bg-white p-2.5"
                        >
                          <div className="flex gap-2">
                            <input
                              className="input flex-1"
                              placeholder="Step title, e.g. Brush the crust"
                              value={x.title}
                              onChange={(ev) =>
                                setExtra(k, { title: ev.target.value })
                              }
                            />
                            <input
                              className="input w-24"
                              type="number"
                              placeholder="min"
                              title="Timer in minutes (optional)"
                              value={x.mins ?? ""}
                              onChange={(ev) =>
                                setExtra(k, {
                                  mins:
                                    ev.target.value === ""
                                      ? null
                                      : Number(ev.target.value),
                                })
                              }
                            />
                          </div>
                          <textarea
                            className="input mt-2 min-h-[60px] py-2 text-sm"
                            placeholder="What to do"
                            value={x.text}
                            onChange={(ev) =>
                              setExtra(k, { text: ev.target.value })
                            }
                          />
                          <button
                            className="mt-1 text-xs font-bold text-tomato"
                            onClick={() => dropExtra(k)}
                          >
                            Remove this step
                          </button>
                        </div>
                      ))}
                      <button
                        className="mt-1.5 text-xs font-bold text-basil"
                        onClick={() => addAfter(st.key)}
                      >
                        + Add a step {st.key ? "after this" : "at the start"}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
            <label className="block">
              <span className="label">
                More checks before it goes out (one per line)
              </span>
              <textarea
                className="input min-h-[80px] py-2"
                value={checks}
                placeholder={"e.g. Garlic butter on the crust"}
                onChange={(e) => setChecks(e.target.value)}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-char-100 p-3">
            <button
              className="btn-primary"
              disabled={pending}
              onClick={() =>
                save(() => saveProductSop(productId, draft), onClose)
              }
            >
              {pending ? "Saving…" : "Save sheet"}
            </button>
            {saved && (
              <button
                className="btn-ghost"
                disabled={pending}
                onClick={() =>
                  confirm(
                    "Put this sheet back to the standard one? Your wording and steps for this item are removed.",
                  ) && save(() => saveProductSop(productId, null), onClose)
                }
              >
                Back to standard
              </button>
            )}
            {msg && !msg.ok && (
              <p className="w-full text-sm font-bold text-tomato">{msg.text}</p>
            )}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto bg-cream-200 p-3 md:p-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-char-400">
            Preview: what the kitchen sees
          </p>
          {preview && (
            <SopSheetView
              sheet={preview}
              catalog={catalog}
              showControls={false}
              compact
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function SopAdmin({
  catalog,
  book,
}: {
  catalog: Catalog;
  book: SopBook;
}) {
  const index = useMemo(() => sopIndex(catalog, book), [catalog, book]);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <div className="space-y-5">
        <KitchenNumbers catalog={catalog} settings={book.settings} />
        {index.sections.map((sec) => (
          <section key={sec.id} className="card p-4 md:p-5">
            <h2 className="font-display text-2xl uppercase">{sec.name}</h2>
            <ul className="mt-3 divide-y divide-char-50">
              {sec.items.map((it) => {
                const own = it.productId
                  ? book.products[it.productId]?.sop
                  : null;
                return (
                  <li
                    key={it.productId ?? "custom"}
                    className="flex flex-wrap items-center gap-2 py-2"
                  >
                    <p className="min-w-0 flex-1 font-bold">
                      {it.name}{" "}
                      <span className="ml-1 rounded bg-char-50 px-1.5 py-0.5 text-xs font-bold text-char-500">
                        {KIND_LABEL[it.kind]}
                      </span>
                      {own && (
                        <span className="ml-1 rounded bg-basil/15 px-1.5 py-0.5 text-xs font-bold text-basil">
                          Your changes
                        </span>
                      )}
                    </p>
                    <a
                      className="btn-ghost btn-sm"
                      href={`/kitchen/sop?p=${encodeURIComponent(it.productId ?? "custom")}${it.sizeId ? `&size=${it.sizeId}` : ""}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View
                    </a>
                    {it.productId && (
                      <button
                        className="btn-dark btn-sm"
                        onClick={() => setOpen(it.productId)}
                      >
                        Edit sheet
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {/* outside the spaced list: space-y would push the full-screen editor down */}
      {open && (
        <ItemEditor
          key={open}
          catalog={catalog}
          book={book}
          productId={open}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
