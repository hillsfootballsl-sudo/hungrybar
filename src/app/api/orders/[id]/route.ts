import { fail, handle, ok } from "@/lib/api";
import { loadTrack } from "@/lib/track";

// Public by order id (ids are long random strings, shared only with the customer)
export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const t = await loadTrack(id);
  if (!t) return fail("Not found", 404);
  const { items: _items, ...rest } = t;
  return ok(rest);
});
