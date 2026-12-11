// Data for the TV menu boards above the counter (/tv/1, /tv/2, /tv/3). Public: menu, prices and promos only.
import { loadCatalog } from "./catalog";
import { db } from "./db";
import { siteUrl } from "./env";
import { memo } from "./memo";
import { getAllSettings } from "./settings";

export async function tvData() {
  // every TV asks again every couple of minutes; a minute-old menu is fine
  return memo("tv-boards", 60_000, async () => {
    const [catalog, s, banners] = await Promise.all([
      loadCatalog(),
      getAllSettings(),
      // only banners with a picture: the text-only ones say what the built-in TV slides already say
      db.banner.findMany({ where: { active: true, imageId: { not: null } }, orderBy: { sortOrder: "asc" } }),
    ]);
    return {
      catalog,
      shop: { name: s.shop.name, address: s.shop.address, phone: s.shop.phone, instagram: s.shop.instagram, halal: s.shop.halal },
      hours: s.hours.note,
      rewards: { enabled: s.rewards.enabled, program: s.rewards.programName, point: s.rewards.pointName, rupeesPerPoint: s.rewards.rupeesPerPoint, welcome: s.rewards.welcomeBonus },
      charity: { enabled: s.charity.enabled, name: s.charity.name },
      banners: banners.map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle, image: `/media/${b.imageId}` })),
      site: siteUrl(),
    };
  });
}

export type TvData = Awaited<ReturnType<typeof tvData>>;
