// SMS sending for OTPs and owner alerts.
// Providers: "console" (dev — logs only), "notifylk" (https://notify.lk), "textlk" (https://text.lk)
// Keys come from the Worker's variables (SMS_PROVIDER, NOTIFYLK_*, TEXTLK_*) when SMS_PROVIDER is set to a real
// provider there, otherwise from Admin → Settings → SMS login (stored in the database, never sent to the browser).
import { getSetting, type SmsSettings } from "./settings";

export async function smsConfig(): Promise<SmsSettings & { source: "env" | "admin" | "none" }> {
  const env = process.env.SMS_PROVIDER;
  if (env === "notifylk") return { provider: "notifylk", userId: process.env.NOTIFYLK_USER_ID || "", apiKey: process.env.NOTIFYLK_API_KEY || "", senderId: process.env.NOTIFYLK_SENDER_ID || "", source: "env" };
  if (env === "textlk") return { provider: "textlk", userId: "", apiKey: process.env.TEXTLK_API_TOKEN || "", senderId: process.env.TEXTLK_SENDER_ID || "", source: "env" };
  const s = await getSetting("sms").catch(() => null);
  if (s && s.provider !== "console" && s.apiKey) return { ...s, source: "admin" };
  return { provider: "console", userId: "", apiKey: "", senderId: "", source: "none" };
}

export function normalizePhone(input: string): string | null {
  const digits = (input || "").replace(/\D/g, "");
  let d = digits;
  if (d.startsWith("0094")) d = d.slice(2);
  if (d.startsWith("0") && d.length === 10) d = "94" + d.slice(1);
  if (d.length === 9 && d.startsWith("7")) d = "94" + d;
  if (/^947\d{8}$/.test(d)) return d;
  return null;
}

export function prettyPhone(p?: string | null) {
  if (!p) return "";
  const d = p.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("94")) return `0${d.slice(2, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return p;
}

export async function sendSms(to: string, message: string): Promise<{ ok: boolean; error?: string }> {
  const cfg = await smsConfig();
  const provider = cfg.provider;
  const phone = normalizePhone(to);
  if (!phone) return { ok: false, error: "Invalid phone number" };
  try {
    if (provider === "notifylk") {
      const url = new URL("https://app.notify.lk/api/v1/send");
      url.searchParams.set("user_id", cfg.userId);
      url.searchParams.set("api_key", cfg.apiKey);
      url.searchParams.set("sender_id", cfg.senderId || "NotifyDEMO");
      url.searchParams.set("to", phone);
      url.searchParams.set("message", message);
      const r = await fetch(url, { method: "GET" });
      const j = (await r.json().catch(() => ({}))) as { status?: string; message?: string; errors?: unknown };
      const ok = r.ok && j.status === "success";
      return { ok, error: ok ? undefined : `notify.lk ${r.status}${j.message ? `: ${j.message}` : ""}` };
    }
    if (provider === "textlk") {
      const r = await fetch("https://app.text.lk/api/v3/sms/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ recipient: phone, sender_id: cfg.senderId || "TextLKDemo", type: "plain", message }),
      });
      const j = (await r.json().catch(() => ({}))) as { status?: string; message?: string };
      const ok = r.ok && j.status !== "error";
      return { ok, error: ok ? undefined : `text.lk ${r.status}${j.message ? `: ${j.message}` : ""}` };
    }
    console.log(`[sms:console] -> ${phone}: ${message}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
