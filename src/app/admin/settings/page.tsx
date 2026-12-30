import Link from "next/link";
import { FruitAiSetup } from "@/components/admin/FruitAiSetup";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { SmsSetup } from "@/components/admin/SmsSetup";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { fruitAiKey } from "@/lib/fruitCheck";
import { siteUrl, vapidKeys } from "@/lib/env";
import { getAllSettings, getSetting } from "@/lib/settings";
import { smsConfig } from "@/lib/sms";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const [s, packaging, sms, saved, itemCats, fruitKey] = await Promise.all([
    getAllSettings(),
    db.ingredient.findMany({ where: { isPackaging: true, active: true }, select: { id: true, name: true } }),
    smsConfig(),
    getSetting("sms"),
    db.category.findMany({ where: { products: { some: { kind: "ITEM" } } }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
    fruitAiKey(),
  ]);
  const testMode = process.env.NODE_ENV !== "production" || process.env.OTP_TEST_MODE === "true";
  const integrations = [
    [
      "SMS (customer login codes + alerts)",
      sms.provider !== "console"
        ? `✅ ${sms.provider === "notifylk" ? "notify.lk" : "text.lk"}`
        : testMode
          ? "🧪 Test mode — codes shown on screen"
          : "❌ Not connected — customers can't log in",
    ],
    ["PayHere card payments", process.env.PAYHERE_MERCHANT_ID ? (process.env.PAYHERE_SANDBOX === "false" ? "✅ Live" : "🧪 Sandbox") : "⚠️ Not configured"],
    ["Fruit check (free Google AI)", fruitKey ? "✅ On" : "⚠️ Add the free key below"],
    ["Order notifications (push)", vapidKeys() ? "✅ Ready" : "⚠️ Not configured"],
    ["Daily points job (expiry & birthdays)", process.env.CRON_SECRET ? "✅ Scheduled" : "⚠️ Set CRON_SECRET"],
    ["Website address", siteUrl()],
  ];
  return (
    <div>
      <PageHeader title="Settings" />
      <SettingsForm shop={s.shop} hours={s.hours} orders={s.orders} rewards={s.rewards} charity={s.charity} itemCategories={itemCats} packaging={packaging} />
      <section className="card mt-4 p-4">
        <h2 className="mb-2 font-bold">Integrations</h2>
        <ul className="space-y-1 text-sm">
          {integrations.map(([k, v]) => (
            <li key={k} className="flex justify-between border-b border-char-50 py-1"><span>{k}</span><span className="font-bold">{v}</span></li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-char-400">Card payments and notifications are set as variables on the hosting (see README → Going live). SMS can be connected below.</p>
      </section>
      <SmsSetup
        initial={{
          provider: sms.provider,
          userId: sms.source === "env" ? "" : saved.userId,
          senderId: sms.source === "env" ? "" : saved.senderId,
          keyHint: saved.apiKey ? `••••${saved.apiKey.slice(-4)}` : null,
          source: sms.source,
          testMode,
        }}
      />
      <FruitAiSetup keyHint={fruitKey ? `••••${fruitKey.key.slice(-4)}` : null} source={fruitKey?.source ?? "none"} />
      <section className="card mt-4 flex flex-wrap items-center gap-3 p-4 ring-1 ring-tomato/30">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">Start fresh</h2>
          <p className="text-sm text-char-500">Owner only. Clear sales, stock, shifts, staff meals, expenses or customer points to start again from zero. Menu, recipes, staff and settings stay.</p>
        </div>
        <Link href="/admin/start-fresh" className="btn-ghost">Start fresh…</Link>
      </section>
    </div>
  );
}
