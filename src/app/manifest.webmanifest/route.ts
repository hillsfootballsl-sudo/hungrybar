// The customer app's manifest ("Hungry Bar"). A route rather than app/manifest.ts, because a
// manifest file there would override the staff pages' own manifest (/staff.webmanifest).
export const dynamic = "force-static";

export function GET() {
  const manifest = {
    id: "/",
    name: "Hungry Bar — Pizza, Subs & Juices",
    short_name: "Hungry Bar",
    description:
      "Order fresh, hot, hand-tossed halal pizza from Hungry Bar, Dehiwala. Earn Hungry Points on every order.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#EE4224",
    theme_color: "#EE4224",
    categories: ["food", "shopping"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Order pizza",
        url: "/menu?c=pizzas",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Hungry Deals",
        url: "/menu?c=deals",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "My orders",
        url: "/account?tab=orders",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
