"use client";
import { useEffect, useState } from "react";
import type { usePrinter } from "@/components/staff/printing";
import { elapsed, Keypad, Modal } from "@/components/staff/ui";
import { type ItemRoute, type KitchenSection, sectionState, sectionsIn } from "@/lib/kot";
import type { Ticket } from "@/lib/orderView";
import { money } from "@/lib/pricing";
import { PayModal } from "./PayModal";

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-tomato text-white",
  CONFIRMED: "bg-mustard",
  PREPARING: "bg-orange-300",
  READY: "bg-basil text-white",
  OUT_FOR_DELIVERY: "bg-sky-500 text-white",
};

export function OrdersPanel({
  open, onClose, orders, reload, printer, toast, riders, isManager, onSettle, onAccept, autoPrint, setAutoPrint, sections,
}: {
  onAccept: (o: Ticket) => Promise<boolean>; autoPrint: boolean; setAutoPrint: (on: boolean) => void;
  open: boolean; onClose: () => void; orders: Ticket[]; reload: () => void; printer: ReturnType<typeof usePrinter>; toast: (m: string, bad?: boolean) => void;
  riders: { id: string; name: string }[]; isManager: boolean; onSettle: (o: Ticket, pay: { method: "CASH" | "CARD"; tendered?: number | null }) => Promise<void>;
  /** kitchen sections, to show how far each one has got with an order */
  sections?: KitchenSection[];
}) {
  const [tab, setTab] = useState<"new" | "active" | "unpaid" | "done">("new");
  const [done, setDone] = useState<Ticket[]>([]);
  const [del, setDel] = useState<Ticket | null>(null);
  const [courierFor, setCourierFor] = useState<Ticket | null>(null);
  const [payoutFor, setPayoutFor] = useState<Ticket | null>(null);
  const [now, setNow] = useState(Date.now());
  const [settle, setSettle] = useState<Ticket | null>(null);
  const [cancel, setCancel] = useState<Ticket | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(t);
  }, []);
  const pending = orders.filter((o) => o.status === "PENDING");
  const active = orders.filter((o) => !["PENDING", "COMPLETED", "CANCELLED"].includes(o.status));
  const unpaid = orders.filter((o) => o.paymentStatus === "UNPAID" && o.status !== "PENDING" && !["UBER", "PICKME"].includes(o.channel));
  useEffect(() => {
    if (open && pending.length) setTab("new");
  }, [open, pending.length]);
  const loadDone = async () => {
    const r = await fetch("/api/staff/orders?scope=done");
    if (r.ok) setDone(((await r.json()) as { orders: Ticket[] }).orders);
  };
  useEffect(() => {
    if (open && tab === "done") void loadDone();
  }, [open, tab]);
  const remove = async (o: Ticket, reason: string, pin?: string) => {
    const r = await fetch(`/api/staff/orders/${o.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, approvalPin: pin }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast(j.error ?? "Couldn't delete", true);
    setDel(null);
    toast(`Order #${1000 + o.number} deleted — stock put back`);
    reload();
    void loadDone();
  };

  const act = async (o: Ticket, body: Record<string, unknown>, after?: (t: Ticket) => void) => {
    const r = await fetch(`/api/staff/orders/${o.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) return toast(j.error, true);
    after?.(j);
    reload();
  };

  const list = tab === "new" ? pending : tab === "active" ? active : tab === "unpaid" ? unpaid : done;
  return (
    <>
      <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`}>
        <div className={`absolute inset-0 bg-char/50 transition ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
        <aside className={`absolute right-0 top-0 flex h-full w-full max-w-xl flex-col bg-[#F6F3EE] shadow-2xl transition-transform ${open ? "translate-x-0" : "translate-x-full"}`}>
          <div className="flex items-center justify-between bg-char p-3 text-cream">
            <div className="flex gap-1">
              {([["new", `🔔 New (${pending.length})`], ["active", `🔥 Active (${active.length})`], ["unpaid", `💵 Unpaid (${unpaid.length})`], ["done", "📋 Done today"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-2 text-sm font-bold ${tab === k ? "bg-tomato" : "bg-white/10"}`}>{l}</button>
              ))}
            </div>
            <button onClick={onClose} className="px-2 text-xl">✕</button>
          </div>
          <label className="flex items-center gap-2 border-b border-char-100 bg-white px-3 py-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-tomato" checked={autoPrint} onChange={(e) => setAutoPrint(e.target.checked)} />
            <span>
              <b>Print accepted online orders on this device</b>
              <span className="block text-xs text-char-400">Kitchen tickets + receipt print by themselves. Keep it on only on the tablet with the printers.</span>
            </span>
          </label>
          <PopupAlerts />
          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {list.length === 0 && <p className="p-10 text-center text-char-300">Nothing here.</p>}
            {list.map((o) => (
              <div key={o.id} className="card bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-xl">#{1000 + o.number} <span className={`ml-1 rounded px-2 py-0.5 align-middle font-sans text-xs font-bold ${STATUS_STYLE[o.status] ?? "bg-char-50"}`}>{o.status.replaceAll("_", " ")}</span></p>
                    <p className="text-sm text-char-500">
                      {o.channel} · {o.type.replace("_", "-")}{o.table ? ` · Table ${o.table}` : ""} · {elapsed(o.createdAt, now)} ago
                    </p>
                    {(o.customerName || o.customerPhone) && <p className="text-sm">{o.customerName} {o.customerPhone ? `· 0${o.customerPhone.slice(2)}` : ""}</p>}
                    {o.address && <p className="text-sm text-char-500">📍 {o.address}{o.zone ? ` (${o.zone})` : ""}{o.landmark ? ` — ${o.landmark}` : ""}</p>}
                    {o.courier && (
                      <p className={`mt-1 inline-block rounded-lg px-2 py-1 text-xs font-bold ${o.courier === "PICKME" ? "bg-[#ffd400] text-char" : "bg-char text-white"}`}>
                        🛵 Book {o.courier === "PICKME" ? "PickMe Flash" : "Uber"} · {o.distanceKm} km · {o.courierPay === "RIDER" ? `customer pays the rider (≈${money(o.courierFee)})` : o.courierCost != null ? `fare ${money(o.courierCost)} on the bill` : `≈${money(o.courierFee)} on the bill: type the real fare`}
                        {o.courierLink ? " · link added ✓" : ""}
                      </p>
                    )}
                    {sections && sections.length > 1 && ["CONFIRMED", "PREPARING"].includes(o.status) && (
                      <p className="mt-1 flex flex-wrap gap-1">
                        {sectionsIn(o as Ticket & { routes?: Record<string, ItemRoute[]> }).map((x) => {
                          const st = sectionState(o, x);
                          return (
                            <span key={x} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${st === "ready" ? "bg-basil text-white" : st === "doing" ? "bg-mustard text-char" : "bg-char-50 text-char-500"}`}>
                              {st === "ready" ? "✅" : st === "doing" ? "🔥" : "⏳"} {sections.find((s) => s.id === x)?.name ?? x}
                            </span>
                          );
                        })}
                      </p>
                    )}
                    {o.scheduledFor && <p className="text-sm font-bold text-tomato">⏰ Scheduled {new Date(o.scheduledFor).toLocaleString("en-GB", { timeZone: "Asia/Colombo", weekday: "short", hour: "2-digit", minute: "2-digit" })}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{money(o.total)}</p>
                    {(o.channel === "UBER" || o.channel === "PICKME") && (
                      <p className="text-xs text-char-500">{o.platformPayout != null ? `we got ${money(o.platformPayout)}` : `we get ≈${money(o.total - o.platformFee)}`}</p>
                    )}
                    <p className={`text-xs font-bold ${o.paymentStatus === "PAID" ? "text-basil" : "text-tomato"}`}>{o.paymentMethod} · {o.paymentStatus}</p>
                  </div>
                </div>
                <ul className="mt-2 border-t border-dashed border-char-100 pt-2 text-sm">
                  {o.items.map((i) => (
                    <li key={i.id}>
                      <b>{i.quantity}×</b> {i.name}{i.sizeName ? ` (${i.sizeName})` : ""} {i.summary && <span className="text-tomato-700">— {i.summary}</span>}
                      {i.note && <span className="italic text-char-400"> “{i.note}”</span>}
                    </li>
                  ))}
                </ul>
                {o.note && <p className="mt-1 text-sm italic">Note: {o.note}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {o.status === "PENDING" && (
                    <>
                      <button className="btn-primary" onClick={() => void onAccept(o)}>{autoPrint ? "✓ Accept & print" : "✓ Accept"}</button>
                      <button className="btn-ghost" onClick={() => setCancel(o)}>Reject</button>
                    </>
                  )}
                  {o.status === "CONFIRMED" && <button className="btn-ghost" onClick={() => act(o, { status: "PREPARING" })}>🔥 Preparing</button>}
                  {["CONFIRMED", "PREPARING"].includes(o.status) && <button className="btn-ghost" onClick={() => act(o, { status: "READY" })}>✅ Ready</button>}
                  {o.courier && ["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"].includes(o.status) && (
                    <button className="btn-ghost" onClick={() => setCourierFor(o)}>🔗 {o.courierLink ? "Rider details" : "Add rider link"}</button>
                  )}
                  {o.status === "READY" && o.courier && <button className="btn-dark" onClick={() => act(o, { status: "OUT_FOR_DELIVERY" })}>🏍️ Rider picked up</button>}
                  {o.status === "READY" && o.type === "DELIVERY" && !o.courier && !["UBER", "PICKME"].includes(o.channel) && (
                    <select className="input w-auto" defaultValue="" onChange={(e) => e.target.value && act(o, { status: "OUT_FOR_DELIVERY", riderId: e.target.value })}>
                      <option value="">🛵 Send with…</option>
                      {riders.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  )}
                  {["READY", "OUT_FOR_DELIVERY", "PREPARING", "CONFIRMED"].includes(o.status) && (o.paymentStatus === "PAID" || ["UBER", "PICKME"].includes(o.channel) || o.type === "DELIVERY") && (
                    <button className="btn-dark" onClick={() => act(o, { status: "COMPLETED" })}>Complete</button>
                  )}
                  {o.paymentStatus === "UNPAID" && o.status !== "PENDING" && o.status !== "CANCELLED" && !["UBER", "PICKME"].includes(o.channel) && <button className="btn-primary" onClick={() => setSettle(o)}>💵 Settle {money(o.total)}</button>}
                  {(o.channel === "UBER" || o.channel === "PICKME") && o.status !== "CANCELLED" && (
                    <button className="btn-ghost" onClick={() => setPayoutFor(o)} title={`What ${o.channel === "UBER" ? "Uber" : "PickMe"} paid us for this order`}>💰 {o.platformPayout != null ? "Payout ✓" : "Payout"}</button>
                  )}
                  <button className="btn-ghost" onClick={() => printer.printReceipt(o)}>🧾</button>
                  <button className="btn-ghost" onClick={() => printer.printKot(o)}>KOT</button>
                  {o.status !== "PENDING" && o.status !== "CANCELLED" && o.status !== "COMPLETED" && <button className="btn-ghost text-tomato" onClick={() => setCancel(o)}>Void</button>}
                  {tab === "done" && <span className={`self-center rounded px-2 py-1 text-xs font-bold ${o.status === "CANCELLED" ? "bg-tomato/10 text-tomato" : "bg-basil/10 text-basil"}`}>{o.status}</span>}
                  {o.status !== "PENDING" && <button className="btn-ghost text-tomato" onClick={() => setDel(o)} title="Delete an order placed by mistake">🗑 Delete</button>}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
      {settle && (
        <PayModal
          title={`Settle #${1000 + settle.number}`}
          total={settle.total}
          onClose={() => setSettle(null)}
          onPay={async (p) => {
            await onSettle(settle, p);
            setSettle(null);
          }}
        />
      )}
      {del && <DeleteModal order={del} isManager={isManager} onClose={() => setDel(null)} onConfirm={(reason, pin) => remove(del, reason, pin)} />}
      {courierFor && (
        <CourierModal
          order={courierFor}
          onClose={() => setCourierFor(null)}
          onSave={(c) => act(courierFor, { courier: c }, () => { setCourierFor(null); toast("Saved — the customer can follow the rider"); })}
        />
      )}
      {payoutFor && (
        <PayoutModal
          order={payoutFor}
          onClose={() => setPayoutFor(null)}
          onSave={(payout) => act(payoutFor, { payout }, () => { setPayoutFor(null); toast(payout == null ? "Back to the usual commission" : `Saved: we got ${money(payout)}`); })}
        />
      )}
      {cancel && <CancelModal order={cancel} isManager={isManager} onClose={() => setCancel(null)} onConfirm={(reason, pin) => act(cancel, { status: "CANCELLED", reason, approvalPin: pin }, () => { setCancel(null); toast("Order cancelled — stock returned"); })} />}
    </>
  );
}

function CancelModal({ order, isManager, onClose, onConfirm }: { order: Ticket; isManager: boolean; onClose: () => void; onConfirm: (reason: string, pin?: string) => void }) {
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");
  const needPin = !isManager && order.status !== "PENDING";
  return (
    <Modal open onClose={onClose} title={order.status === "PENDING" ? `Reject #${1000 + order.number}` : `Void #${1000 + order.number}`}>
      <div className="mb-3 flex flex-wrap gap-2">
        {["Out of stock", "Too busy", "Customer cancelled", "Wrong order", "Outside delivery area"].map((r) => (
          <button key={r} onClick={() => setReason(r)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${reason === r ? "bg-char text-cream" : "bg-char-50"}`}>{r}</button>
        ))}
      </div>
      <input className="input" placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      {needPin && (
        <div className="mt-3">
          <p className="label">Manager PIN</p>
          <Keypad value={pin} onChange={setPin} masked max={6} />
        </div>
      )}
      <button disabled={!reason || (needPin && pin.length < 4)} onClick={() => onConfirm(reason, pin || undefined)} className="btn-primary mt-4 w-full">Confirm</button>
    </Modal>
  );
}

function DeleteModal({ order, isManager, onClose, onConfirm }: { order: Ticket; isManager: boolean; onClose: () => void; onConfirm: (reason: string, pin?: string) => void }) {
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title={`Delete #${1000 + order.number}?`}>
      <p className="rounded-xl bg-tomato/10 p-3 text-sm">
        For orders placed <b>by mistake</b>. The order is removed from sales, its stock is put back, and any points, stamp or free item it used or earned is undone. The owner sees a note of who deleted it.
      </p>
      <div className="my-3 flex flex-wrap gap-2">
        {["Entered by mistake", "Duplicate order", "Test order", "Wrong customer"].map((r) => (
          <button key={r} onClick={() => setReason(r)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${reason === r ? "bg-char text-cream" : "bg-char-50"}`}>{r}</button>
        ))}
      </div>
      <input className="input" placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      {!isManager && (
        <div className="mt-3">
          <p className="label">Manager PIN</p>
          <Keypad value={pin} onChange={setPin} masked max={6} />
        </div>
      )}
      <button
        disabled={reason.trim().length < 2 || (!isManager && pin.length < 4) || busy}
        onClick={async () => {
          setBusy(true);
          await onConfirm(reason, pin || undefined);
          setBusy(false);
        }}
        className="btn mt-4 w-full bg-tomato text-white"
      >
        {busy ? "Deleting…" : `Delete order (${money(order.total)})`}
      </button>
    </Modal>
  );
}

/** Uber's own link: opens the Uber app (or m.uber.com) with the drop-off filled in; pick the parcel / Connect option there */
function uberLink(o: Ticket) {
  const q = new URLSearchParams({ action: "setPickup", pickup: "my_location" });
  if (o.lat != null && o.lng != null) {
    q.set("dropoff[latitude]", String(o.lat));
    q.set("dropoff[longitude]", String(o.lng));
  }
  q.set("dropoff[nickname]", `${o.customerName ?? "Customer"} #${1000 + o.number}`);
  if (o.address) q.set("dropoff[formatted_address]", o.address);
  return `https://m.uber.com/ul/?${q.toString()}`;
}

function CourierModal({ order, onClose, onSave }: { order: Ticket; onClose: () => void; onSave: (c: { link: string | null; cost?: number | null }) => void }) {
  const [link, setLink] = useState(order.courierLink ?? "");
  const [cost, setCost] = useState(order.courierCost != null ? String(order.courierCost) : "");
  const name = order.courier === "PICKME" ? "PickMe Flash" : "Uber";
  const bill = order.courierPay === "BILL";
  const paid = order.paymentStatus === "PAID";
  const details = [`Hungry Bar order #${1000 + order.number}`, order.customerName, order.customerPhone ? `0${order.customerPhone.slice(2)}` : null, order.address, order.landmark, order.lat && order.lng ? `https://maps.google.com/?q=${order.lat},${order.lng}` : null, bill ? null : "Delivery fare: paid by the customer to the rider"].filter(Boolean).join("\n");
  return (
    <Modal open onClose={onClose} title={`${name} rider · #${1000 + order.number}`}>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Book a {name} {order.courier === "UBER" ? "parcel (Uber Connect)" : "delivery"} to the address below{bill ? "" : ", with the customer paying the rider"}.</li>
        <li>Paste the trip&apos;s share/tracking link here so the customer can follow the rider.</li>
        {bill && <li>Type the fare the app charged: {paid ? "the customer already paid online, so their bill stays as it is" : "the customer's bill changes to exactly that"}.</li>}
        <li>When the rider leaves with the food, tap <b>Rider picked up</b>.</li>
      </ol>
      <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-char-50 p-3 text-sm">{details}</pre>
      <div className="mt-2 flex flex-wrap gap-2">
        <button className="btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(details)}>📋 Copy details</button>
        {order.courier === "UBER" && (
          <a className="btn-dark btn-sm" href={uberLink(order)} target="_blank" rel="noreferrer">Open Uber with this drop-off</a>
        )}
        {order.lat != null && order.lng != null && (
          <a className="btn-ghost btn-sm" href={`https://maps.google.com/?q=${order.lat},${order.lng}`} target="_blank" rel="noreferrer">📍 Map pin</a>
        )}
      </div>
      <label className="label mt-3">Tracking link or trip ID</label>
      <input className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" inputMode="url" />
      {bill && (
        <>
          <label className="label mt-3">Fare the {name} app charged (Rs) · estimate was {money(order.courierFee)}</label>
          <input className="input" value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder={String(order.courierFee)} />
          {!paid && cost && Number(cost) !== order.deliveryFee && <p className="mt-1 text-xs font-bold text-char-500">The customer&apos;s total becomes {money(order.total - order.deliveryFee + Number(cost))}.</p>}
        </>
      )}
      <button onClick={() => onSave({ link: link.trim() || null, ...(bill ? { cost: cost ? Number(cost) : null } : {}) })} className="btn-primary mt-4 w-full">Save</button>
    </Modal>
  );
}

/** Uber / PickMe order taken on their tablet: what the app says we get, after its cut and any promotion we pay for */
function PayoutModal({ order, onClose, onSave }: { order: Ticket; onClose: () => void; onSave: (payout: number | null) => void }) {
  const app = order.channel === "UBER" ? "Uber" : "PickMe";
  const [v, setV] = useState(order.platformPayout != null ? String(order.platformPayout) : "");
  const n = v.trim() ? Number(v) : null;
  const kept = n != null ? order.total - n : order.platformFee;
  return (
    <Modal open onClose={onClose} title={`${app} payout · #${1000 + order.number}${order.externalRef ? ` (${order.externalRef})` : ""}`}>
      <p className="text-sm">Order total on {app}: <b>{money(order.total)}</b>. Type what {app} pays us for it (the payout or &ldquo;your earnings&rdquo; on their tablet or statement, after their cut and any promotion or marketing they charged).</p>
      <label className="label mt-3">We get (Rs)</label>
      <input className="input text-lg" autoFocus inputMode="decimal" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.]/g, ""))} placeholder={String(Math.round(order.total - order.platformFee))} />
      <p className={`mt-2 text-sm font-bold ${n != null && n > order.total ? "text-tomato" : "text-char-500"}`}>
        {n != null && n > order.total ? "That's more than the order total" : `${app} keeps ${money(kept)} (${order.total ? Math.round((kept / order.total) * 100) : 0}%)`}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {order.platformPayout != null ? <button className="btn-ghost" onClick={() => onSave(null)}>Clear</button> : <span />}
        <button className="btn-primary" disabled={n == null || n > order.total} onClick={() => onSave(n)}>Save</button>
      </div>
    </Modal>
  );
}

/** One tap to let this tablet show a pop-up for new orders while the POS isn't on screen */
function PopupAlerts() {
  const [perm, setPerm] = useState<string>("unsupported");
  useEffect(() => setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission), []);
  if (perm === "unsupported" || perm === "granted") return null;
  return (
    <div className="flex items-center gap-2 border-b border-char-100 bg-white px-3 py-2 text-sm">
      <span className="min-w-0 flex-1">
        <b>🔔 Pop-up alert when the POS isn't on screen</b>
        <span className="block text-xs text-char-400">{perm === "denied" ? "Blocked: allow notifications for hungrybar.lk in Chrome's site settings." : "Rings and shows the order even when another app is open."}</span>
      </span>
      {perm === "default" && (
        <button onClick={() => void Notification.requestPermission().then(setPerm)} className="btn-primary h-9 shrink-0 px-3 text-xs">
          Turn on
        </button>
      )}
    </div>
  );
}
