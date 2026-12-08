import { fail, handle, ok } from "@/lib/api";
import { getCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { setOrderStatus } from "@/lib/orders";

/** "I got my order": the customer confirms an Uber / PickMe delivery arrived (our own riders mark theirs in the rider app) */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const o = await db.order.findUnique({ where: { id }, select: { status: true, customerId: true, courier: true } });
  if (!o) return fail("Order not found", 404);
  const c = await getCustomer();
  if (!o.customerId || c?.id !== o.customerId) return fail("Log in with the number you ordered with", 403);
  if (!o.courier) return fail("Our rider will mark it delivered");
  if (o.status === "COMPLETED") return ok({ done: true });
  if (o.status !== "OUT_FOR_DELIVERY") return fail("Your order isn't on the way yet");
  await setOrderStatus(id, "COMPLETED", null);
  return ok({ done: true });
});
