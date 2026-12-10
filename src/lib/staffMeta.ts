// Pages of the staff app link the staff manifest and icons, so a tablet installs "Hungry Bar Staff",
// not the customer app.
import type { Metadata, Viewport } from "next";
import { STAFF_THEME } from "./staffApp";

export const staffMetadata: Metadata = {
  manifest: "/staff.webmanifest",
  applicationName: "Hungry Bar Staff",
  icons: { icon: "/icons/staff-192.png", apple: "/icons/staff-apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "HB Staff", statusBarStyle: "black" },
  robots: { index: false, follow: false },
};

export const staffViewport: Viewport = { themeColor: STAFF_THEME, width: "device-width", initialScale: 1, viewportFit: "cover" };
