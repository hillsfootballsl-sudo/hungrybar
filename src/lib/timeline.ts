// Customer-facing order timeline (like a delivery app): which steps an order goes through, when each happened,
// and which one is happening now. Pure, so the tracking page can rebuild it on every refresh.

export interface TrackOrder {
  status: string;
  type: string; // DELIVERY | TAKEAWAY | DINE_IN
  courier: string | null; // PICKME | UBER | null (our rider)
  createdAt: string;
  confirmedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  pickedUpAt: string | null;
  completedAt: string | null;
}

export interface Step {
  key: string;
  title: string;
  sub: string;
  icon: string;
  at: string | null;
  state: "done" | "now" | "next";
}

// index of the current step for each status (placed=0, accepted=1, preparing=2, ready=3, picked up=4, on the way=5)
const NOW: Record<string, number> = { PENDING: 1, CONFIRMED: 2, PREPARING: 2, READY: 3, OUT_FOR_DELIVERY: 5 };

export function courierLabel(c: string | null) {
  return c === "PICKME" ? "PickMe Flash" : c === "UBER" ? "Uber" : null;
}

export function timeline(o: TrackOrder): Step[] {
  const rider = courierLabel(o.courier);
  const delivery = o.type === "DELIVERY";
  const dineIn = o.type === "DINE_IN";
  const steps: Omit<Step, "state">[] = [
    { key: "placed", title: "Order placed", sub: "We've got it", icon: "🧾", at: o.createdAt },
    { key: "accepted", title: "Order accepted", sub: "Hungry Bar confirmed your order", icon: "👍", at: o.confirmedAt },
    { key: "preparing", title: "Preparing", sub: "Hand-tossed and in the oven", icon: "🔥", at: o.preparingAt },
    delivery
      ? { key: "ready", title: "Order ready", sub: rider ? `Boxed and hot, waiting for the ${rider} rider` : "Boxed and hot, waiting for our rider", icon: "📦", at: o.readyAt }
      : dineIn
        ? { key: "ready", title: "Ready", sub: "Coming to your table", icon: "🍽️", at: o.readyAt }
        : { key: "ready", title: "Ready to pick up", sub: "Come and collect it at the counter", icon: "🛍️", at: o.readyAt },
  ];
  if (delivery) {
    steps.push({ key: "pickedup", title: "Rider picked up", sub: rider ? `Your ${rider} rider has your order` : "Our rider has your order", icon: "🏍️", at: o.pickedUpAt });
    steps.push({ key: "ontheway", title: "On the way", sub: "Heading to you now", icon: "🛵", at: o.pickedUpAt });
  }
  steps.push(
    delivery
      ? { key: "done", title: "Delivered", sub: "Enjoy your meal!", icon: "🍕", at: o.completedAt }
      : dineIn
        ? { key: "done", title: "Enjoy!", sub: "Thanks for dining with us", icon: "🍕", at: o.completedAt }
        : { key: "done", title: "Picked up", sub: "Enjoy your meal!", icon: "🍕", at: o.completedAt },
  );

  // the step happening right now; everything before it is done
  const now = o.status === "COMPLETED" ? steps.length : (NOW[o.status] ?? 1);
  return steps.map((s, i) => ({ ...s, state: i < now ? "done" : i === now ? "now" : "next", at: i <= now ? s.at : null }));
}

/** Headline for the top of the tracking page */
export function headline(steps: Step[], cancelled: boolean) {
  if (cancelled) return null;
  const now = steps.find((s) => s.state === "now");
  if (now) return now;
  return steps[steps.length - 1];
}
