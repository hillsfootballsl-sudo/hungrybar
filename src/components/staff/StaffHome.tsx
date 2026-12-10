"use client";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { isIos, isStandalone, useInstall } from "@/lib/installPrompt";
import { canOpen, readStart, type SavedStart, saveStart, staffTargets } from "@/lib/staffApp";

const ROLE: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager", CASHIER: "Cashier", KITCHEN: "Kitchen", RIDER: "Rider" };

export function StaffHome({ me, sections }: { me: { name: string; role: string }; sections: { id: string; name: string }[] }) {
  const all = useMemo(() => staffTargets(sections), [sections]);
  const mine = all.filter((t) => canOpen(me.role, t.href));
  const [start, setStart] = useState<SavedStart | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [inApp, setInApp] = useState(false);
  const [ios, setIos] = useState(false);
  const inst = useInstall();

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    setInApp(isStandalone());
    setIos(isIos());
    const u = new URL(window.location.href);
    const setup = u.searchParams.get("setup");
    const launched = u.searchParams.get("source") === "app";
    let s = readStart();
    // a setup QR from Admin → Staff app: remember what this device opens
    if (setup !== null) {
      const t = all.find((x) => x.id === setup);
      if (t) {
        saveStart(t);
        s = t;
        setNote(`This device will open ${t.label} when the staff app starts.`);
      } else if (setup === "menu") {
        saveStart(null);
        s = null;
        setNote("This device will show this menu when the staff app starts.");
      }
    }
    setStart(s);
    u.searchParams.delete("setup");
    u.searchParams.delete("source");
    window.history.replaceState(null, "", u.pathname + u.search);
    // opened from the app icon: go straight to this device's screen
    if (launched && setup === null && s && canOpen(me.role, s.href)) {
      setOpening(s.label);
      window.location.replace(s.href);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (t: SavedStart | null) => {
    saveStart(t);
    setStart(t);
    setNote(t ? `This device will open ${t.label} when the staff app starts.` : "This device will show this menu when the staff app starts.");
  };
  const switchUser = async () => {
    await fetch("/api/staff/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/staff/login";
  };
  const startBlocked = start && !mine.some((t) => t.id === start.id);

  return (
    <div className="min-h-[100dvh] bg-char-800 text-cream">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/10 bg-char-800/95 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur">
        <Image src="/brand/logo.png" alt="" width={44} height={44} priority />
        <div className="min-w-0">
          <p className="font-display text-xl uppercase leading-none">
            Hungry Bar <span className="text-mustard">Staff</span>
          </p>
          <p className="truncate text-sm text-cream/60">
            {me.name} · {ROLE[me.role] ?? me.role}
          </p>
        </div>
        <button onClick={switchUser} className="ml-auto shrink-0 rounded-lg bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/15">
          Switch user
        </button>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {opening && <p className="rounded-xl bg-white/10 px-4 py-3 text-sm font-bold">Opening {opening}…</p>}
        {note && (
          <p role="status" className="rounded-xl border border-basil/60 bg-basil/20 px-4 py-3 text-sm font-bold">
            ✓ {note}
          </p>
        )}

        <section aria-labelledby="open-h">
          <h2 id="open-h" className="mb-3 text-sm font-bold uppercase tracking-widest text-cream/60">
            Open
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((t) => (
              <a key={t.id} href={t.href} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:bg-white/10 active:scale-[.98]">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10 text-2xl" aria-hidden>
                  {t.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-lg font-bold leading-tight">{t.label}</span>
                  <span className="mt-0.5 block text-sm text-cream/60">{t.hint}</span>
                  {start?.id === t.id && <span className="mt-2 inline-block rounded-full bg-mustard px-2 py-0.5 text-[11px] font-extrabold uppercase text-char">Opens when the app starts</span>}
                </span>
              </a>
            ))}
          </div>
        </section>

        <section aria-labelledby="device-h" className="rounded-2xl bg-white/5 p-4">
          <h2 id="device-h" className="font-condensed text-2xl uppercase">
            This device
          </h2>
          <p className="mt-1 text-sm text-cream/70">When the staff app opens on this tablet or phone, go straight to:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => choose(null)} aria-pressed={!start} className={`rounded-full px-4 py-2 text-sm font-bold ${!start ? "bg-cream text-char" : "bg-white/10 hover:bg-white/15"}`}>
              This menu
            </button>
            {mine.map((t) => (
              <button key={t.id} onClick={() => choose(t)} aria-pressed={start?.id === t.id} className={`rounded-full px-4 py-2 text-sm font-bold ${start?.id === t.id ? "bg-cream text-char" : "bg-white/10 hover:bg-white/15"}`}>
                {t.icon} {t.label}
              </button>
            ))}
          </div>
          {startBlocked && <p className="mt-3 text-sm text-mustard">Set to open {start.label}, which {ROLE[me.role] ?? me.role} staff can&apos;t open, so you see this menu.</p>}
          <p className="mt-3 text-xs text-cream/45">Saved on this device only. Whoever signs in here lands on that screen, if their role can open it.</p>
        </section>

        <section aria-labelledby="install-h" className="rounded-2xl bg-white/5 p-4">
          <div className="flex items-center gap-3">
            <img src="/icons/staff-192.png" alt="" width={52} height={52} className="rounded-xl" />
            <div>
              <h2 id="install-h" className="font-condensed text-2xl uppercase leading-none">
                The staff app
              </h2>
              <p className="text-sm text-cream/60">Separate from the customer app. Customers never see these screens.</p>
            </div>
          </div>
          {inApp ? (
            <p className="mt-3 font-bold text-[#9BD58F]">✓ You&apos;re using the Hungry Bar Staff app on this device.</p>
          ) : inst.native ? (
            <button onClick={() => void inst.prompt()} className="btn-mustard mt-4 w-full sm:w-auto">
              ⬇ Install Hungry Bar Staff on this device
            </button>
          ) : ios ? (
            <ol className="mt-3 space-y-2 text-sm">
              <Step n={1}>Open this page in <b>Safari</b>.</Step>
              <Step n={2}>Tap the <b>Share</b> button (square with an arrow).</Step>
              <Step n={3}>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</Step>
              <Step n={4}>Open <b>HB Staff</b> from the home screen. The first time, sign in again and pick this device&apos;s screen under <b>This device</b> (iPads keep the app separate from Safari).</Step>
            </ol>
          ) : (
            <ol className="mt-3 space-y-2 text-sm">
              <Step n={1}>Open this page in <b>Chrome</b>.</Step>
              <Step n={2}>Tap <b>⋮</b> (top right), then <b>Install app</b> or <b>Add to Home screen</b>.</Step>
              <Step n={3}>Open <b>HB Staff</b> from the home screen or app list.</Step>
            </ol>
          )}
        </section>
      </main>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mustard text-xs font-extrabold text-char">{n}</span>
      <span className="text-cream/85">{children}</span>
    </li>
  );
}
