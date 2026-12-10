"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { closeIosHelp, useInstall } from "@/lib/installPrompt";
import { Icon, Sheet } from "./ui";

export { isIos, isStandalone, useInstall } from "@/lib/installPrompt";

/** Small "get the app" bar on phones + iPhone instructions sheet */
export function InstallBanner() {
  const path = usePathname();
  const i = useInstall();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem("hb2_install_dismissed") === "1";
    } catch {}
    const t = setTimeout(() => setHidden(dismissed), 4000);
    return () => clearTimeout(t);
  }, []);
  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem("hb2_install_dismissed", "1");
    } catch {}
  };
  return (
    <>
      {i.canShow && !hidden && !path.startsWith("/checkout") && (
        <div className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-xl items-center gap-3 rounded-2xl bg-char p-3 text-white shadow-2xl lg:hidden">
          <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl bg-white" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Get the Hungry Bar app</p>
            <p className="text-xs text-white/70">Faster ordering & order alerts</p>
          </div>
          <button onClick={() => { void i.prompt(); dismiss(); }} className="btn-mustard btn-sm">Install</button>
          <button onClick={dismiss} className="p-1 text-white/60" aria-label="Dismiss">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      )}
      <Sheet open={i.iosHelp} onClose={closeIosHelp} label="Install on iPhone">
        <h2 className="h-title">Add Hungry Bar to your iPhone</h2>
        <ol className="mt-4 space-y-3 text-char-600">
          <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-tomato font-bold text-white">1</span>Open this page in <b>Safari</b>.</li>
          <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-tomato font-bold text-white">2</span><span>Tap the <b>Share</b> button <Icon name="share" className="inline h-4 w-4" /> at the bottom.</span></li>
          <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-tomato font-bold text-white">3</span>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
        </ol>
        <p className="mt-4 text-sm text-char-400">Hungry Bar then opens full-screen like an app.</p>
      </Sheet>
    </>
  );
}
