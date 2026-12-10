"use client";
// Till version of the juice / mini sub / sandwich builder: every step on one screen, big buttons,
// a tap adds (or adds more), "−" takes one away. Same rules and prices as the shop.
import { useEffect, useMemo, useState } from "react";
import { RealBuild } from "@/components/RealBuild";
import { ADD_WORD, BUILDER_NAME, cleanBuild, describeBuild, glassShare, groupsOf, optionsOf, sameBuild, starterBuild, tapOption, type BuildGroup } from "@/lib/build";
import { optionThumbLater } from "@/lib/buildPaint";
import { money, priceLine } from "@/lib/pricing";
import type { CartLine, Catalog, CatBuildOption } from "@/lib/types";

function Thumb({ o }: { o: CatBuildOption }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    optionThumbLater(o.visual, o.name, (u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [o.visual, o.name]);
  return src ? <img src={src} alt="" className="h-11 w-11 shrink-0 object-contain" draggable={false} /> : <span className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-char-100" />;
}

export function ItemBuilder({
  catalog,
  initial,
  confirmLabel,
  onConfirm,
}: {
  catalog: Catalog;
  initial: CartLine | { productId: string; variantId?: string };
  confirmLabel: string;
  onConfirm: (l: Omit<CartLine, "key">) => void;
}) {
  const product = catalog.products.find((p) => p.id === initial.productId && p.build)!;
  const b = product.build!;
  const opts = useMemo(() => optionsOf(catalog, b.type), [catalog, b.type]);
  const groups = useMemo(() => groupsOf(b.type).filter((g) => opts.some((o) => o.group === g.key)), [b.type, opts]);
  const from = "kind" in initial ? initial : null;
  const [build, setBuild] = useState<Record<string, number>>(() => from?.build ?? starterBuild(catalog, product));
  const [starter, setStarter] = useState(!from?.build && b.own);
  const [variantId, setVariantId] = useState(initial.variantId ?? product.variants[0]?.id);
  const [qty, setQty] = useState(from?.quantity ?? 1);
  const [note, setNote] = useState(from?.note ?? "");
  const [warn, setWarn] = useState<string | null>(null);

  const line: Omit<CartLine, "key"> = { kind: "ITEM", productId: product.id, variantId, quantity: qty, note: note.trim() || undefined, build: sameBuild(build, b.defaults) && !b.own ? undefined : cleanBuild(build) };
  const priced = priceLine(catalog, { ...line, key: "x" });
  const parts = (g: string) => opts.filter((o) => o.group === g).reduce((n, o) => n + (build[o.id] ?? 0), 0);

  const tap = (g: BuildGroup, o: CatBuildOption) => {
    setWarn(null);
    const n = build[o.id] ?? 0;
    if (g.mode === "SHARE" && starter && !n) {
      const next = { ...build };
      for (const x of opts) if (x.group === g.key) delete next[x.id];
      setBuild({ ...next, [o.id]: 1 });
      setStarter(false);
      return;
    }
    if (g.mode === "SHARE") setStarter(false);
    // on the till a second tap always adds one more
    const r = tapOption(g, opts, build, o, true, b.defaults);
    if (r.error) setWarn(r.error);
    else setBuild(r.build);
  };
  const minus = (o: CatBuildOption) => {
    setWarn(null);
    if (o.group === "FRUIT") setStarter(false);
    setBuild((x) => ({ ...x, [o.id]: Math.max(0, (x[o.id] ?? 0) - 1) }));
  };

  const sub = (g: BuildGroup, o: CatBuildOption) => {
    const n = build[o.id] ?? 0;
    const d = b.defaults[o.id] ?? 0;
    if (g.mode === "ONE") return o.price ? `+${money(o.price)}` : "";
    if (g.mode === "SHARE") return n ? (parts(g.key) > 1 ? `${glassShare(n, parts(g.key))} glass` : "full glass") : d ? "comes with it" : o.price ? `glass +${o.price}` : "";
    if (n) return ADD_WORD[n] ?? `${n}×`;
    if (d) return "taken out";
    return o.price ? `+${money(o.price)}` : "free";
  };

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_45%,#3d3734,#171513)]">
          <RealBuild catalog={catalog} product={product} build={build} className="absolute inset-1" />
        </div>
        <div className="rounded-xl bg-char-50 p-3 text-sm">
          <p className="font-bold">{b.own ? `Build your own ${BUILDER_NAME[b.type].toLowerCase()}` : product.name}</p>
          <p className="mt-1 text-char-600">{describeBuild(catalog, { ...product, build: { ...b, own: true } }, build) || "Nothing picked yet"}</p>
          {!b.own && priced.summary && <p className="mt-1 text-xs font-bold text-tomato-700">Changes: {priced.summary}</p>}
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        {product.variants.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <button key={v.id} onClick={() => setVariantId(v.id)} className={`rounded-lg px-3 py-2 text-sm font-bold ${v.id === variantId ? "bg-char text-cream" : "bg-char-50"}`}>
                {v.name} · {v.price}
              </button>
            ))}
          </div>
        )}
        {groups.map((g) => (
          <section key={g.key}>
            <h3 className="mb-1.5 flex items-baseline gap-2 text-sm font-extrabold uppercase tracking-wide">
              {g.label}
              <span className="text-xs font-semibold normal-case tracking-normal text-char-400">{g.mode === "ONE" ? "pick one" : g.mode === "SHARE" ? `up to ${g.maxPick}, tap again for more of one` : "tap to add, again for extra"}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {opts
                .filter((o) => o.group === g.key)
                .map((o) => {
                  const n = build[o.id] ?? 0;
                  const changed = !b.own && n !== (b.defaults[o.id] ?? 0);
                  return (
                    <div key={o.id} className={`relative flex items-center rounded-xl border-2 transition ${n ? "border-tomato bg-tomato/5" : changed ? "border-dashed border-char-300" : "border-char-100 bg-white"}`}>
                      <button onClick={() => tap(g, o)} className="flex min-w-0 flex-1 items-center gap-2 p-1.5 pr-2 text-left active:scale-[.97]">
                        <Thumb o={o} />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-bold leading-tight [overflow-wrap:break-word]">{o.name}</span>
                          <span className={`block text-[11px] font-semibold ${n ? "text-tomato-700" : "text-char-400"}`}>{sub(g, o)}</span>
                        </span>
                      </button>
                      {n > 0 && g.mode !== "ONE" && (
                        <button onClick={() => minus(o)} aria-label={`Less ${o.name}`} className="absolute -left-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-char text-base font-bold leading-none text-cream shadow ring-2 ring-white">
                          −
                        </button>
                      )}
                      {n > 1 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-tomato px-1.5 text-[11px] font-extrabold text-white">{g.mode === "SHARE" ? glassShare(n, parts(g.key)) : `${n}×`}</span>}
                    </div>
                  );
                })}
            </div>
          </section>
        ))}

        <input className="input" placeholder={b.type === "JUICE" ? "Note: no straw, extra cold…" : "Note: cut in half, extra toasted…"} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        {(warn || !priced.valid) && <p className="text-sm font-bold text-tomato">{warn ?? priced.error}</p>}
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-xl bg-char-50">
            <button className="h-12 w-12 text-xl font-bold disabled:opacity-30" disabled={qty <= 1} onClick={() => setQty(qty - 1)} aria-label="One less">−</button>
            <span className="w-8 text-center text-lg font-bold">{qty}</span>
            <button className="h-12 w-12 text-xl font-bold" onClick={() => setQty(Math.min(50, qty + 1))} aria-label="One more">+</button>
          </div>
          <button disabled={!priced.valid} onClick={() => onConfirm(line)} className="btn-primary h-12 flex-1 text-lg disabled:opacity-40">
            {confirmLabel} · {priced.valid ? money(priced.unitPrice * qty) : "—"}
          </button>
        </div>
      </div>
    </div>
  );
}
