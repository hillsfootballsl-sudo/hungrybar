import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TrackClient } from "@/components/store/TrackClient";
import { loadTrack } from "@/lib/track";

export const metadata = { title: "Track order" };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await loadTrack(id);
  if (!t) notFound();
  return (
    <Suspense>
      <TrackClient initial={t} />
    </Suspense>
  );
}
