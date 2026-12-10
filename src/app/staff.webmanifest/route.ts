// The staff app's manifest: a separate installable app ("Hungry Bar Staff") next to the customer app.
// Different id, name, icon and colours from /manifest.webmanifest, and it opens on the staff home.
import { STAFF_THEME } from "@/lib/staffApp";

export const dynamic = "force-static";

const icon = (src: string, sizes: string, purpose = "any") => ({ src, sizes, type: "image/png", purpose });

export function GET() {
  const manifest = {
    id: "/staff-app",
    name: "Hungry Bar Staff",
    short_name: "HB Staff",
    description: "POS, kitchen screens, rider app, back office and reports for the Hungry Bar team.",
    start_url: "/staff?source=app",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: STAFF_THEME,
    theme_color: STAFF_THEME,
    categories: ["business", "food", "productivity"],
    launch_handler: { client_mode: ["focus-existing", "auto"] },
    icons: [icon("/icons/staff-192.png", "192x192"), icon("/icons/staff-512.png", "512x512"), icon("/icons/staff-maskable-512.png", "512x512", "maskable")],
    shortcuts: [
      { name: "POS / till", url: "/pos", icons: [icon("/icons/staff-192.png", "192x192")] },
      { name: "Kitchen", url: "/kitchen", icons: [icon("/icons/staff-192.png", "192x192")] },
      { name: "Back office", url: "/admin", icons: [icon("/icons/staff-192.png", "192x192")] },
      { name: "Reports", url: "/admin/reports", icons: [icon("/icons/staff-192.png", "192x192")] },
    ],
  };
  return new Response(JSON.stringify(manifest), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
