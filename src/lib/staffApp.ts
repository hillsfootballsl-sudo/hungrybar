// The Hungry Bar Staff app: what a tablet or phone can open, and which screen it starts on.
// Browser-safe (no server imports): used by the staff home, the login screen and the admin setup page.
import { AREA_ROLES, type StaffRole } from "./roles";

export const STAFF_THEME = "#1B1B1B";
/** This device's start screen, saved on the tablet itself */
export const START_KEY = "hb_staff_start";

export interface StaffTarget {
  id: string;
  label: string;
  hint: string;
  icon: string;
  href: string;
}

/** Everything the staff app can open. Kitchen gets one screen per section when the kitchen is split. */
export function staffTargets(sections: { id: string; name: string }[]): StaffTarget[] {
  const split = sections.length > 1;
  return [
    { id: "pos", label: "POS / till", hint: "Take orders, payments and receipts; see every order", icon: "🖥️", href: "/pos" },
    { id: "kitchen", label: split ? "Kitchen: all sections" : "Kitchen", hint: split ? "Every order, every section on one screen" : "New orders, making, ready", icon: "🔥", href: "/kitchen?s=all" },
    ...(split
      ? sections.map((s) => ({ id: `kitchen:${s.id}`, label: `Kitchen: ${s.name}`, hint: `Only what ${s.name} makes`, icon: sectionIcon(s.id, s.name), href: `/kitchen?s=${encodeURIComponent(s.id)}` }))
      : []),
    { id: "recipes", label: "Recipe book", hint: "How to make every item: steps, grams, oven times", icon: "📖", href: "/kitchen/sop" },
    { id: "fruit", label: "Fruit check", hint: "At the market: point the camera at a fruit, see if it's good for juice", icon: "🍍", href: "/staff/fruit" },
    { id: "rider", label: "Rider", hint: "Deliveries, maps, call the customer", icon: "🛵", href: "/rider" },
    { id: "admin", label: "Back office", hint: "Menu, stock, staff, customers, settings", icon: "⚙️", href: "/admin" },
    { id: "reports", label: "Reports", hint: "Accounts, sales, stock, staff, customers", icon: "📈", href: "/admin/reports" },
  ];
}

function sectionIcon(id: string, name: string) {
  const n = `${id} ${name}`.toLowerCase();
  if (/pizza/.test(n)) return "🍕";
  if (/sub|sandwich/.test(n)) return "🥖";
  if (/juice|mojito|bar|drink/.test(n)) return "🥤";
  if (/side|main|extra/.test(n)) return "🍟";
  return "🔥";
}

/** Can this role open that screen? Same rules as the server (reports: owner only). */
export function canOpen(role: StaffRole | string, href: string) {
  const path = href.split("?")[0];
  if (path === "/admin/reports" || path.startsWith("/admin/reports/")) return role === "OWNER";
  const area = Object.keys(AREA_ROLES).find((a) => path === a || path.startsWith(a + "/"));
  return area ? AREA_ROLES[area].includes(role as StaffRole) : true;
}

export type SavedStart = Pick<StaffTarget, "id" | "label" | "href">;

export function readStart(): SavedStart | null {
  try {
    const v = JSON.parse(localStorage.getItem(START_KEY) || "null") as SavedStart | null;
    return v && typeof v.href === "string" && v.href.startsWith("/") && !v.href.startsWith("//") ? v : null;
  } catch {
    return null;
  }
}
export function saveStart(t: SavedStart | null) {
  try {
    if (t) localStorage.setItem(START_KEY, JSON.stringify({ id: t.id, label: t.label, href: t.href }));
    else localStorage.removeItem(START_KEY);
  } catch {}
}
