import { z } from "zod";
import { fail, handle, ok } from "@/lib/api";
import { staffOrNull, verifyManagerPin } from "@/lib/auth";
import { db } from "@/lib/db";
import { courierName } from "@/lib/delivery";
import { markSection } from "@/lib/kitchen";
import { deleteOrder, orderCode, setOrderStatus, setPlatformPayout, stampPaidVisit } from "@/lib/orders";
import { round2 } from "@/lib/pricing";
import { orderInclude, toTicket } from "@/lib/orderView";

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const s = await staffOrNull();
  if (!s) return fail("Unauthorized", 401);
  const { id } = await params;
  const o = await db.order.findUnique({ where: { id }, include: orderInclude });
  if (!o) return fail("Not found", 404);
  return ok(toTicket(o));
});

const schema = z.object({
  status: z.enum(["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"]).optional(),
  reason: z.string().max(200).optional(),
  riderId: z.string().nullish(),
  approvalPin: z.string().max(8).nullish(),
  pay: z.object({ method: z.enum(["CASH", "CARD", "PAYHERE", "UBER", "PICKME"]), tendered: z.number().nullish() }).optional(),
  // Uber / PickMe booked by hand: the trip's tracking link and what we actually paid the rider
  courier: z.object({ link: z.string().trim().max(300).nullish(), cost: z.number().min(0).max(100000).nullish() }).optional(),
  // Uber / PickMe order: what the app really paid us (null = back to the usual commission %)
  payout: z.number().min(0).max(10_000_000).nullable().optional(),
  // a kitchen section's own part of the order (its own tablet)
  section: z.object({ id: z.string().min(1).max(40), action: z.enum(["start", "ready", "undo"]) }).optional(),
});

export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const s = await staffOrNull();
  if (!s) return fail("Unauthorized", 401);
  const { id } = await params;
  const body = schema.parse(await req.json());

  if (body.status === "CANCELLED" && !["OWNER", "MANAGER"].includes(s.role)) {
    const o = await db.order.findUnique({ where: { id } });
    // cashiers may only reject web orders that haven't been accepted yet
    if (!o) return fail("Not found", 404);
    if (o.status !== "PENDING") {
      const mgr = await verifyManagerPin(body.approvalPin);
      if (!mgr) return fail("Voiding an accepted order needs a manager PIN", 403);
      body.reason = `${body.reason ?? "Void"} (approved by ${mgr.name})`;
    }
  }
  if (s.role === "KITCHEN" && body.status && !["PREPARING", "READY"].includes(body.status)) return fail("Not allowed", 403);
  if (body.section) {
    if (s.role === "RIDER") return fail("Not allowed", 403);
    return ok(await markSection(id, body.section.id, body.section.action, s.sid));
  }
  if (s.role === "RIDER" && body.status && !["OUT_FOR_DELIVERY", "COMPLETED"].includes(body.status)) return fail("Not allowed", 403);

  if (body.courier) {
    if (s.role === "KITCHEN") return fail("Not allowed", 403);
    const o = await db.order.findUnique({ where: { id } });
    if (!o || !o.courier) return fail("This order isn't going by Uber / PickMe", 400);
    // the apps share "Track my ride: https://…": keep just the link
    const pasted = body.courier.link === undefined ? o.courierLink : body.courier.link || null;
    const link = pasted ? (pasted.match(/https:\/\/[^\s<>"']+/i)?.[0] ?? null) : null;
    if (pasted && !link) return fail("Paste the https:// tracking link from the PickMe / Uber app");
    const cost = body.courier.cost === undefined ? o.courierCost : body.courier.cost;
    // "Add to my bill": the customer pays exactly the partner's fare, so the bill follows the real price
    // (unless it was already paid online: then the estimate stays and the difference shows in Delivery & tables)
    const fare = o.courierPay === "BILL" && o.paymentStatus !== "PAID" ? (cost != null && cost > 0 ? round2(cost) : o.courierFee) : null;
    const rebill = fare != null && fare !== o.deliveryFee ? { deliveryFee: fare, total: round2(o.total - o.deliveryFee + fare) } : {};
    await db.$transaction(async (tx) => {
      await tx.order.update({ where: { id }, data: { courierLink: link, courierCost: cost, ...rebill } });
      // delivery paid with the bill: the rider is paid out of the Delivery money
      await tx.sectorEntry.deleteMany({ where: { orderId: id } });
      if (o.courierPay === "BILL" && cost != null && cost > 0)
        await tx.sectorEntry.create({ data: { sector: "DELIVERY", amount: cost, orderId: id, staffId: s.sid, note: `${courierName(o.courier)} rider for order #${orderCode(o.number)}` } });
    });
  }
  if (body.payout !== undefined) {
    if (!["OWNER", "MANAGER", "CASHIER"].includes(s.role)) return fail("Not allowed", 403);
    await setPlatformPayout(id, body.payout); // an OrderError becomes a 400 with its message
  }
  if (body.pay) {
    const o = await db.order.findUnique({ where: { id } });
    if (!o) return fail("Not found", 404);
    const shift = await db.shift.findFirst({ where: { closedAt: null }, orderBy: { openedAt: "desc" } });
    await db.order.update({
      where: { id },
      data: {
        paymentMethod: body.pay.method,
        paymentStatus: "PAID",
        paidAt: new Date(),
        amountTendered: body.pay.tendered ?? null,
        changeGiven: body.pay.tendered != null ? Math.max(0, body.pay.tendered - o.total) : null,
        shiftId: o.shiftId ?? shift?.id ?? null,
        staffId: o.staffId ?? s.sid,
      },
    });
    await stampPaidVisit(id);
  }
  if (body.status) {
    await setOrderStatus(id, body.status, s.sid, { reason: body.reason, riderId: body.status === "OUT_FOR_DELIVERY" ? body.riderId ?? (s.role === "RIDER" ? s.sid : null) : null });
  }
  const o = await db.order.findUnique({ where: { id }, include: orderInclude });
  return ok(o ? toTicket(o) : null);
});

/** Delete an order placed by mistake (owner/manager, or a cashier with a manager PIN) */
export const DELETE = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const s = await staffOrNull(["OWNER", "MANAGER", "CASHIER"]);
  if (!s) return fail("Unauthorized", 401);
  const { id } = await params;
  const body = z.object({ reason: z.string().trim().min(2, "Say why it's being deleted").max(200), approvalPin: z.string().max(8).nullish() }).parse(await req.json());
  let by: { id: string; name: string } | null = null;
  if (["OWNER", "MANAGER"].includes(s.role)) {
    const me = await db.staff.findUnique({ where: { id: s.sid }, select: { id: true, name: true } });
    by = me;
  } else {
    const mgr = await verifyManagerPin(body.approvalPin);
    if (!mgr) return fail("Deleting an order needs a manager PIN", 403);
    const me = await db.staff.findUnique({ where: { id: s.sid }, select: { name: true } });
    by = { id: mgr.id, name: `${me?.name ?? "Cashier"} (approved by ${mgr.name})` };
  }
  if (!by) return fail("Unauthorized", 401);
  await deleteOrder(id, by, body.reason);
  return ok({ deleted: true });
});
