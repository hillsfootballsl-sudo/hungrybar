import { HeroCarousel } from "@/components/store/Hero";
import { AppBand, ExploreMenu, Favourites, GoodStuffStrip, Rail, RewardsBand } from "@/components/store/HomeSections";
import { StampMini } from "@/components/store/StampCard";
import { db } from "@/lib/db";
import { memo } from "@/lib/memo";

export default async function Home() {
  const banners = await memo("banners", 20_000, () => db.banner.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }));
  return (
    <div className="doodles pb-6">
      <HeroCarousel banners={banners.map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle, image: b.imageId ? `/media/${b.imageId}` : null, link: b.link, cta: b.cta, theme: b.theme }))} />
      <GoodStuffStrip />
      <div className="mx-auto max-w-xl px-4 empty:hidden lg:max-w-3xl">
        <StampMini />
      </div>
      <ExploreMenu />
      <Rail title="Hungry Deals" kind="COMBO" href="/menu?c=deals" />
      <Favourites />
      <Rail title="Our Bestsellers" kind="BEST" href="/menu" />
      <RewardsBand />
      <AppBand />
    </div>
  );
}
