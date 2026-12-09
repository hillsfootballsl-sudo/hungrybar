// Keeps shared, rarely-changing data (menu, settings, delivery areas) in memory for a few seconds,
// so most page loads don't wait for the database. Only finished values are kept: on Cloudflare a
// request can't wait on another request's database call.
const store = new Map<string, { at: number; v: unknown }>();

export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.v as T;
  const v = await load();
  store.set(key, { at: Date.now(), v });
  return v;
}

/** After an admin change: this server copy shows it straight away (others within a few seconds) */
export function forgetMemo(prefix = "") {
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}
