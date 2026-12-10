import { fail, handle, ok } from "@/lib/api";
import { staffOrNull } from "@/lib/auth";
import { db } from "@/lib/db";
import { withRoutes } from "@/lib/kitchen";
import { orderInclude, toTicket } from "@/lib/orderView";

// Active orders for POS / kitchen / rider screens (polled every few seconds)
export const GET = handle(async (req: Request) => {
  const s = await staffOrNull();
  if (!s) return fail("Unauthorized", 401);
  const url = new URL(req.url);
  const scope = url.searchParams.get("scope") || "active";
  const since = new Date(Date.now() - 18 * 3600_000);
  const where =
    scope === "kitchen"
      ? { status: { in: ["CONFIRMED", "PREPARING", "READY"] as const } }
      : scope === "rider"
        ? { type: "DELIVERY" as const, courier: null, channel: { in: ["WEB", "POS"] as ("WEB" | "POS")[] }, status: { in: ["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] as const } }
        : scope === "recent"
          ? { createdAt: { gte: since } }
          : scope === "done"
            ? { createdAt: { gte: since }, status: { in: ["COMPLETED", "CANCELLED"] as const } }
          : { OR: [{ status: { in: ["PENDING", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] as const } }, { paymentStatus: "UNPAID" as const, status: { not: "CANCELLED" as const }, createdAt: { gte: since } }] };
  const orders = await db.order.findMany({ where: where as never, include: orderInclude, orderBy: { createdAt: scope === "done" ? "desc" : "asc" }, take: 150 });
  // kitchen screens and the POS also get where each item is made, for the per-section views
  if (scope === "kitchen" || scope === "active") return ok({ ...(await withRoutes(orders.map(toTicket))), now: new Date().toISOString() });
  return ok({ orders: orders.map(toTicket), now: new Date().toISOString() });
});
