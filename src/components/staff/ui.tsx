"use client";
import { useCallback, useEffect, useState } from "react";

export function Modal({ open, onClose, title, children, wide, dark }: { open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode; wide?: boolean; dark?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-char/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={`max-h-[94vh] w-full overflow-y-auto rounded-t-2xl p-5 shadow-2xl sm:rounded-2xl ${wide ? "max-w-5xl" : "max-w-lg"} ${dark ? "bg-char text-cream" : "bg-white text-char"}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
      >
        {title && (
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-condensed text-2xl uppercase">{title}</h2>
            <button onClick={onClose} className="rounded-full p-2 text-xl leading-none hover:bg-black/5" aria-label="Close">✕</button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export type ToastT = { id: number; msg: string; bad?: boolean };
export function useToasts() {
  const [toasts, setToasts] = useState<ToastT[]>([]);
  const toast = useCallback((msg: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, bad }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 6000 : 3000);
  }, []);
  const view = (
    <div className="pointer-events-none fixed left-1/2 top-4 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={`animate-drop rounded-xl px-4 py-3 text-sm font-bold shadow-xl ${t.bad ? "bg-tomato text-white" : "bg-char text-cream"}`}>{t.msg}</div>
      ))}
    </div>
  );
  return { toast, view };
}

/** Big numeric keypad used for cash, opening float and manager PINs */
export function Keypad({ value, onChange, masked, max = 9 }: { value: string; onChange: (v: string) => void; masked?: boolean; max?: number }) {
  return (
    <div>
      <div className="mb-3 rounded-xl bg-cream-100 p-3 text-right font-display text-3xl tracking-wider">{masked ? "•".repeat(value.length) || "—" : value || "0"}</div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange(k === "⌫" ? value.slice(0, -1) : (value + k).replace(/^0+(?=\d)/, "").slice(0, max))}
            className="h-14 rounded-xl bg-char-50 font-display text-xl hover:bg-char-100 active:scale-95"
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

let audioCtx: AudioContext | null = null;
export function beep(times = 2) {
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.value = i % 2 ? 660 : 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.25);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.25 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.25 + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.25);
      o.stop(ctx.currentTime + i * 0.25 + 0.22);
    }
  } catch {}
}

/** A loud "new order" ring: a bright two-tone bell, three times, plus a buzz on phones/tablets */
export function ring() {
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    const notes = [1318.5, 1046.5, 1318.5, 1046.5, 1318.5, 1046.5]; // E6 / C6
    notes.forEach((f, i) => {
      const at = t0 + i * 0.28 + Math.floor(i / 2) * 0.22;
      for (const [mult, vol] of [[1, 0.5], [2, 0.12]] as const) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "triangle";
        o.frequency.value = f * mult;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
        o.connect(g).connect(ctx.destination);
        o.start(at);
        o.stop(at + 0.27);
      }
    });
  } catch {}
  try {
    navigator.vibrate?.([250, 120, 250, 120, 250]);
  } catch {}
}

/**
 * Tablets only play sound after someone has touched the screen. This unlocks it on the first touch
 * and says whether sound is on, so the screen can ask for a tap.
 */
export function useSoundUnlock() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const check = () => setOn(!!audioCtx && audioCtx.state === "running");
    const unlock = () => {
      try {
        audioCtx ??= new AudioContext();
        void audioCtx.resume().then(check);
        // a silent blip makes iOS/Android treat audio as started
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        g.gain.value = 0.0001;
        o.connect(g).connect(audioCtx.destination);
        o.start();
        o.stop(audioCtx.currentTime + 0.01);
      } catch {}
    };
    try {
      audioCtx ??= new AudioContext();
    } catch {}
    check();
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    const t = setInterval(check, 2000);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      clearInterval(t);
    };
  }, []);
  return on;
}

/** Keep the tablet's screen on while this page is open, so new orders are seen and heard */
export function useWakeLock() {
  useEffect(() => {
    type Lock = { release: () => Promise<void> };
    let lock: Lock | null = null;
    const get = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Lock> } }).wakeLock;
        if (wl && document.visibilityState === "visible") lock = await wl.request("screen");
      } catch {}
    };
    void get();
    const vis = () => document.visibilityState === "visible" && void get();
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      void lock?.release().catch(() => {});
    };
  }, []);
}

/** "Tap to turn on sound" strip for screens that ring */
export function SoundBanner({ on }: { on: boolean }) {
  if (on) return null;
  return (
    <button className="fixed inset-x-0 top-0 z-[90] flex w-full items-center justify-center gap-2 bg-mustard px-4 py-2.5 text-sm font-extrabold text-char shadow-lg">
      🔇 Tap anywhere to turn on the new-order ring
    </button>
  );
}

export function useInterval(fn: () => void, ms: number) {
  useEffect(() => {
    fn();
    const t = setInterval(fn, ms);
    return () => clearInterval(t);
  }, [fn, ms]);
}

export function elapsed(iso: string, now: number) {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
