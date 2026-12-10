// Staff roles and which staff screens each can open. No imports: safe for the browser, the server and middleware.
export type StaffRole = "OWNER" | "MANAGER" | "CASHIER" | "KITCHEN" | "RIDER";

/** Which roles may open which staff area */
export const AREA_ROLES: Record<string, StaffRole[]> = {
  "/admin": ["OWNER", "MANAGER"],
  "/pos": ["OWNER", "MANAGER", "CASHIER"],
  "/kitchen": ["OWNER", "MANAGER", "CASHIER", "KITCHEN"],
  "/rider": ["OWNER", "MANAGER", "RIDER"],
};
