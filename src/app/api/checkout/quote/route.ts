import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { getCustomer } from "@/lib/auth";
import { quoteOrder } from "@/lib/orders";
import { linesSchema } from "@/lib/schemas";

export const POST = handle(async (req: Request) => {
  const body = z
    .object({
      lines: linesSchema,
      type: z.enum(["DELIVERY", "TAKEAWAY", "DINE_IN"]),
      zoneId: z.string().nullish(),
      promoCode: z.string().max(30).nullish(),
      courier: z.enum(["PICKME", "UBER"]).nullish(),
      courierPay: z.enum(["RIDER", "BILL"]).nullish(),
      lat: z.number().min(-90).max(90).nullish(),
      lng: z.number().min(-180).max(180).nullish(),
    })
    .parse(await req.json());
  const customer = await getCustomer();
  const delivery = body.type === "DELIVERY";
  const q = await quoteOrder({
    channel: "WEB",
    type: body.type,
    lines: body.lines,
    zoneId: delivery ? body.zoneId || null : null,
    promoCode: body.promoCode,
    customerId: customer?.id,
    courier: delivery ? body.courier : null,
    courierPay: delivery ? body.courierPay : null,
    lat: body.lat,
    lng: body.lng,
  });
  return ok({
    subtotal: q.subtotal,
    promoDiscount: q.promoDiscount,
    promoError: q.promoError,
    discount: q.discount,
    deliveryFee: q.deliveryFee,
    total: q.total,
    pointsNeeded: q.pointsNeeded,
    pointsBalance: q.pointsBalance,
    pointsEarnable: q.pointsEarnable,
    comebackDiscount: q.comebackDiscount,
    comeback: q.comeback,
    stampEarnable: q.stampEarnable,
    delivery: q.delivery,
  });
});
