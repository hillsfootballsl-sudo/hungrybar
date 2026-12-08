"use client";
// "How was your order?" — stars, quick tags and a note. Shown on the tracking page once an order is completed,
// and anywhere in the app for a recent order that hasn't been rated yet.
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { REVIEW_TAGS } from "@/lib/reviewTags";
import { useStore } from "./StoreProvider";
import { Sheet } from "./ui";

const FACES = ["", "😞", "😕", "🙂", "😋", "🤩"];
const WORDS = ["", "Bad", "Not great", "Okay", "Good", "Amazing!"];
const skipKey = (id: string) => `hb_rate_skip_${id}`;
export const skipRating = (id: string) => {
  try {
    localStorage.setItem(skipKey(id), "1");
  } catch {}
};
const skipped = (id: string) => {
  try {
    return localStorage.getItem(skipKey(id)) === "1";
  } catch {
    return false;
  }
};

export function ReviewSheet({ order, open, onClose, onDone }: { order: { id: string; code: string; items?: string[] }; open: boolean; onClose: () => void; onDone: (rating: number) => void }) {
  const s = useStore();
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const pick = (n: number) => {
    if ((n >= 4) !== (rating >= 4)) setTags([]);
    setRating(n);
  };
  const submit = async () => {
    setBusy(true);
    setErr(null);
    const r = await fetch(`/api/orders/${order.id}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating, tags, comment: comment || null }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(j.error ?? "Couldn't send your rating");
    setDone(true);
    onDone(rating);
    void s.refreshMe();
  };
  const list = rating >= 4 ? REVIEW_TAGS.good : REVIEW_TAGS.bad;

  return (
    <Sheet open={open} onClose={onClose} label="Rate your order">
      {done ? (
        <div className="py-4 text-center">
          <p className="text-6xl">{rating >= 4 ? "🙏" : "💛"}</p>
          <h2 className="mt-3 text-2xl font-extrabold">Thank you!</h2>
          <p className="mt-1 text-char-500">{rating >= 4 ? "We're so glad you enjoyed it." : "Sorry it wasn't perfect. The owner reads every review and will look into it."}</p>
          {rating === 5 && s.config.shop.mapUrl && (
            <a href={s.config.shop.mapUrl} target="_blank" rel="noreferrer" className="btn-dark mt-5 w-full">
              ⭐ Share it on Google too
            </a>
          )}
          <button onClick={onClose} className="btn-ghost mt-2 w-full">
            Close
          </button>
        </div>
      ) : (
        <div>
          <p className="text-sm font-bold uppercase tracking-[.2em] text-tomato">Order #{order.code}</p>
          <h2 className="mt-1 pr-10 text-2xl font-extrabold">How was your food?</h2>
          {!!order.items?.length && <p className="mt-1 truncate text-sm text-char-400">{order.items.join(" · ")}</p>}
          <div className="mt-5 flex justify-between gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                onClick={() => pick(n)}
                className={`grid h-14 flex-1 place-items-center rounded-2xl text-3xl transition active:scale-90 ${n <= rating ? "bg-mustard" : "bg-char-50 grayscale"}`}
              >
                ★
              </button>
            ))}
          </div>
          <p className="mt-2 h-6 text-center font-bold">{rating ? `${FACES[rating]} ${WORDS[rating]}` : "Tap a star"}</p>
          {rating > 0 && (
            <>
              <p className="label mt-3">{rating >= 4 ? "What did you love?" : "What went wrong?"}</p>
              <div className="flex flex-wrap gap-2">
                {list.map((t) => (
                  <button key={t} onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))} className={`chip ${tags.includes(t) ? "border-char bg-char text-white" : ""}`}>
                    {t}
                  </button>
                ))}
              </div>
              <label className="label mt-4" htmlFor="rv-note">
                Anything else? (optional)
              </label>
              <textarea id="rv-note" className="input min-h-[80px]" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={rating >= 4 ? "Tell us your favourite…" : "Help us fix it…"} />
            </>
          )}
          {err && <p className="mt-3 rounded-xl bg-tomato-50 p-3 text-sm font-bold text-tomato-700">{err}</p>}
          <button disabled={!rating || busy} onClick={submit} className="btn-primary mt-4 h-14 w-full text-lg">
            {busy ? "Sending…" : "Send rating"}
          </button>
          <button
            onClick={() => {
              skipRating(order.id);
              onClose();
            }}
            className="mt-1 w-full py-3 text-sm font-bold text-char-400"
          >
            Not now
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** App-wide: asks once about the latest completed, unrated order (not on the tracking page, which asks itself) */
export function RatePrompt() {
  const s = useStore();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const o = s.toRate;
  const busyPage = path?.startsWith("/order/") || path?.startsWith("/checkout");
  useEffect(() => {
    if (!o || busyPage || skipped(o.id)) return;
    const t = setTimeout(() => setOpen(true), 2500);
    return () => clearTimeout(t);
  }, [o, busyPage]);
  if (!o) return null;
  return (
    <ReviewSheet
      order={o}
      open={open}
      onClose={() => {
        setOpen(false);
        skipRating(o.id);
      }}
      onDone={() => skipRating(o.id)}
    />
  );
}
