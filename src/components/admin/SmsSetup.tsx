"use client";
// Admin → Settings → SMS login: connect notify.lk / text.lk so customers get their login code by SMS.
// The API key is write-only: the page only ever receives its last 4 characters.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSmsSettings } from "@/lib/actions/admin";
import { SmsTest } from "./SmsTest";

export interface SmsView {
  provider: "console" | "notifylk" | "textlk";
  userId: string;
  senderId: string;
  keyHint: string | null; // "••••a1b2" when a key is saved
  source: "env" | "admin" | "none";
  testMode: boolean;
}

export function SmsSetup({ initial }: { initial: SmsView }) {
  const router = useRouter();
  const [provider, setProvider] = useState(initial.provider === "console" ? "notifylk" : initial.provider);
  const [userId, setUserId] = useState(initial.userId);
  const [apiKey, setApiKey] = useState("");
  const [senderId, setSenderId] = useState(initial.senderId);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const connected = initial.source !== "none";
  const save = (p: SmsView["provider"]) =>
    start(async () => {
      const r = await saveSmsSettings({ provider: p, userId, apiKey, senderId });
      if (r.ok) {
        setApiKey("");
        setMsg({ ok: true, text: p === "console" ? "SMS switched off" : "Saved ✓ Now send yourself a test SMS below." });
        router.refresh();
      } else setMsg({ ok: false, text: r.error ?? "Couldn't save" });
    });

  return (
    <section className="card mt-4 p-4" id="sms">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">SMS login (customers sign in with a code sent to their phone)</h2>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${connected ? "bg-basil/15 text-basil" : "bg-tomato/10 text-tomato"}`}>
          {connected ? `✅ Connected: ${initial.provider === "notifylk" ? "notify.lk" : "text.lk"}${initial.source === "env" ? " (Cloudflare variables)" : ""}` : initial.testMode ? "🧪 Test mode: codes shown on screen" : "❌ Not connected: customers can't log in"}
        </span>
      </div>

      {initial.source === "env" ? (
        <p className="mt-2 text-sm text-char-500">SMS keys are set as Cloudflare variables, which take priority over this form. Remove SMS_PROVIDER there to manage SMS from here instead.</p>
      ) : (
        <>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-char-600">
            <li>
              Sign up at <b>notify.lk</b> (or text.lk) with the shop&apos;s details and top up some credit.
            </li>
            <li>
              Ask them for a <b>sender ID</b> such as <code>HungryBar</code>, the name customers see. Until it&apos;s approved, leave the sender ID box empty to use their demo sender.
            </li>
            <li>
              In notify.lk go to <b>Settings → API Keys</b> and copy the <b>User ID</b> and <b>API Key</b> into the boxes below, then <b>Save</b>.
            </li>
            <li>Send yourself a test SMS. When it arrives, customers can log in.</li>
          </ol>
          <div className="mt-3 flex gap-2">
            {(
              [
                ["notifylk", "notify.lk"],
                ["textlk", "text.lk"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setProvider(k)} className={`rounded-xl border px-4 py-2 text-sm font-bold ${provider === k ? "border-char bg-char text-white" : "border-char-100"}`}>
                {l}
              </button>
            ))}
          </div>
          <form
            className="mt-3 grid gap-3 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              save(provider);
            }}
          >
            {provider === "notifylk" && (
              <label>
                <span className="label">User ID</span>
                <input className="input" value={userId} onChange={(e) => setUserId(e.target.value.trim())} inputMode="numeric" autoComplete="off" placeholder="e.g. 12345" />
              </label>
            )}
            <label>
              <span className="label">{provider === "notifylk" ? "API Key" : "API token"}</span>
              <input className="input" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} autoComplete="new-password" placeholder={initial.keyHint && initial.provider === provider ? `Saved ${initial.keyHint} (leave empty to keep)` : "Paste it here"} />
            </label>
            <label>
              <span className="label">Sender ID (optional)</span>
              <input className="input" value={senderId} maxLength={11} onChange={(e) => setSenderId(e.target.value.trim())} placeholder={provider === "notifylk" ? "NotifyDEMO" : "TextLKDemo"} />
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
              <button className="btn-primary" disabled={pending}>
                {pending ? "Saving…" : "Save SMS settings"}
              </button>
              {connected && (
                <button type="button" className="btn-ghost btn-sm text-tomato" disabled={pending} onClick={() => confirm("Switch off SMS? Customers won't be able to log in.") && save("console")}>
                  Switch off
                </button>
              )}
              {msg && <span className={`text-sm font-bold ${msg.ok ? "text-basil" : "text-tomato"}`}>{msg.text}</span>}
            </div>
          </form>
        </>
      )}
      <div className="mt-3 border-t border-char-100 pt-3">
        <p className="text-sm font-bold">Test it</p>
        <SmsTest />
      </div>
    </section>
  );
}
