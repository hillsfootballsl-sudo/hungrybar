"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type PrintConfig, usePrinter } from "@/components/staff/printing";
import { useToasts } from "@/components/staff/ui";
import type { Ticket } from "@/lib/orderView";

export function OrderActions({ ticket, print }: { ticket: Ticket; print: PrintConfig }) {
  const router = useRouter();
  const { toast, view } = useToasts();
  const printer = usePrinter(print, toast);
  const [reason, setReason] = useState("");
  const [delReason, setDelReason] = useState("");
  const [link, setLink] = useState(ticket.courierLink ?? "");
  const [cost, setCost] = useState(ticket.courierCost != null ? String(ticket.courierCost) : "");
  const [payout, setPayout] = useState(ticket.platformPayout != null ? String(ticket.platformPayout) : "");
  const app = ticket.channel === "UBER" ? "Uber" : ticket.channel === "PICKME" ? "PickMe" : null;
  const act = async (body: Record<string, unknown>) => {
    const r = await fetch(`/api/staff/orders/${ticket.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) return toast(j.error, true);
    toast("Updated");
    router.refresh();
  };
  const next: Record<string, string[]> = {
    PENDING: ["CONFIRMED"],
    CONFIRMED: ["PREPARING", "READY", "COMPLETED"],
    PREPARING: ["READY", "COMPLETED"],
    READY: ticket.type === "DELIVERY" && !["UBER", "PICKME"].includes(ticket.channel) ? ["OUT_FOR_DELIVERY", "COMPLETED"] : ["COMPLETED"],
    OUT_FOR_DELIVERY: ["COMPLETED"],
  };
  return (
    <div className="card space-y-3 p-4">
      {view}
      <p className="font-bold">Actions</p>
      <div className="flex flex-wrap gap-2">
        {(next[ticket.status] ?? []).map((s) => (
          <button key={s} className="btn-dark btn-sm" onClick={() => act({ status: s })}>→ {s === "OUT_FOR_DELIVERY" ? "RIDER PICKED UP" : s === "COMPLETED" && ticket.type === "DELIVERY" ? "DELIVERED" : s.replaceAll("_", " ")}</button>
        ))}
        {ticket.paymentStatus === "UNPAID" && ticket.status !== "CANCELLED" && (
          <>
            <button className="btn-primary btn-sm" onClick={() => act({ pay: { method: "CASH" } })}>Mark paid (cash)</button>
            <button className="btn-ghost btn-sm" onClick={() => act({ pay: { method: "CARD" } })}>Mark paid (card)</button>
          </>
        )}
        <button className="btn-ghost btn-sm" onClick={() => printer.printReceipt(ticket)}>🧾 Print receipt</button>
        <button className="btn-ghost btn-sm" onClick={() => printer.printKot(ticket)}>Kitchen ticket</button>
      </div>
      {ticket.courier && (
        <div className="space-y-2 border-t border-char-100 pt-3">
          <p className="text-sm font-bold">
            🛵 {ticket.courier === "PICKME" ? "PickMe Flash" : "Uber"} · {ticket.distanceKm} km · {ticket.courierPay === "RIDER" ? `customer pays the rider ≈ Rs. ${ticket.courierFee}` : `on the bill (estimate Rs. ${ticket.courierFee}), we pay the rider`}
          </p>
          <input className="input" placeholder="Tracking link or trip ID from the app" value={link} onChange={(e) => setLink(e.target.value)} />
          {ticket.courierPay === "BILL" && (
            <input className="input" inputMode="decimal" placeholder={`The fare the app charged (estimate Rs. ${ticket.courierFee})`} value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))} />
          )}
          <button className="btn-ghost btn-sm" onClick={() => act({ courier: { link: link.trim() || null, ...(ticket.courierPay === "BILL" ? { cost: cost ? Number(cost) : null } : {}) } })}>
            Save rider details
          </button>
          {ticket.courierPay === "BILL" && (
            <p className="text-xs text-char-500">{ticket.paymentStatus === "PAID" ? "Already paid, so the customer's bill stays as it is." : "The customer's bill changes to exactly the fare you type."}</p>
          )}
          {ticket.courierPay === "BILL" && ticket.courierCost != null && Math.round(ticket.courierCost) !== Math.round(ticket.deliveryFee) && (
            <p className={`text-xs font-bold ${ticket.courierCost > ticket.deliveryFee ? "text-tomato" : "text-basil"}`}>
              Customer paid Rs. {ticket.deliveryFee} for delivery · the fare was Rs. {ticket.courierCost} · {ticket.courierCost > ticket.deliveryFee ? `we covered Rs. ${Math.round(ticket.courierCost - ticket.deliveryFee)}` : `Rs. ${Math.round(ticket.deliveryFee - ticket.courierCost)} to give back`}
            </p>
          )}
        </div>
      )}
      {app && ticket.status !== "CANCELLED" && (
        <div className="space-y-2 border-t border-char-100 pt-3">
          <p className="text-sm font-bold">💰 What {app} paid us · total on {app} Rs. {ticket.total}</p>
          <div className="flex gap-2">
            <input className="input" inputMode="decimal" placeholder={`≈ Rs. ${Math.round(ticket.total - ticket.platformFee)} (usual commission)`} value={payout} onChange={(e) => setPayout(e.target.value.replace(/[^\d.]/g, ""))} />
            <button className="btn-ghost btn-sm" onClick={() => act({ payout: payout.trim() ? Number(payout) : null })}>Save</button>
          </div>
          <p className="text-xs text-char-500">{app} keeps Rs. {Math.round(ticket.platformFee)} ({ticket.total ? Math.round((ticket.platformFee / ticket.total) * 100) : 0}%){ticket.platformPayout != null ? " · real payout ✓" : " · usual commission until you type the payout"}</p>
        </div>
      )}
      {ticket.status !== "CANCELLED" && (
        <div className="flex gap-2 border-t border-char-100 pt-3">
          <input className="input" placeholder="Cancel reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button disabled={!reason} className="btn-ghost btn-sm text-tomato" onClick={() => confirm("Cancel this order? Stock will be returned.") && act({ status: "CANCELLED", reason })}>Cancel order</button>
        </div>
      )}
      <details className="border-t border-char-100 pt-3">
        <summary className="cursor-pointer text-sm font-bold text-tomato">Delete this order (placed by mistake)</summary>
        <p className="mt-2 text-xs text-char-500">Removes it from sales and puts its stock back. Points, stamps and free items it used or earned are undone. A note of the deletion is kept in notifications.</p>
        <div className="mt-2 flex gap-2">
          <input className="input" placeholder="Why? e.g. Entered by mistake" value={delReason} onChange={(e) => setDelReason(e.target.value)} />
          <button
            disabled={delReason.trim().length < 2}
            className="btn btn-sm bg-tomato text-white"
            onClick={async () => {
              if (!confirm(`Delete order #${1000 + ticket.number} for good?`)) return;
              const r = await fetch(`/api/staff/orders/${ticket.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: delReason }) });
              const j = await r.json().catch(() => ({}));
              if (!r.ok) return toast(j.error ?? "Couldn't delete", true);
              router.push("/admin/orders?deleted=1");
              router.refresh();
            }}
          >
            Delete
          </button>
        </div>
      </details>
      <p className="text-xs text-char-400">Printing here uses the browser print dialog unless a printer is connected on this device.</p>
    </div>
  );
}
