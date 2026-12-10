"use client";
import { useEffect, useState } from "react";
import { fileName, SECTION_LIST, type SectionId } from "@/lib/reportExport";
import type { Report } from "@/lib/reportTypes";
import { filterSummary } from "@/lib/reportTypes";

type Ready = { blob: Blob; name: string; pages: number; url: string };

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function DownloadSheet({ r, current, onClose }: { r: Report; current: SectionId; onClose: () => void }) {
  const [picked, setPicked] = useState<SectionId[]>(SECTION_LIST.map((s) => s.id));
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);
  const [pdf, setPdf] = useState<Ready | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const ids = SECTION_LIST.map((s) => s.id).filter((id) => picked.includes(id));

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  useEffect(() => () => {
    if (pdf) URL.revokeObjectURL(pdf.url);
  }, [pdf]);

  const toggle = (id: SectionId) => {
    setPdf(null);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  async function makePdf() {
    setErr(null);
    setNote(null);
    setBusy("pdf");
    try {
      const { makePdf } = await import("@/lib/reportFiles");
      const out = await makePdf(r, ids);
      setPdf({ ...out, url: URL.createObjectURL(out.blob) });
    } catch (e) {
      console.error(e);
      setErr("Couldn't make the PDF. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  async function makeExcel() {
    setErr(null);
    setNote(null);
    setBusy("xlsx");
    try {
      const { makeExcel } = await import("@/lib/reportFiles");
      save(await makeExcel(r, ids), fileName(r, "xlsx"));
      setNote("Excel file saved to your downloads ✓");
    } catch (e) {
      console.error(e);
      setErr("Couldn't make the Excel file. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  const file = pdf ? new File([pdf.blob], pdf.name, { type: "application/pdf" }) : null;
  const canShare = !!file && typeof navigator !== "undefined" && !!navigator.canShare && navigator.canShare({ files: [file] });
  async function share() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: `${r.businessName} report · ${r.range.label}`, text: `${r.businessName} report for ${r.range.label}` });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr("Sharing didn't work here. Use Download instead.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-char/60 sm:items-center" onClick={onClose} role="dialog" aria-modal="true" aria-label="Download or share this report">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">Download or share</h2>
            <p className="text-sm text-char-500"><b className="text-char">{r.range.label}</b> · {filterSummary(r.filters)}</p>
            <p className="mt-0.5 text-xs text-char-400">Uses the period and filters on the page. Change them there first if needed.</p>
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-xl leading-none text-char-400 hover:bg-char-50" aria-label="Close">×</button>
        </div>

        <fieldset className="mt-4">
          <legend className="label">What to include</legend>
          <div className="mb-2 flex gap-2 text-xs font-bold">
            <button type="button" onClick={() => { setPdf(null); setPicked(SECTION_LIST.map((s) => s.id)); }} className="chip">Everything</button>
            <button type="button" onClick={() => { setPdf(null); setPicked([current]); }} className="chip">Only {SECTION_LIST.find((s) => s.id === current)?.label}</button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SECTION_LIST.map((s) => (
              <label key={s.id} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold ${picked.includes(s.id) ? "border-char bg-char-50" : "border-char-100 text-char-400"}`}>
                <input type="checkbox" checked={picked.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 accent-[#262626]" />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4 rounded-xl bg-[#F6F3EE] p-3">
          <p className="font-bold">📄 PDF</p>
          <p className="text-xs text-char-500">A tidy report to read, print, or send on WhatsApp or email. Phone numbers are partly hidden.</p>
          {!pdf ? (
            <button onClick={makePdf} disabled={!ids.length || !!busy} className="btn-primary mt-2 w-full disabled:opacity-50">{busy === "pdf" ? "Making the PDF…" : "Make the PDF"}</button>
          ) : (
            <div className="mt-2">
              <p className="mb-2 text-xs text-char-500">Ready: {pdf.name} · {pdf.pages} pages · {Math.max(1, Math.round(pdf.blob.size / 1024))} KB</p>
              <div className={`grid gap-2 ${canShare ? "grid-cols-3" : "grid-cols-2"}`}>
                {canShare && <button onClick={share} className="btn-primary">Share</button>}
                <button onClick={() => save(pdf.blob, pdf.name)} className={canShare ? "btn-ghost" : "btn-primary"}>Download</button>
                <a href={pdf.url} target="_blank" rel="noopener" className="btn-ghost text-center">Open</a>
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 rounded-xl bg-[#F6F3EE] p-3">
          <p className="font-bold">📊 Excel</p>
          <p className="text-xs text-char-500">Every table as real numbers, one sheet per section. Opens in Excel or Google Sheets.</p>
          <button onClick={makeExcel} disabled={!ids.length || !!busy} className="btn-ghost mt-2 w-full disabled:opacity-50">{busy === "xlsx" ? "Making the file…" : "Download Excel"}</button>
        </div>
        {note && <p className="mt-3 text-sm font-bold text-basil-600">{note}</p>}
        {err && <p className="mt-3 text-sm font-bold text-tomato-700">{err}</p>}
      </div>
    </div>
  );
}
