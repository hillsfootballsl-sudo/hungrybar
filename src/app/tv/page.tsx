import type { Metadata } from "next";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = { title: "TV menu boards", robots: { index: false, follow: false } };

const SCREENS = [
  { n: 1, name: "Left TV · Pizzas", what: "Round pizzas by size, Detroit squares and build-your-own prices." },
  { n: 2, name: "Middle TV · Deals & promos", what: "Animated: every deal, toppings dropping onto a pizza, juices, rewards QR, charity and any homepage banner with a picture." },
  { n: 3, name: "Right TV · Subs, juices & more", what: "Subs & sandwiches, sides, fresh juices, mojitos and drinks." },
];

export default function TvIndex() {
  const host = siteUrl().replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <main className="min-h-screen bg-[#F6F3EE] px-5 py-10 text-char">
      <div className="mx-auto max-w-6xl">
        <h1 className="h-display text-5xl">TV menu boards</h1>
        <p className="mt-3 max-w-3xl text-char-500">
          Open one link on each TV&apos;s web browser (or on a TV stick plugged into it) and press OK / click once for full screen. Prices and items come straight from the menu, so a change in Admin → Menu shows on the TVs within about two minutes. Any screen size works; the boards are made for 1920 × 1080.
        </p>
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {SCREENS.map((s) => (
            <a key={s.n} href={`/tv/${s.n}`} className="card group overflow-hidden">
              <div className="relative aspect-video overflow-hidden bg-char">
                <iframe src={`/tv/${s.n}`} title={s.name} loading="lazy" className="pointer-events-none absolute left-0 top-0 h-[1080px] w-[1920px] origin-top-left scale-[.19] border-0 sm:scale-[.3] lg:scale-[.19]" tabIndex={-1} />
              </div>
              <div className="p-4">
                <p className="text-lg font-extrabold">{s.name}</p>
                <p className="mt-1 text-sm text-char-500">{s.what}</p>
                <p className="mt-3 font-mono text-sm font-bold text-tomato group-hover:underline">{host}/tv/{s.n}</p>
              </div>
            </a>
          ))}
        </div>
        <div className="card mt-8 p-5 text-sm leading-relaxed text-char-600">
          <p className="font-extrabold text-char">Tips</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Turn off the TV&apos;s sleep / eco timer so it stays on while the shop is open.</li>
            <li>To keep one deal on the middle TV, open <span className="font-mono">{host}/tv/2?slide=0&amp;hold=1</span> (0 is the first slide, 1 the next, and so on).</li>
            <li>To add your own promo picture to the middle TV, add a homepage banner with a picture in Admin → Homepage banners.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
