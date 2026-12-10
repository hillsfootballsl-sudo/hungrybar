"use client";
// "Install the app" support shared by the customer app and the staff app.
// Android / Chrome: the browser's own install prompt. iPhone / iPad: show how to add it to the home screen.
import { useCallback, useEffect, useState } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export const installState: { deferred: BIPEvent | null; iosHelp: boolean } = { deferred: null, iosHelp: false };
const subs = new Set<() => void>();
export const emitInstall = () => subs.forEach((f) => f());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installState.deferred = e as BIPEvent;
    emitInstall();
  });
  window.addEventListener("appinstalled", () => {
    installState.deferred = null;
    emitInstall();
  });
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}
export function isIos() {
  if (typeof navigator === "undefined") return false;
  // iPads say "Macintosh" since iPadOS 13: tell them apart by the touch screen
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** Install-the-app support: Android/Chrome uses the native prompt; iPhone gets instructions. */
export function useInstall() {
  const [, force] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    subs.add(f);
    setMounted(true);
    return () => {
      subs.delete(f);
    };
  }, []);
  const canShow = mounted && !isStandalone() && (!!installState.deferred || isIos());
  const prompt = useCallback(async () => {
    if (installState.deferred) {
      await installState.deferred.prompt();
      await installState.deferred.userChoice.catch(() => null);
      installState.deferred = null;
      emitInstall();
    } else if (isIos()) {
      installState.iosHelp = true;
      emitInstall();
    }
  }, []);
  return { canShow, prompt, iosHelp: installState.iosHelp, native: mounted && !!installState.deferred, mounted };
}

export function closeIosHelp() {
  installState.iosHelp = false;
  emitInstall();
}
