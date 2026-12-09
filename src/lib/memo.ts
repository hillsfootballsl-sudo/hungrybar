// Keeps shared, rarely-changing data (menu, settings, delivery areas) in memory, so most page loads
// don't wait for the database. Fresh for `ttlMs`; after that the next visitor still gets the saved
// copy at once while a new one loads in the background (for up to `staleMs`, then it waits again).
// Only finished values are kept: on Cloudflare a request can't wait on another request's database call.
import { getCloudflareContext } from "@opennextjs/cloudflare";

const store = new Map<string, { at: number; v: unknown }>();
const refreshing = new Map<string, number>(); // key → when a background refresh started

function inBackground(p: Promise<unknown>) {
  try {
    getCloudflareContext().ctx.waitUntil(p); // keeps the Worker alive until the refresh finishes
  } catch {
    // Node.js (local): the promise simply runs on
  }
}

export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>, staleMs = 5 * 60_000): Promise<T> {
  const hit = store.get(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < ttlMs) return hit.v as T;
  if (hit && age < staleMs) {
    const started = refreshing.get(key);
    if (!started || Date.now() - started > 30_000) {
      refreshing.set(key, Date.now());
      inBackground(
        load()
          .then((v) => void store.set(key, { at: Date.now(), v }))
          .catch(() => {})
          .finally(() => refreshing.delete(key)),
      );
    }
    return hit.v as T;
  }
  const v = await load();
  store.set(key, { at: Date.now(), v });
  return v;
}

/** After an admin change: this server copy shows it straight away (others within a few seconds) */
export function forgetMemo(prefix = "") {
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}
