"use client";
// Staff app → Fruit check. The phone camera watches; when one fruit is held still in the square it takes
// one photo and the AI says whether it's good for juice today and tomorrow. The next check waits for a
// different fruit (or the same one turned round), so a fruit is checked once, one by one.
import { useCallback, useEffect, useRef, useState } from "react";
import { FRUITS, fruitById, headline, type Verdict } from "@/lib/fruits";

interface Answer {
  fruit: string;
  fruitName: string;
  retake: string | null;
  today: Verdict;
  tomorrow: Verdict;
  score: number;
  ripeness: string | null;
  good: string[];
  bad: string[];
  tip: string | null;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}
export interface FruitCheckRow {
  id: string;
  answer: Answer;
  thumb: string | null;
  bought: boolean;
  at: string;
}

const PREFS = "hb_fruit_prefs";
const HOLD_MS = 800; // held this still for this long → check
const MOTION_MAX = 8; // mean change per pixel (0-255) between two looks, 5 times a second
const DETAIL_MIN = 9; // a blank wall or a covered lens has less detail than this
const CHANGE_MIN = 16; // how different the square must look from the last checked fruit
const GAP_MS = 2500; // at least this long between two checks

const TONE = {
  good: "bg-basil text-white",
  later: "bg-sky-600 text-white",
  ok: "bg-mustard text-char",
  bad: "bg-tomato text-white",
} as const;
const WORD: Record<Verdict, string> = { YES: "Yes", MAYBE: "Maybe", NO: "No" };
const CHIP: Record<Verdict, string> = { YES: "bg-basil/25 text-[#9BE39B]", MAYBE: "bg-mustard/25 text-mustard", NO: "bg-tomato/25 text-[#FF9A85]" };

type Look = { gray: Float32Array; sig: Float32Array; detail: number };

/** A tiny look at the middle square of the camera: brightness per pixel, colour signature, detail */
function look(video: HTMLVideoElement, c: HTMLCanvasElement): Look | null {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return null;
  const S = 48;
  const side = Math.min(w, h) * 0.9;
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, S, S);
  const px = ctx.getImageData(0, 0, S, S).data;
  const gray = new Float32Array(S * S);
  const sig = new Float32Array(6 * 6 * 3);
  let sum = 0;
  for (let i = 0; i < S * S; i++) {
    const r = px[i * 4];
    const g = px[i * 4 + 1];
    const b = px[i * 4 + 2];
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    sum += gray[i];
    const cell = (Math.floor(Math.floor(i / S) / 8) * 6 + Math.floor((i % S) / 8)) * 3;
    sig[cell] += r / 64;
    sig[cell + 1] += g / 64;
    sig[cell + 2] += b / 64;
  }
  const mean = sum / gray.length;
  let v = 0;
  for (const g of gray) v += (g - mean) ** 2;
  return { gray, sig, detail: Math.sqrt(v / gray.length) };
}
const diff = (a: Float32Array, b: Float32Array) => {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length;
};

/** The middle square of the camera as a JPEG (size × size) */
function snap(video: HTMLVideoElement, size: number, quality: number) {
  const w = video.videoWidth;
  const h = video.videoHeight;
  const side = Math.min(w, h) * 0.9;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  c.getContext("2d")!.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL("image/jpeg", quality);
}

