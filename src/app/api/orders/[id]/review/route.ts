import { z } from "zod";
import { fail, handle, ok } from "@/lib/api";
import { getCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { orderCode } from "@/lib/orders";
import { ALL_TAGS } from "@/lib/reviewTags";

const schema = z.object({
  rating: z.number().int().min(1, "Tap the stars to rate").max(5),
  tags: z.array(z.string().max(30)).max(12).default([]),
  comment: z.string().trim().max(500).nullish(),
});

/** One review per completed order, by the customer who placed it (or anyone with the link, for guest/table orders) */
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const b = schema.parse(await req.json());
  const o = await db.order.findUnique({ where: { id }, select: { id: true, number: true, status: true, customerId: true, customerName: true, review: { select: { id: true } } } });
  if (!o) return fail("Order not found", 404);
  if (o.status !== "COMPLETED") return fail("You can rate your order once it's completed");
  if (o.review) return fail("You've already rated this order. Thank you!");
  if (o.customerId) {
    const c = await getCustomer();
    if (c?.id !== o.customerId) return fail("Log in with the number you ordered with to rate this order", 403);
  }
  const tags = b.tags.filter((t) => ALL_TAGS.includes(t));
  try {
    await db.review.create({ data: { orderId: o.id, customerId: o.customerId, rating: b.rating, tags, comment: b.comment || null } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return fail("You've already rated this order. Thank you!");
    throw e;
  }
  if (b.rating <= 3)
    await db.notification.create({
      data: {
        type: "REVIEW",
        title: `${"★".repeat(b.rating)}${"☆".repeat(5 - b.rating)} review on order #${orderCode(o.number)}`,
        body: [o.customerName, tags.join(", "), b.comment].filter(Boolean).join(" · ").slice(0, 300),
        link: "/admin/reviews",
      },
    });
  return ok({ saved: true });
});
