"use client";
// Admin → Settings → Fruit check: the free Google AI Studio key that lets staff check fruit with the camera.
// The key is write-only: the page only ever receives its last 4 characters.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveFruitAiKey, testFruitAiKey } from "@/lib/actions/admin";

export function FruitAiSetup({ keyHint, source }: { keyHint: string | null; source: "env" | "admin" | "none" }) {
  const router = useRouter();
  const [apiKey, setApiKey] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const on = source !== "none";
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) =>
    start(async () => {
      setMsg(null);
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error ?? "Didn't work" });
      if (r.ok) {
        setApiKey("");
        router.refresh();
      }
    });

  return (
    <section className="card mt-4 p-4" id="fruit">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">🍍 Fruit check (staff point the phone camera at fruit at the market)</h2>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${on ? "bg-basil/15 text-basil" : "bg-tomato/10 text-tomato"}`}>
          {on ? `✅ On${source === "env" ? " (Cloudflare variable)" : ""}` : "❌ Off: needs a free key"}
        </span>
      </div>
      {source === "env" ? (
        <p className="mt-2 text-sm text-char-500">The key is set as the GEMINI_API_KEY Cloudflare variable, which takes priority over this form.</p>
      ) : (
        <>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-char-600">
            <li>
              On a computer, open <b>aistudio.google.com</b> and sign in with the shop&apos;s Google account.
            </li>
            <li>
              Click <b>Get API key</b> → <b>Create API key</b>. It&apos;s free: no card needed. Copy the key.
            </li>
            <li>Paste it below and save. Staff then open <b>Staff app → Fruit check</b> on their phones.</li>
          </ol>
          <form
            className="mt-3 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => saveFruitAiKey({ apiKey }), "Saved and tested ✓ Fruit check is on for every staff phone.");
            }}
          >
            <label className="min-w-[260px] flex-1">
              <span className="label">Google AI Studio API key</span>
              <input className="input" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value.trim())} autoComplete="new-password" placeholder={keyHint ? `Saved ${keyHint} (paste a new one to replace)` : "Paste it here"} />
            </label>
            <button className="btn-primary" disabled={pending || !apiKey}>
              {pending ? "Checking…" : "Save key"}
            </button>
            {on && (
              <>
                <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => run(testFruitAiKey, "The key works ✓")}>
                  Test
                </button>
                <button type="button" className="btn-ghost btn-sm text-tomato" disabled={pending} onClick={() => confirm("Switch off Fruit check?") && run(() => saveFruitAiKey({ apiKey: "", remove: true }), "Fruit check switched off")}>
                  Switch off
                </button>
              </>
            )}
          </form>
        </>
      )}
      {msg && <p className={`mt-2 text-sm font-bold ${msg.ok ? "text-basil" : "text-tomato"}`}>{msg.text}</p>}
      <p className="mt-3 text-xs text-char-400">
        Free: Google gives a free daily allowance of checks, shared by all phones (Google sets the number). When one AI model&apos;s allowance runs out the app moves to the next one. On the free plan Google may use the photos to improve its AI, so only fruit photos are sent. Each check is saved with a small photo in{" "}
        <a href="/admin/fruit-checks" className="underline">
          Purchases → Fruit checks
        </a>
        ; photos are removed after 90 days.
      </p>
    </section>
  );
}