export function FruitCheckClient({ ready, suppliers, recent }: { ready: boolean; suppliers: { id: string; name: string }[]; recent: FruitCheckRow[] }) {
  const video = useRef<HTMLVideoElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const prev = useRef<Look | null>(null);
  const steadySince = useRef<number | null>(null);
  const lastSig = useRef<Float32Array | null>(null);
  const lastAt = useRef(0);
  const busy = useRef(false);
  const waitUntil = useRef(0);

  const [cam, setCam] = useState<"off" | "starting" | "on" | "denied" | "none">("off");
  const [paused, setPaused] = useState(false);
  const [hint, setHint] = useState("Point the camera at one fruit");
  const [progress, setProgress] = useState(0);
  const [checking, setChecking] = useState<string | null>(null); // the photo being checked
  const [note, setNote] = useState<string | null>(null);
  const [rows, setRows] = useState<FruitCheckRow[]>(recent);
  const [fruit, setFruit] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [place, setPlace] = useState("");
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const prefs = useRef({ fruit, supplierId, place });
  prefs.current = { fruit, supplierId, place };

  // remembered on this phone: where they're buying and the fruit they picked
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS) || "{}") as { fruit?: string | null; supplierId?: string; place?: string };
      if (p.fruit && fruitById(p.fruit)) setFruit(p.fruit);
      if (p.supplierId && suppliers.some((s) => s.id === p.supplierId)) setSupplierId(p.supplierId);
      if (typeof p.place === "string") setPlace(p.place.slice(0, 80));
    } catch {}
  }, [suppliers]);
  useEffect(() => {
    try {
      localStorage.setItem(PREFS, JSON.stringify({ fruit, supplierId, place }));
    } catch {}
  }, [fruit, supplierId, place]);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCam("off");
  }, []);
  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setCam("none");
    setCam("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } } });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
      }
      setCam("on");
    } catch (e) {
      setCam((e as Error).name === "NotAllowedError" ? "denied" : "none");
    }
  }, []);

  // camera on while the screen is in front; off when the phone locks or the app goes to the background
  useEffect(() => {
    if (!ready) return;
    start();
    const vis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      stop();
    };
  }, [ready, start, stop]);

  const check = useCallback(async (sig: Float32Array | null) => {
    const v = video.current;
    if (!v || busy.current || !v.videoWidth) return;
    busy.current = true;
    lastAt.current = Date.now();
    lastSig.current = sig;
    steadySince.current = null;
    setProgress(0);
    const image = snap(v, 768, 0.82);
    const thumb = snap(v, 320, 0.7);
    setChecking(thumb);
    setNote(null);
    try {
      const p = prefs.current;
      const res = await fetch("/api/staff/fruit-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image, thumb, fruit: p.fruit, supplierId: p.supplierId || null, place: p.supplierId ? null : p.place || null }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string | null; answer?: Answer; error?: string };
      if (res.status === 401) return void (window.location.href = "/staff/login?next=/staff/fruit");
      if (!res.ok || !data.answer) {
        if (res.status === 429) waitUntil.current = Date.now() + 30_000;
        lastSig.current = null; // let the same fruit be tried again
        setNote(data.error ?? "The fruit check didn't work. Try again.");
        return;
      }
      const a = data.answer;
      if (!data.id) {
        setNote(a.retake || "No fruit seen: hold one fruit in the square");
        return;
      }
      if (navigator.vibrate) navigator.vibrate(60);
      setRows((r) => [{ id: data.id!, answer: a, thumb, bought: false, at: new Date().toISOString() }, ...r].slice(0, 40));
    } catch {
      lastSig.current = null;
      setNote("No internet connection. Check your mobile data.");
    } finally {
      busy.current = false;
      setChecking(null);
    }
  }, []);

  // watch the square 5 times a second: steady + something there + not the fruit just checked → check
  useEffect(() => {
    if (cam !== "on") return;
    const t = setInterval(() => {
      const v = video.current;
      if (!v || busy.current) return;
      scratch.current ??= document.createElement("canvas");
      const now = look(v, scratch.current);
      if (!now) return;
      const motion = prev.current ? diff(now.gray, prev.current.gray) : 99;
      prev.current = now;
      const t0 = Date.now();
      if (pausedRef.current) return setProgress(0);
      if (t0 < waitUntil.current) return setHint(`Free checks used up for a moment: ${Math.ceil((waitUntil.current - t0) / 1000)} s`);
      if (now.detail < DETAIL_MIN) {
        steadySince.current = null;
        setProgress(0);
        return setHint("Point the camera at one fruit");
      }
      const same = lastSig.current && diff(now.sig, lastSig.current) < CHANGE_MIN;
      if (same) {
        steadySince.current = null;
        setProgress(0);
        return setHint("Checked ✓ Show the next fruit, or turn this one round");
      }
      if (motion > MOTION_MAX) {
        steadySince.current = null;
        setProgress(0);
        return setHint("Hold the fruit still in the square");
      }
      steadySince.current ??= t0;
      const p = Math.min(1, (t0 - steadySince.current) / HOLD_MS);
      setProgress(p);
      setHint("Hold still…");
      if (p >= 1 && t0 - lastAt.current > GAP_MS) check(now.sig);
    }, 200);
    return () => clearInterval(t);
  }, [cam, check]);

  const setBought = async (id: string, bought: boolean) => {
    setRows((r) => r.map((x) => (x.id === id ? { ...x, bought } : x)));
    const res = await fetch(`/api/staff/fruit-check/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ bought }) }).catch(() => null);
    if (!res?.ok) setRows((r) => r.map((x) => (x.id === id ? { ...x, bought: !bought } : x)));
  };

  const latest = rows[0] && Date.now() - new Date(rows[0].at).getTime() < 10 * 60_000 ? rows[0] : null;
  const today = rows.length;
  const boughtN = rows.filter((r) => r.bought).length;

  return (
    <div className="min-h-[100dvh] bg-char-800 text-cream">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/10 bg-char-800/95 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur">
        <a href="/staff" className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/15" aria-label="Back to the staff app">
          ←
        </a>
        <div className="min-w-0">
          <h1 className="font-display text-xl uppercase leading-none">
            Fruit <span className="text-mustard">check</span>
          </h1>
          <p className="truncate text-sm text-cream/60">Only the best fruit for our juices</p>
        </div>
        {ready && cam === "on" && (
          <button onClick={() => setPaused((p) => !p)} className="ml-auto shrink-0 rounded-lg bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/15">
            {paused ? "▶ Resume" : "❚❚ Pause"}
          </button>
        )}
      </header>

      <main className="mx-auto max-w-md space-y-4 px-4 py-4 pb-[max(24px,env(safe-area-inset-bottom))]">
        {!ready ? (
          <div className="rounded-2xl bg-white/5 p-5 text-center">
            <p className="text-4xl">🍉</p>
            <p className="mt-2 text-lg font-bold">Fruit check isn&apos;t switched on yet</p>
            <p className="mt-1 text-sm text-cream/70">The owner adds the free Google AI key once in Admin → Settings → Fruit check. Then it works on every staff phone.</p>
          </div>
        ) : (
          <>
            <section className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <span className="shrink-0 text-cream/60">Buying from</span>
                <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/10 px-2 py-2 font-bold text-cream">
                  <option value="" className="text-char">
                    Market / other place
                  </option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id} className="text-char">
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              {!supplierId && (
                <input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={80} placeholder="Which market or shop? (e.g. Dehiwala market, stall 12)" className="w-full rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm text-cream placeholder:text-cream/40" />
              )}
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Which fruit">
                <button onClick={() => setFruit(null)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${fruit === null ? "bg-mustard text-char" : "bg-white/10"}`}>
                  Any fruit
                </button>
                {FRUITS.map((f) => (
                  <button key={f.id} onClick={() => setFruit(f.id)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${fruit === f.id ? "bg-mustard text-char" : "bg-white/10"}`}>
                    {f.emoji} {f.name}
                  </button>
                ))}
              </div>
            </section>

            <section className="relative aspect-square overflow-hidden rounded-2xl bg-black">
              <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
              {/* the square the photo is taken from */}
              <div className="pointer-events-none absolute inset-[5%] rounded-3xl border-2 border-white/60" />
              <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-[5%] h-[90%] w-[90%]" aria-hidden>
                <rect x="1.5" y="1.5" width="97" height="97" rx="9" fill="none" stroke="#F6B93B" strokeWidth="3" pathLength={100} strokeDasharray={`${progress * 100} 100`} />
              </svg>
              {latest && !checking && (
                <div className={`pointer-events-none absolute inset-x-3 top-3 flex items-center gap-2 rounded-xl px-3 py-2 shadow-lg ${TONE[headline(latest.answer.today, latest.answer.tomorrow).tone]}`}>
                  <span className="text-2xl" aria-hidden>
                    {headline(latest.answer.today, latest.answer.tomorrow).icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-extrabold leading-tight">{headline(latest.answer.today, latest.answer.tomorrow).text}</span>
                    <span className="block truncate text-xs opacity-90">
                      {latest.answer.fruitName} · {latest.answer.score}/10 · details below
                    </span>
                  </span>
                </div>
              )}
              {checking && (
                <div className="absolute inset-0 grid place-items-center bg-black/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={checking} alt="" className="absolute inset-[5%] h-[90%] w-[90%] rounded-3xl object-cover opacity-70" />
                  <p className="relative rounded-full bg-char-800/90 px-4 py-2 font-bold">Checking…</p>
                </div>
              )}
              {cam !== "on" && (
                <div className="absolute inset-0 grid place-items-center p-6 text-center">
                  {cam === "denied" ? (
                    <p className="text-sm">
                      <b>Camera blocked.</b> Allow the camera for this site in your browser settings (tap the 🔒 next to the address), then{" "}
                      <button onClick={start} className="font-bold text-mustard underline">
                        try again
                      </button>
                      .
                    </p>
                  ) : cam === "none" ? (
                    <p className="text-sm">No camera found on this device. Open the staff app on a phone.</p>
                  ) : (
                    <p className="text-sm text-cream/70">Starting the camera…</p>
                  )}
                </div>
              )}
              <p role="status" aria-live="polite" className="absolute inset-x-3 bottom-3 rounded-xl bg-char-800/85 px-3 py-2 text-center text-sm font-bold">
                {paused ? "Paused" : checking ? "Looking at the fruit…" : hint}
              </p>
            </section>

            <div className="flex gap-2">
              <button onClick={() => check(prev.current?.sig ?? null)} disabled={cam !== "on" || !!checking} className="flex-1 rounded-xl bg-white/10 py-3 font-bold hover:bg-white/15 disabled:opacity-50">
                📸 Check now
              </button>
            </div>
            {note && <p className="rounded-xl bg-mustard/20 px-4 py-3 text-sm font-bold text-mustard">{note}</p>}

            {latest && <Result row={latest} onBought={setBought} />}
          </>
        )}

        {rows.length > 0 && (
          <section aria-labelledby="today-h">
            <h2 id="today-h" className="mb-2 flex items-baseline gap-2 text-sm font-bold uppercase tracking-widest text-cream/60">
              Today&apos;s checks <span className="normal-case tracking-normal text-cream/45">{today} checked · {boughtN} bought</span>
            </h2>
            <ul className="space-y-2">
              {rows.slice(latest ? 1 : 0).map((r) => (
                <Row key={r.id} row={r} onBought={setBought} />
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

function Result({ row, onBought }: { row: FruitCheckRow; onBought: (id: string, b: boolean) => void }) {
  const a = row.answer;
  const h = headline(a.today, a.tomorrow);
  const f = fruitById(a.fruit);
  return (
    <section className="overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10" aria-live="polite">
      <div className={`flex items-center gap-3 px-4 py-3 ${TONE[h.tone]}`}>
        <span className="text-3xl" aria-hidden>
          {h.icon}
        </span>
        <div className="min-w-0">
          <p className="text-xl font-extrabold leading-tight">{h.text}</p>
          <p className="truncate text-sm opacity-90">
            {f?.emoji ?? "🍽️"} {a.fruitName}
            {a.ripeness ? ` · ${a.ripeness}` : ""}
          </p>
        </div>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
          <span className={`rounded-full px-3 py-1 ${CHIP[a.today]}`}>Juice today: {WORD[a.today]}</span>
          <span className={`rounded-full px-3 py-1 ${CHIP[a.tomorrow]}`}>Tomorrow: {WORD[a.tomorrow]}</span>
          <span className="ml-auto text-cream/70">Quality {a.score}/10</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div className={`h-full rounded-full ${a.score >= 8 ? "bg-basil" : a.score >= 5 ? "bg-mustard" : "bg-tomato"}`} style={{ width: `${a.score * 10}%` }} />
        </div>
        {(a.good.length > 0 || a.bad.length > 0) && (
          <ul className="space-y-1 text-sm">
            {a.good.map((g, i) => (
              <li key={`g${i}`}>
                <span className="text-[#9BE39B]">✓</span> {g}
              </li>
            ))}
            {a.bad.map((b, i) => (
              <li key={`b${i}`}>
                <span className="text-[#FF9A85]">✕</span> {b}
              </li>
            ))}
          </ul>
        )}
        {(a.tip || f?.hand) && (
          <p className="rounded-xl bg-white/5 px-3 py-2 text-sm">
            <b>👐 Check by hand:</b> {a.tip || f?.hand}
          </p>
        )}
        {a.confidence === "LOW" && <p className="text-sm text-mustard">Not sure from this photo: do the hand check, or turn the fruit to the light.</p>}
        {a.fruit !== "mint" && <p className="text-xs text-cream/50">The camera sees one side. Turn the fruit round to check the other side too.</p>}
        <button onClick={() => onBought(row.id, !row.bought)} className={`w-full rounded-xl py-3 font-bold ${row.bought ? "bg-basil text-white" : "bg-white/10 hover:bg-white/15"}`}>
          {row.bought ? "✓ Bought" : "Mark as bought"}
        </button>
      </div>
    </section>
  );
}

function Row({ row, onBought }: { row: FruitCheckRow; onBought: (id: string, b: boolean) => void }) {
  const a = row.answer;
  const h = headline(a.today, a.tomorrow);
  const f = fruitById(a.fruit);
  return (
    <li className="flex items-center gap-3 rounded-xl bg-white/5 p-2">
      {row.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={row.thumb} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-white/10 text-2xl" aria-hidden>
          {f?.emoji ?? "🍽️"}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">
          {h.icon} {h.text}
        </p>
        <p className="truncate text-xs text-cream/60">
          {a.fruitName} · {a.score}/10 · {new Date(row.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" })}
        </p>
      </div>
      <button onClick={() => onBought(row.id, !row.bought)} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold ${row.bought ? "bg-basil text-white" : "bg-white/10"}`} aria-pressed={row.bought}>
        {row.bought ? "✓ Bought" : "Bought?"}
      </button>
    </li>
  );
}
