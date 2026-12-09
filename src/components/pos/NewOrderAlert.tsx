"use client";
// Full-screen "new online order" alert on the POS. It rings until someone accepts it or opens it to check it.
import { useState } from "react";
import type { Ticket } from "@/lib/orderView";
import { money } from "@/lib/pricing";

const typeLabel = (o: Ticket) =>
  o.type === "DELIVERY" ? (o.courier ? `Delivery · ${o.courier === "PICKME" ? "PickMe Flash" : "Uber"}` : "Delivery") : o.type === "DINE_IN" ? `Dine-in${o.table ? ` · Table ${o.table}` : ""}` : "Pickup";

export function NewOrderAlert({
  orders,
  autoPrint,
  onAccept,
  onOpenOrders,
  onLater,
}: {
  orders: Ticket[]; // pending, oldest first
  autoPrint: boolean;
  onAccept: (o: Ticket) => Promise<boolean>;
  onOpenOrders: () => void;
  onLater: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const o = orders[0];
  if (!o) return null;
  const accept = async () => {
    setBusy(o.id);
    await onAccept(o);
    setBusy(null);
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-char/70 p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label="New online order">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center gap-3 bg-tomato px-5 py-4 text-white">
          <span className="grid h-12 w-12 shrink-0 animate-bounce place-items-center rounded-full bg-white text-2xl">🔔</span>
          <div className="min-w-0 flex-1">
            <p className="text-xl font-extrabold leading-tight">New order received!</p>
            <p className="text-sm text-white/85">Rings until you accept or check it{orders.length > 1 ? ` · ${orders.length} waiting` : ""}</p>
          </div>
          <p className="font-display text-3xl">#{1000 + o.number}</p>
        </div>
        <div className="max-h-[55dvh] overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
            <span className="rounded-full bg-char px-3 py-1 text-white">{o.channel === "QR" ? "Table QR" : "Website / app"}</span>
            <span className="rounded-full bg-char-50 px-3 py-1">{typeLabel(o)}</span>
            {o.scheduledFor && (
              <span className="rounded-full bg-mustard px-3 py-1 text-char">⏰ {new Date(o.scheduledFor).toLocaleString("en-GB", { timeZone: "Asia/Colombo", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true })}</span>
            )}
          </div>
          {(o.customerName || o.customerPhone) && (
            <p className="mt-3 text-lg font-extrabold">
              {o.customerName}
              {o.customerPhone && (
                <a href={`tel:+${o.customerPhone}`} className="ml-2 text-base font-bold text-tomato underline">
                  0{o.customerPhone.slice(2)}
                </a>
              )}
            </p>
          )}
          {o.address && (
            <p className="text-sm text-char-500">
              📍 {o.address}
              {o.zone ? ` (${o.zone})` : ""}
              {o.landmark ? ` · ${o.landmark}` : ""}
            </p>
          )}
          <ul className="mt-3 space-y-1 border-y border-dashed border-char-100 py-3">
            {o.items.map((i) => (
              <li key={i.id} className="text-base">
                <b>{i.quantity}×</b> {i.name}
                {i.sizeName ? ` (${i.sizeName})` : ""}
                {i.summary && <span className="text-sm text-tomato-700"> · {i.summary}</span>}
                {i.note && <span className="text-sm italic text-char-400"> “{i.note}”</span>}
              </li>
            ))}
          </ul>
          {o.note && <p className="mt-2 rounded-xl bg-mustard/25 p-2 text-sm font-bold">Note: {o.note}</p>}
          <div className="mt-3 flex items-baseline justify-between">
            <span className={`text-sm font-bold ${o.paymentStatus === "PAID" ? "text-basil" : "text-char-500"}`}>
              {o.paymentStatus === "PAID" ? "✓ Paid online" : o.type === "DELIVERY" ? "Cash on delivery" : "Pay at the shop"}
            </span>
            <span className="text-3xl font-extrabold text-tomato">{money(o.total)}</span>
          </div>
        </div>
        <div className="space-y-2 border-t border-char-100 p-4">
          <button onClick={accept} disabled={!!busy} className="btn-primary h-16 w-full text-xl">
            {busy ? "Accepting…" : autoPrint ? "✓ Accept & print" : "✓ Accept"}
          </button>
          <p className="text-center text-xs text-char-400">
            {autoPrint ? "Prints the kitchen tickets and the receipt, and sends it to the kitchen screen." : "Sends it to the kitchen screen. Printing is off on this device: it prints on the POS printer."}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onOpenOrders} className="btn-ghost">
              Check / reject
            </button>
            <button onClick={onLater} className="btn-ghost">
              🔕 Remind me in 2 min
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
