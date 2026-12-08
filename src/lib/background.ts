// Run work after the response is sent (push notifications etc.). On Cloudflare the request's
// waitUntil keeps the Worker alive until it finishes; elsewhere it simply runs in the background.
import { getCloudflareContext } from "@opennextjs/cloudflare";

export function background(task: Promise<unknown>) {
  const p = task.catch((e) => console.error("background task failed", e));
  try {
    getCloudflareContext().ctx.waitUntil(p);
  } catch {
    // not on Workers (local dev): nothing to keep alive
  }
}
