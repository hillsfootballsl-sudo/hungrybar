"use client";
import { useState, useTransition } from "react";
import { sendTestSms } from "@/lib/actions/admin";

export function SmsTest() {
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-3 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await sendTestSms(phone);
          setMsg(r.ok ? { ok: true, text: "Sent ✓ Check the phone." } : { ok: false, text: r.error });
        });
      }}
    >
      <input className="input w-48" inputMode="tel" placeholder="07X XXX XXXX" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Phone for test SMS" />
      <button className="btn-ghost btn-sm" disabled={pending || phone.replace(/\D/g, "").length < 9}>
        {pending ? "Sending…" : "Send test SMS"}
      </button>
      {msg && <span className={`text-sm font-bold ${msg.ok ? "text-basil" : "text-tomato"}`}>{msg.text}</span>}
    </form>
  );
}
