"use client";
// Kitchen screen: tap an item on an order to see how to make it, for that exact order (its size,
// crust and every change the customer made, in colour). Deals show one tab per item inside.
import { useEffect, useMemo, useState } from "react";
import { sopForLine, type SopBook } from "@/lib/sop";
import type { CartLine, Catalog } from "@/lib/types";
import { SopSheetView } from "./SopSheetView";

export interface SopPopupItem {
  orderNo: string;
  name: string;
  quantity: number;
  note: string | null;
  line: Partial<CartLine> | null;
  /** deals on a section screen: the parts this section makes */
  parts?: string[];
}

export function SopPopup({ item, catalog, book, onClose }: { item: SopPopupItem; catalog: Catalog; book: SopBook; onClose: () => void }) {
  const sheets = useMemo(() => {
    const rewardProduct = item.line?.rewardId ? catalog.rewards.find((r) => r.id === item.line?.rewardId)?.productId ?? null : null;
    return sopForLine(catalog, book, item.line, rewardProduct).map((x) => ({ ...x, sheet: { ...x.sheet, sizes: [], crusts: [] } }));
  }, [item, catalog, book]);
  // on a section screen, open the first part this section makes
  const first = Math.max(0, item.parts?.length ? sheets.findIndex((s) => item.parts!.some((p) => p.toLowerCase().includes(s.label.toLowerCase()) || s.label.toLowerCase().includes(p.toLowerCase()))) : 0);
  const [tab, setTab] = useState(first);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const cur = sheets[tab] ?? sheets[0];
  const href = `/kitchen/sop?p=${encodeURIComponent(cur?.sheet.productId ?? "custom")}${cur?.sheet.sizeId ? `&size=${cur.sheet.sizeId}` : ""}`;

  return (
    <div className="fixed inset-0 z-[100] flex items-stretch justify-center bg-black/70 p-0 md:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`How to make ${item.name}`}>
      <div className="flex w-full max-w-[1400px] flex-col overflow-hidden bg-cream-200 text-char md:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-char px-4 py-3 text-cream">
          <span className="font-display text-2xl">#{item.orderNo}</span>
          <span className="min-w-0 flex-1 truncate text-lg font-bold">
            <span className="text-tomato-300">{item.quantity}×</span> {item.name}
          </span>
          <a href={href} className="rounded-xl bg-white/10 px-3 py-2 text-sm font-bold">📖 Open in recipe book</a>
          <button onClick={onClose} className="rounded-xl bg-cream px-4 py-2 font-bold text-char" autoFocus>
            ✕ Close
          </button>
        </div>
        {sheets.length > 1 && (
          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto bg-char-700 px-3 py-2" aria-label="Items in this deal">
            {sheets.map((s, i) => (
              <button key={i} onClick={() => setTab(i)} aria-pressed={i === tab} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${i === tab ? "bg-cream text-char" : "bg-white/10 text-cream/80"}`}>
                {s.label}
              </button>
            ))}
          </nav>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 md:p-5">
          {item.quantity > 1 && <p className="mb-3 rounded-2xl bg-char px-4 py-3 text-lg font-bold text-cream">Make {item.quantity} of these. The grams below are for one.</p>}
          {item.note && <p className="mb-3 rounded-2xl bg-tomato px-4 py-3 text-lg font-bold text-white">⚠ Customer note: {item.note}</p>}
          {cur?.sheet.changed && <p className="mb-3 rounded-2xl bg-mustard px-4 py-3 text-lg font-bold">The customer changed this one: look for the coloured steps.</p>}
          {cur ? (
            <SopSheetView sheet={cur.sheet} catalog={catalog} printable={false} />
          ) : (
            <p className="py-10 text-center text-lg text-char-500">
              No recipe sheet for this item. <a href="/kitchen/sop" className="font-bold text-tomato underline">Open the recipe book</a>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
