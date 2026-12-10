// Kitchen sections on their own screens. Each section (Pizza, Subs, Bar, Main) starts and readies
// its own part of an order; the order moves to "Preparing" with the first start and to "Ready"
// when every section with something to make has finished.
import { db } from "./db";
import { type KitchenSettings, type KotRouting, kitchenSections, routeItems, sectionsOf } from "./kot";
import { OrderError, setOrderStatus } from "./orders";
import { orderInclude, toTicket, type Ticket } from "./orderView";
import { getKitchenSettings, loadKotRouting } from "./settings";

// screens poll every few seconds: keep the menu routing for a little while
let cache: { at: number; k: KitchenSettings; r: KotRouting } | null = null;
export async function kitchenRouting() {
  if (cache && Date.now() - cache.at < 30_000) return cache;
  const [k, r] = await Promise.all([getKitchenSettings(), loadKotRouting()]);
  cache = { at: Date.now(), k, r };
  return cache;
}

/** Orders as the kitchen screens and the POS see them: with where each item is made */
export async function withRoutes(tickets: Ticket[]) {
  const { k, r } = await kitchenRouting();
  return { sections: kitchenSections(k), orders: tickets.map((t) => ({ ...t, routes: routeItems(t.items, k, r) })) };
}

export type KitchenStepAction = "start" | "ready" | "undo";

export async function markSection(orderId: string, section: string, action: KitchenStepAction, staffId: string) {
  const o = await db.order.findUnique({ where: { id: orderId }, include: orderInclude });
  if (!o) throw new OrderError("Order not found");
  if (!["CONFIRMED", "PREPARING", "READY"].includes(o.status)) throw new OrderError("This order isn't in the kitchen any more");
  const { k, r } = await kitchenRouting();
  const secs = sectionsOf(routeItems(toTicket(o).items, k, r));
  if (!secs.includes(section)) throw new OrderError("Nothing in this order is made in this section");
  if (action === "undo" && o.status === "READY") throw new OrderError("The whole order is already ready. Ask the counter to change it");

  const now = new Date().toISOString();
  // one statement, so two tablets tapping at the same moment can't overwrite each other
  const rows =
    action === "undo"
      ? await db.$queryRaw<{ kitchen: Record<string, { start?: string; ready?: string }> }[]>`
          UPDATE "Order" SET kitchen = jsonb_set(kitchen, ARRAY[${section}::text],
            CASE WHEN kitchen->(${section}::text)->>'ready' IS NOT NULL THEN (kitchen->(${section}::text)) - 'ready' ELSE '{}'::jsonb END, true)
          WHERE id = ${orderId}::text RETURNING kitchen`
      : await db.$queryRaw<{ kitchen: Record<string, { start?: string; ready?: string }> }[]>`
          UPDATE "Order" SET kitchen = jsonb_set(kitchen, ARRAY[${section}::text],
            jsonb_build_object('start', COALESCE(kitchen->(${section}::text)->>'start', ${now}::text))
              || CASE WHEN ${action}::text = 'ready' THEN jsonb_build_object('ready', ${now}::text) ELSE '{}'::jsonb END, true)
          WHERE id = ${orderId}::text RETURNING kitchen`;
  const kitchen = rows[0]?.kitchen ?? {};

  if (action === "start" && o.status === "CONFIRMED") await setOrderStatus(orderId, "PREPARING", staffId);
  if (action === "ready") {
    const allDone = secs.every((x) => kitchen[x]?.ready);
    if (allDone && o.status !== "READY") {
      if (o.status === "CONFIRMED") await setOrderStatus(orderId, "PREPARING", staffId);
      await setOrderStatus(orderId, "READY", staffId);
    } else if (o.status === "CONFIRMED") await setOrderStatus(orderId, "PREPARING", staffId);
  }
  const fresh = await db.order.findUnique({ where: { id: orderId }, include: orderInclude });
  return fresh ? toTicket(fresh) : null;
}
