import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { MenuBoard } from "@/components/tv/MenuBoard";
import { PizzaBoard } from "@/components/tv/PizzaBoard";
import { PromoBoard } from "@/components/tv/PromoBoard";
import { tvData } from "@/lib/tv";

// The three TVs above the counter: /tv/1 pizzas · /tv/2 deals & promos (animated) · /tv/3 subs, juices & more.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV menu", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#1B1B1B" };

export default async function TvScreen({ params, searchParams }: { params: Promise<{ n: string }>; searchParams: Promise<{ slide?: string; hold?: string }> }) {
  const [{ n }, sp] = await Promise.all([params, searchParams]);
  if (!["1", "2", "3"].includes(n)) notFound();
  const data = await tvData();
  if (n === "1") return <PizzaBoard data={data} />;
  if (n === "3") return <MenuBoard data={data} />;
  // ?slide=2 starts on that slide; ?hold=1 stays on it (for a still picture, or one fixed promo)
  return <PromoBoard data={data} start={Math.max(0, Number(sp.slide) || 0)} hold={sp.hold === "1"} />;
}
