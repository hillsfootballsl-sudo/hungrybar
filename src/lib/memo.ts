// Keeps shared, rarely-changing data (menu, settings, delivery areas, banners) close at hand, so most
// page loads don't wait for the database in Sydney. Two layers:
//  1. this server copy's memory (instant), and
//  2. Cloudflare's cache in the same city, shared by every copy of the app there, so a freshly
//     started copy doesn't have to go to the database either.
// Fresh for `ttlMs`; after that the saved copy is still served at once while a new one loads in the
// background (for up to `staleMs`, then the visitor waits for the database).
// Values must be plain JSON (dates come back as text). Only finished values are kept: on Cloudflare
// a request can't wait on another request's database call.
import { getCloudflareContext } from "@opennextjs/cloudflare";

type Entry = { at: number; v: unknown };
const store = new Map<string, Entry>();
const refreshing = new Map<string, number>(); // key → when a background refresh started
const VERSION = "v1"; // bump if the shape of a cached value changes

function inBackground(p: Promise<unknown>) {
  try {
    getCloudflareContext().ctx.waitUntil(p); // keeps the Worker alive until it finishes
  } catch {
    // Node.js (local): the promise simply runs on
  }
}

// ── Cloudflare's per-city cache (not there in local development) ──
const edge = () => (typeof caches !== "undefined" ? ((caches as unknown as { default?: Cache }).default ?? null) : null);
const edgeKey = (key: string) => `https://memo.hungrybar.lk/${VERSION}/${encodeURIComponent(key)}`;

async function edgeGet(key: string): Promise<Entry | null> {
  try {
    const c = edge();
    const r = c && (await c.match(edgeKey(key)));
    if (!r) return null;
    return { at: Number(r.headers.get("x-at")) || 0, v: await r.json() };
  } catch {
    return null;
  }
}
async function edgePut(key: string, e: Entry, staleMs: number) {
  try {
    const c = edge();
    if (!c) return;
    const res = new Response(JSON.stringify(e.v), {
      headers: { "content-type": "application/json", "x-at": String(e.at), "cache-control": `public, max-age=${Math.ceil(staleMs / 1000)}` },
    });
    await c.put(edgeKey(key), res);
  } catch {}
}
async function edgeDelete(key: string) {
  try {
    await edge()?.delete(edgeKey(key));
  } catch {}
}

const known = new Set<string>();
// every key the shop pages use, so an admin save clears them even on a server copy that never loaded them
const SHOP_KEYS = ["store-layout", "banners"];

export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>, staleMs = 5 * 60_000): Promise<T> {
  known.add(key);
  let hit = store.get(key);
  if (!hit) {
    const e = await edgeGet(key);
    if (e && Date.now() - e.at < staleMs) store.set(key, (hit = e));
  }
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < ttlMs) return hit.v as T;

  const fetchFresh = async () => {
    const v = await load();
    const e = { at: Date.now(), v: JSON.parse(JSON.stringify(v)) as unknown };
    store.set(key, e);
    await edgePut(key, e, staleMs);
    return e.v as T;
  };
  if (hit && age < staleMs) {
    const started = refreshing.get(key);
    if (!started || Date.now() - started > 30_000) {
      refreshing.set(key, Date.now());
      inBackground(
        fetchFresh()
          .catch(() => {})
          .finally(() => refreshing.delete(key)),
      );
    }
    return hit.v as T;
  }
  return fetchFresh();
}

/** After an admin change: drop the saved copies so the shop shows it straight away in this city
 *  (other cities' copies refresh within 20 s) */
export function forgetMemo(prefix = "") {
  for (const k of new Set([...known, ...store.keys(), ...SHOP_KEYS])) {
    if (!k.startsWith(prefix)) continue;
    store.delete(k);
    inBackground(edgeDelete(k));
  }
}
