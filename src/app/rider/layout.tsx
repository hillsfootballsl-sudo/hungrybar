import { staffMetadata, staffViewport } from "@/lib/staffMeta";

// part of the Hungry Bar Staff app (its own manifest and icon)
export const metadata = staffMetadata;
export const viewport = staffViewport;

export default function StaffAppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
