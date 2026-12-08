"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createCampaign, sendCampaignBatch } from "@/lib/actions/admin";

const IDEAS = [
  { title: "2-for-1 Tuesday 🍕", body: "Buy any 2-person pizza, get a second one free. Today only, 4pm till late." },
  { title: "Mojito happy hour 🍹", body: "All mojitos Rs. 100 off from 4 to 6pm. See you soon!" },
  { title: "New on the menu 🔥", body: "Our Detroit squares just landed. Crispy cheese edges, order yours now." },
];

export function OfferComposer({ links, counts }: { links: { value: string; label: string }[]; counts: { ALL: number; MEMBERS: number } }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/menu");
  const [audience, setAudience] = useState<"ALL" | "MEMBERS">("ALL");
  const [progress, setProgress] = useState<{ sent: number; failed: number; total: number; done: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const who = counts[audience];

  const send = async () => {
    setError(null);
    if (!confirm(`Send "${title}" to ${who.toLocaleString()} ${who === 1 ? "phone" : "phones"} now?`)) return;
    setBusy(true);
    try {
      const c = await createCampaign({ title, body, url, audience });
      if (!c.ok || !c.id) return setError(c.ok ? "Couldn't start sending" : c.error);
      setProgress({ sent: 0, failed: 0, total: who, done: false });
      for (let i = 0; i < 500; i++) {
        const r = await sendCampaignBatch(c.id);
        if (!r.ok) return setError(r.error);
        setProgress({ sent: r.sent, failed: r.failed, total: r.total, done: r.done });
        if (r.done) break;
      }
      setTitle("");
      setBody("");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        <label className="block">
          <span className="label">Title ({60 - title.length} left)</span>
          <input className="input" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="2-for-1 Tuesday 🍕" />
        </label>
        <label className="block">
          <span className="label">Message ({160 - body.length} left)</span>
          <textarea className="input min-h-[90px]" value={body} maxLength={160} onChange={(e) => setBody(e.target.value)} placeholder="Buy any 2-person pizza, get a second one free. Today only." />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="label">Opens</span>
            <select className="input" value={url} onChange={(e) => setUrl(e.target.value)}>
              {links.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Send to</span>
            <select className="input" value={audience} onChange={(e) => setAudience(e.target.value as "ALL" | "MEMBERS")}>
              <option value="ALL">Everyone with offers on ({counts.ALL.toLocaleString()})</option>
              <option value="MEMBERS">Signed-in members only ({counts.MEMBERS.toLocaleString()})</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary" disabled={busy || title.trim().length < 3 || body.trim().length < 3 || who === 0} onClick={send}>
            {busy ? "Sending…" : `Send to ${who.toLocaleString()} ${who === 1 ? "phone" : "phones"}`}
          </button>
          <span className="text-xs text-char-400">Ideas:</span>
          {IDEAS.map((x) => (
            <button key={x.title} className="chip" onClick={() => { setTitle(x.title); setBody(x.body); }}>
              {x.title}
            </button>
          ))}
        </div>
        {who === 0 && <p className="text-sm text-char-500">Nobody has turned on offers yet. Customers get asked in the installed app, and can switch it on under Rewards or Account.</p>}
        {progress && (
          <div className="rounded-xl bg-cream-100 p-3 text-sm">
            <div className="mb-2 h-2 overflow-hidden rounded-full bg-white">
              <div className="h-full bg-basil transition-all" style={{ width: `${progress.total ? Math.min(100, ((progress.sent + progress.failed) / progress.total) * 100) : 100}%` }} />
            </div>
            {progress.done ? "✓ Sent" : "Sending…"} {progress.sent.toLocaleString()} delivered{progress.failed ? `, ${progress.failed} phones no longer subscribed (removed)` : ""}. Keep this page open until it says Sent.
          </div>
        )}
        {error && <p className="text-sm font-bold text-tomato">{error}</p>}
      </div>
      <div>
        <p className="label">Preview (Android)</p>
        <div className="rounded-2xl bg-char-700 p-3 text-white shadow-xl">
          <div className="flex items-center gap-2 text-[11px] text-white/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" className="h-4 w-4 rounded" /> Hungry Bar · hungrybar.lk · now
          </div>
          <p className="mt-1.5 font-bold">{title || "Your title"}</p>
          <p className="text-sm text-white/80">{body || "Your message shows here."}</p>
        </div>
        <p className="mt-2 text-xs text-char-400">Tapping it opens {links.find((l) => l.value === url)?.label.toLowerCase() ?? url}. Customers can turn offers off any time.</p>
      </div>
    </div>
  );
}
