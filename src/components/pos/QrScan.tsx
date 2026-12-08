"use client";
// Scans the QR code on a customer's stamp card (their phone number) with the tablet camera.
// Uses the browser's BarcodeDetector (Chrome on Android). A USB/Bluetooth QR scanner also works:
// it types the number into the phone box like a keyboard.
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/staff/ui";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

export function QrScan({ open, onClose, onResult }: { open: boolean; onClose: () => void; onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!BD || !navigator.mediaDevices?.getUserMedia) {
      setError("This browser can't scan QR codes. Type the customer's number instead (or use a QR scanner gun).");
      return;
    }
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    const detector = new BD({ formats: ["qr_code"] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const codes = await detector.detect(video.current);
            const hit = codes.find((c) => c.rawValue.replace(/\D/g, "").length >= 9);
            if (hit) return onResult(hit.rawValue);
          } catch {}
          timer = setTimeout(tick, 250);
        };
        void tick();
      } catch {
        setError("Couldn't open the camera. Allow camera access for this site, or type the number.");
      }
    })();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, onResult]);

  return (
    <Modal open={open} onClose={onClose} title="Scan the customer's card">
      {error ? (
        <p className="rounded-xl bg-cream-100 p-4 text-sm">{error}</p>
      ) : (
        <div className="relative overflow-hidden rounded-xl bg-char">
          <video ref={video} playsInline muted className="aspect-square w-full object-cover" />
          <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-4 border-white/80" />
        </div>
      )}
      <p className="mt-3 text-center text-xs text-char-400">Customer opens hungrybar.lk → Rewards and shows the QR code.</p>
    </Modal>
  );
}
