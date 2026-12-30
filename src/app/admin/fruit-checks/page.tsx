import Link from "next/link";
import { Badge, Card, PageHeader, Stat, Table } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { fruitAiKey } from "@/lib/fruitCheck";
import { FRUITS, fruitById, headline, type Verdict } from "@/lib/fruits";
import { fmtDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fruit checks" };

const DAYS = [1, 7, 30, 90];
const good = (c: { today: string; tomorrow: string }) => c.today === "YES" || c.tomorrow === "YES";
const reject = (c: { today: string; tomorrow: string }) => c.today === "NO" && c.tomorrow === "NO";
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "—");
const TONE = { good: "good", later: "info", ok: "warn", bad: "bad" } as const;

/** Purchases & suppliers → Fruit checks: what staff checked with the camera at the market, by market and by fruit */
export default async function FruitChecks({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const days = DAYS.includes(Number(sp.d)) ? Number(sp.d) : 7;
  const fruit = FRUITS.some((f) => f.id === sp.f) || sp.f === "other" ? sp.f! : null;
  const since = new Date(Date.now() - days * 86_400_000);
  const [checks, key] = await Promise.all([
    db.fruitCheck.findMany({
      where: { createdAt: { gte: since }, ...(fruit ? { fruit } : {}) },
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: {
        id: true,
        createdAt: true,
        staffName: true,
        fruit: true,
        fruitName: true,
        today: true,
        tomorrow: true,
        score: true,
        ripeness: true,
        good: true,
        bad: true,
        confidence: true,
        place: true,
        bought: true,
        supplier: { select: { name: true } },
      },
    }),
    fruitAiKey(),
  ]);
  const withPhoto = new Set((await db.fruitCheck.findMany({ where: { id: { in: checks.slice(0, 200).map((c) => c.id) }, photo: { not: null } }, select: { id: true } })).map((c) => c.id));
  const where = (c: (typeof checks)[number]) => c.supplier?.name ?? (c.place?.trim() || "Market (not named)");

  // by market / supplier, and by fruit
  const group = (keyOf: (c: (typeof checks)[number]) => string) => {
    const m = new Map<string, { n: number; good: number; reject: number; score: number; bought: number; boughtBad: number }>();
    for (const c of checks) {
      const k = keyOf(c);
      const g = m.get(k) ?? { n: 0, good: 0, reject: 0, score: 0, bought: 0, boughtBad: 0 };
      g.n++;
      g.score += c.score;
      if (good(c)) g.good++;
      if (reject(c)) g.reject++;
      if (c.bought) g.bought++;
      if (c.bought && reject(c)) g.boughtBad++;
      m.set(k, g);
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n);
  };
  const byPlace = group(where);
  const byFruit = group((c) => c.fruit);
  const total = checks.length;
  const goodN = checks.filter(good).length;
  const bought = checks.filter((c) => c.bought);
  const boughtBad = bought.filter(reject).length;
  const q = (o: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    const d = o.d ?? days;
    const f = "f" in o ? o.f : fruit;
    if (d !== 7) p.set("d", String(d));
    if (f) p.set("f", String(f));
    const s = p.toString();
    return `/admin/fruit-checks${s ? `?${s}` : ""}`;
  };
  const chip = (on: boolean) => `rounded-full px-3 py-1 text-sm font-bold ${on ? "bg-char text-white" : "bg-char-50 text-char-600 hover:bg-char-100"}`;

  return (
    <div>
      <PageHeader
        title="Fruit checks"
        sub={
          <>
            <Link href="/admin/purchases" className="underline">
              Purchases & suppliers
            </Link>{" "}
            → what staff checked with the phone camera at the market (Staff app → Fruit check)
          </>
        }
        actions={
          !key && (
            <Link href="/admin/settings#fruit" className="btn-primary">
              Switch on Fruit check
            </Link>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {DAYS.map((d) => (
          <Link key={d} href={q({ d })} className={chip(d === days)}>
            {d === 1 ? "Last 24 hours" : `Last ${d} days`}
          </Link>
        ))}
        <span className="mx-1 w-px bg-char-100" />
        <Link href={q({ f: null })} className={chip(!fruit)}>
          All fruit
        </Link>
        {FRUITS.map((f) => (
          <Link key={f.id} href={q({ f: f.id })} className={chip(fruit === f.id)}>
            {f.emoji} {f.name}
          </Link>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Fruits checked" value={total} />
        <Stat label="Good for juice (today or tomorrow)" value={pct(goodN, total)} sub={`${goodN} of ${total}`} tone={total && goodN / total >= 0.6 ? "good" : undefined} />
        <Stat label="Bought" value={bought.length} sub={total ? `${pct(bought.length, total)} of checked` : undefined} />
        <Stat label="Bought though it said Don't buy" value={boughtBad} tone={boughtBad ? "bad" : "good"} sub={boughtBad ? "Ask the buyer why" : "None"} />
      </div>

      {total === 0 ? (
        <Card>
          <p className="text-char-500">
            No fruit checked {days === 1 ? "in the last 24 hours" : `in the last ${days} days`}
            {fruit ? ` for ${fruitById(fruit)?.name ?? fruit}` : ""}. Staff open <b>Staff app → Fruit check</b> on their phone at the market and point the camera at each fruit.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 2xl:grid-cols-2">
            <Card title="By market or supplier">
              <Table head={["Where", "Checked", "Good", "Don't buy", "Avg quality", "Bought", ""]}>
                {byPlace.map(([k, g]) => (
                  <tr key={k}>
                    <td className="font-bold">{k}</td>
                    <td>{g.n}</td>
                    <td>
                      <Badge tone={g.good / g.n >= 0.6 ? "good" : g.good / g.n >= 0.35 ? "warn" : "bad"}>{pct(g.good, g.n)}</Badge>
                    </td>
                    <td>{pct(g.reject, g.n)}</td>
                    <td>{(g.score / g.n).toFixed(1)}/10</td>
                    <td>{g.bought}</td>
                    <td>{g.boughtBad > 0 && <Badge tone="bad">{g.boughtBad} bought bad</Badge>}</td>
                  </tr>
                ))}
              </Table>
            </Card>
            <Card title="By fruit">
              <Table head={["Fruit", "Checked", "Good", "Don't buy", "Avg quality", "Bought"]}>
                {byFruit.map(([k, g]) => {
                  const f = fruitById(k);
                  return (
                    <tr key={k}>
                      <td className="whitespace-nowrap font-bold">
                        <Link href={q({ f: k })} className="hover:underline">
                          {f ? `${f.emoji} ${f.name}` : "Other fruit"}
                        </Link>
                      </td>
                      <td>{g.n}</td>
                      <td>
                        <Badge tone={g.good / g.n >= 0.6 ? "good" : g.good / g.n >= 0.35 ? "warn" : "bad"}>{pct(g.good, g.n)}</Badge>
                      </td>
                      <td>{pct(g.reject, g.n)}</td>
                      <td>{(g.score / g.n).toFixed(1)}/10</td>
                      <td>{g.bought}</td>
                    </tr>
                  );
                })}
              </Table>
            </Card>
          </div>

          <Card title={`Every check${total > 200 ? " (latest 200)" : ""}`}>
            <ul className="divide-y divide-char-50">
              {checks.slice(0, 200).map((c) => {
                const h = headline(c.today as Verdict, c.tomorrow as Verdict);
                const f = fruitById(c.fruit);
                return (
                  <li key={c.id} className="flex gap-3 py-3">
                    {withPhoto.has(c.id) ? (
                      <a href={`/api/staff/fruit-check/${c.id}`} target="_blank" rel="noreferrer" className="shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/staff/fruit-check/${c.id}`} alt={c.fruitName} loading="lazy" width={72} height={72} className="h-[72px] w-[72px] rounded-lg object-cover" />
                      </a>
                    ) : (
                      <span className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-lg bg-char-50 text-3xl" aria-hidden>
                        {f?.emoji ?? "🍽️"}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={TONE[h.tone]}>
                          {h.icon} {h.text}
                        </Badge>
                        <span className="font-bold">{c.fruitName}</span>
                        <span className="text-sm text-char-500">
                          {c.score}/10{c.ripeness ? ` · ${c.ripeness}` : ""}
                          {c.confidence === "LOW" ? " · AI not sure" : ""}
                        </span>
                        {c.bought && <Badge tone={reject(c) ? "bad" : "good"}>✓ Bought</Badge>}
                      </div>
                      {(c.good.length > 0 || c.bad.length > 0) && (
                        <p className="mt-1 text-sm text-char-600">
                          {c.good.map((g) => `✓ ${g}`).join("  ")}
                          {c.good.length > 0 && c.bad.length > 0 ? "  " : ""}
                          {c.bad.map((b) => `✕ ${b}`).join("  ")}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs text-char-400">
                        {fmtDateTime(c.createdAt)} · {c.staffName} · {where(c)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
      <p className="mt-4 text-xs text-char-400">The camera sees the outside of one side of the fruit; staff also do the hand check it shows. Photos are kept for 90 days.</p>
    </div>
  );
}
