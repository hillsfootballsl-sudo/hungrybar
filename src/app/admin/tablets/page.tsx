import { Card, PageHeader } from "@/components/admin/ui";
import { PrintButton } from "@/components/admin/PrintButton";
import { QrImage } from "@/components/admin/QrImage";
import { siteUrl } from "@/lib/env";
import { kitchenRouting } from "@/lib/kitchen";
import { kitchenSections } from "@/lib/kot";
import { staffTargets } from "@/lib/staffApp";

export const metadata = { title: "Staff app & tablets" };

const WHO: Record<string, string> = {
  pos: "Front counter tablet",
  kitchen: "Kitchen tablet (one screen for everything)",
  rider: "Rider phones",
  admin: "Manager tablet or laptop",
  reports: "Owner's tablet or phone (owner only)",
};

export default async function StaffAppSetup() {
  const { k } = await kitchenRouting();
  const sections = kitchenSections(k);
  const targets = staffTargets(sections);
  const base = siteUrl();
  const host = base.replace(/^https?:\/\//, "");
  return (
    <div>
      <PageHeader
        title="Staff app & tablets"
        sub={
          <>
            Hungry Bar Staff is a separate app for your tablets and phones: POS,
            kitchen screens, rider, back office and reports. The customer app
            stays as it is; customers never see these screens.
          </>
        }
        actions={<PrintButton label="🖨️ Print the QR codes" />}
      />
      <Card title="Set up a tablet or phone (about 1 minute)">
        <ol className="space-y-3 text-sm">
          <Step n={1}>
            On the tablet, open the camera and scan the QR code for where it
            will be used (below). Or open <b>{host}/staff</b> in Chrome
            (Android) or Safari (iPad / iPhone).
          </Step>
          <Step n={2}>Sign in with your name and PIN.</Step>
          <Step n={3}>
            Tap <b>Install Hungry Bar Staff</b>. On iPad / iPhone: <b>Share</b>{" "}
            → <b>Add to Home Screen</b>. The <b>HB Staff</b> icon (dark, with
            STAFF on it) appears next to your other apps.
          </Step>
          <Step n={4}>
            Open HB Staff from the home screen. It goes straight to that
            tablet&apos;s screen, every time. Change it any time from the ⌂
            button → <b>This device</b>. (On iPad / iPhone the app is kept
            separate from Safari: the first time, sign in again inside the app
            and pick its screen under <b>This device</b>.)
          </Step>
        </ol>
        <div className="mt-4 rounded-xl bg-cream-100 p-3 text-sm text-char-600">
          <p className="font-bold text-char">Good to know</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              Kitchen sections: put one tablet in each area and scan that
              section&apos;s code. Each one shows and rings only for its own
              items; the POS still sees every order.
            </li>
            <li>
              The screen stays on while the POS or a kitchen screen is open.
              Keep the tablets plugged in, and tap the screen once after opening
              so the new-order ring can play.
            </li>
            <li>
              A sign-in lasts 14 days on that device. <b>Switch user</b> is on
              the ⌂ home screen.
            </li>
            <li>
              Everyone only sees what their role allows: kitchen staff see the
              kitchen, riders the rider app, and only the owner sees Reports.
            </li>
          </ul>
        </div>
      </Card>
      <div className="print-area w-full">
        <h2 className="mb-3 mt-8 font-condensed text-2xl uppercase print:mt-0">
          Hungry Bar Staff: a QR code for each spot
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 print:grid-cols-3">
          <section className="card break-inside-avoid p-4 text-center">
            <p className="text-3xl" aria-hidden>
              📱
            </p>
            <p className="font-bold">Any device</p>
            <p className="mb-3 text-xs text-char-400">
              Shows the staff menu; each person picks
            </p>
            <QrImage text={`${base}/staff`} label="QR code for the staff app" />
            <p className="mt-2 text-xs font-bold text-char-500">{host}/staff</p>
          </section>
          {targets.map((t) => (
            <section
              key={t.id}
              className="card break-inside-avoid p-4 text-center"
            >
              <p className="text-3xl" aria-hidden>
                {t.icon}
              </p>
              <p className="font-bold">{t.label}</p>
              <p className="mb-3 text-xs text-char-400">
                {WHO[t.id] ?? "Tablet in that kitchen area"}
              </p>
              <QrImage
                text={`${base}/staff?setup=${encodeURIComponent(t.id)}`}
                label={`QR code: this device opens ${t.label}`}
              />
              <p className="mt-2 text-xs text-char-500">
                Opens {t.label} every time the app starts.
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-tomato font-bold text-white">
        {n}
      </span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}
