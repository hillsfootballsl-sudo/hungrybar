import { Suspense } from "react";
import { CartSheet } from "@/components/store/CartPanel";
import { Footer, Header, MobileNav, Toast } from "@/components/store/Chrome";
import { ComboModal } from "@/components/store/ComboModal";
import { BuildModal } from "@/components/store/BuildModal";
import { CustomiseModal } from "@/components/store/CustomiseModal";
import { InstallBanner } from "@/components/store/Install";
import { LocationModal } from "@/components/store/LocationModal";
import { LoginSheet } from "@/components/store/LoginSheet";
import { NavProgress } from "@/components/store/NavProgress";
import { NutritionSheet } from "@/components/store/Nutrition";
import { OffersPrompt } from "@/components/store/OffersPush";
import { RatePrompt } from "@/components/store/Review";
import { StoreProvider } from "@/components/store/StoreProvider";
import { loadCatalog } from "@/lib/catalog";
import { db } from "@/lib/db";
import { vapidKeys } from "@/lib/env";
import { payhereConfigured } from "@/lib/payhere";
import { memo } from "@/lib/memo";
import { courierPrice } from "@/lib/delivery";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  // the same for every visitor: kept in memory for 20 s so pages don't wait for the database
  const [catalog, s, zones] = await memo("store-layout", 20_000, () =>
    Promise.all([loadCatalog(), getAllSettings(), db.deliveryZone.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } })]),
  );
  // the cheapest Uber / PickMe Flash estimate for an area, from its distance (the exact one needs the customer's pin)
  const partnerFrom = (km: number | null) => {
    const on = s.delivery.couriers.filter((c) => c.enabled);
    if (km == null || km <= 0 || km > s.delivery.maxKm || !on.length) return null;
    return Math.min(...on.map((c) => courierPrice(c, km, s.delivery)));
  };
  return (
    <StoreProvider
      catalog={catalog}
      config={{
        shop: s.shop,
        hours: s.hours,
        rewards: s.rewards,
        zones: zones.map((z) => ({ id: z.id, name: z.name, fee: z.fee, eta: z.etaMinutes, partner: partnerFrom(z.km) })),
        payhere: payhereConfigured(),
        vapidKey: vapidKeys()?.publicKey ?? null,
        accepting: s.orders.acceptingOnline,
        prepMinutes: s.orders.prepMinutes,
        charity: { enabled: s.charity.enabled, name: s.charity.name },
        ownRiders: s.delivery.ownRiders,
      }}
    >
      <Suspense>
        <NavProgress />
      </Suspense>
      <Header />
      <main className="min-h-[60vh]">{children}</main>
      <Footer />
      <MobileNav />
      <CartSheet />
      <CustomiseModal />
      <BuildModal />
      <ComboModal />
      <NutritionSheet />
      {/* after the builders so "Delivery or pickup?" opens on top of them */}
      <LocationModal />
      <LoginSheet />
      <InstallBanner />
      <OffersPrompt />
      <RatePrompt />
      <Toast />
    </StoreProvider>
  );
}
