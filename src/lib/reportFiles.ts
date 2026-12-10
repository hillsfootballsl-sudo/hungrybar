// Browser-only: builds the Excel workbook and the PDF for the owner reports.
// Both libraries are loaded only when someone presses the button.
import type { Report } from "./reportTypes";
import { dateTime, filterSummary, highlights, num } from "./reportTypes";
import { buildSections, fileName, fmtCell, fmtValue, type Cell, type Fmt, type SectionId, type XSection } from "./reportExport";

// ───────────────── Excel ─────────────────

export async function makeExcel(r: Report, ids: SectionId[]) {
  const { makeXlsx } = await import("./xlsx");
  type C = import("./xlsx").XCell;
  const sections = buildSections(r, ids);
  const about: C[][] = [
    [{ s: `${r.businessName} business report`, style: "title" }],
    ["Period", r.range.label],
    ["Dates", `${r.range.from} to ${r.range.to} (${r.range.days} days)`],
    ["Filters", filterSummary(r.filters)],
    ["Compared with", r.compareRange ? `${r.compareRange.label} (${r.compareRange.from} to ${r.compareRange.to})` : "Not compared"],
    ["Made", dateTime(r.generatedAt)],
    [{ s: "Sales count accepted orders by the time they were placed; cancelled orders are left out. Phone numbers are partly hidden.", style: "note" }],
    [],
    [{ s: "In plain words", style: "bold" }],
    ...highlights(r).map((h) => ["•", h] as C[]),
  ];
  const sheets = [{ name: "About", rows: about }];
  for (const s of sections) {
    const rows: C[][] = [[{ s: s.title, style: "title" }], [{ s: s.intro, style: "note" }], []];
    const bold = new Set<number>();
    for (const t of s.tiles) rows.push([{ s: t.label, style: "bold" }, t.value, t.sub ?? ""]);
    if (s.bullets?.length && s.id !== "overview") {
      rows.push([]);
      for (const b of s.bullets) rows.push([b]);
    }
    for (const c of s.charts) {
      if (c.kind === "columns" && s.tables.some((t) => t.rows.length === c.rows.length)) continue; // same as a table below
      rows.push([], [{ s: c.title, style: "bold" }], [{ s: "", style: "head" }, { s: "Value", style: "head" }]);
      for (const x of c.rows) rows.push([x.label, { v: x.value, f: c.fmt }]);
    }
    for (const t of s.tables) {
      rows.push([], [{ s: t.title, style: "bold" }]);
      if (t.note) rows.push([{ s: t.note, style: "note" }]);
      rows.push(t.head.map((h) => ({ s: h || " ", style: "head" as const })));
      for (const row of t.rows) rows.push(row.map((c, i) => toX(c, t.fmt[i])));
      if (t.total) {
        bold.add(rows.length);
        rows.push(t.total.map((c, i) => toX(c, t.fmt[i])));
      }
    }
    sheets.push({ name: s.title, rows, bold } as never);
  }
  const bytes = makeXlsx(sheets);
  return new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

function toX(c: import("./reportExport").Cell, f: Fmt): import("./xlsx").XCell {
  if (c == null) return null;
  if (typeof c === "string") return c;
  if (typeof c === "number") return { v: c, f: f === "txt" ? "num" : f };
  return c;
}

// ───────────────── PDF ─────────────────

const W = 210;
const H = 297;
const M = 14;
const CW = W - M * 2;
const INK: [number, number, number] = [38, 38, 38];
const GREY: [number, number, number] = [110, 110, 110];
const TOMATO: [number, number, number] = [238, 66, 36];
const BLUE: [number, number, number] = [37, 125, 224];
const PAPER: [number, number, number] = [246, 243, 238];

/** Standard PDF fonts only know Latin-1; swap the few fancy characters we use */
function clean(s: string) {
  return s
    .replace(/[–—−]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/▲/g, "+")
    .replace(/▼/g, "-")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/→/g, "->")
    .replace(/★/g, "*")
    .replace(/•••/g, "***")
    .replace(/•/g, "·")
    .replace(/✓/g, "")
    .replace(/[^\u0000-ÿ]/g, "")
    .replace(/\s+$/g, "");
}
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** The logo, shrunk to 240px JPEG on the cover's dark colour: keeps a short PDF small enough to share */
async function logoData(): Promise<string | null> {
  try {
    const res = await fetch("/brand/logo.png");
    if (!res.ok) return null;
    const bmp = await createImageBitmap(await res.blob());
    const size = 240;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    if (!g) return null;
    g.fillStyle = `rgb(${INK.join(",")})`;
    g.fillRect(0, 0, size, size);
    const k = Math.min(size / bmp.width, size / bmp.height);
    g.drawImage(bmp, (size - bmp.width * k) / 2, (size - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    return c.toDataURL("image/jpeg", 0.85);
  } catch {
    return null;
  }
}

export async function makePdf(r: Report, ids: SectionId[]) {
  const [{ jsPDF }, at, logo] = await Promise.all([import("jspdf"), import("jspdf-autotable"), logoData()]);
  const autoTable = (at.autoTable ?? at.default) as typeof at.autoTable;
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: clean(`${r.businessName} report - ${r.range.label}`), subject: "Business report", author: r.businessName, creator: r.businessName });
  const sections = buildSections(r, ids);
  let y = 0;

  const text = (s: string, x: number, yy: number, o: { size?: number; bold?: boolean; color?: [number, number, number]; align?: "left" | "right" | "center"; maxW?: number } = {}) => {
    doc.setFont("helvetica", o.bold ? "bold" : "normal");
    doc.setFontSize(o.size ?? 9);
    doc.setTextColor(...(o.color ?? INK));
    const t = clean(s);
    if (o.maxW) {
      const lines = doc.splitTextToSize(t, o.maxW) as string[];
      doc.text(lines, x, yy, { align: o.align ?? "left" });
      return lines.length;
    }
    doc.text(t, x, yy, { align: o.align ?? "left" });
    return 1;
  };
  const ensure = (h: number) => {
    if (y + h > H - 18) {
      doc.addPage();
      y = 16;
    }
  };

  // ── cover band ──
  doc.setFillColor(...INK);
  doc.rect(0, 0, W, 40, "F");
  doc.setFillColor(...TOMATO);
  doc.rect(0, 40, W, 1.6, "F");
  if (logo) {
    try {
      doc.addImage(logo, "JPEG", M, 8, 24, 24);
    } catch {
      /* no logo, no problem */
    }
  }
  text(r.businessName, M + (logo ? 29 : 0), 18, { size: 20, bold: true, color: [255, 255, 255] });
  text("Business report", M + (logo ? 29 : 0), 25, { size: 11, color: [230, 225, 218] });
  text(r.range.label, W - M, 16, { size: 14, bold: true, color: [255, 255, 255], align: "right" });
  text(filterSummary(r.filters), W - M, 22.5, { size: 8.5, color: [230, 225, 218], align: "right" });
  if (r.compareRange) text(`Compared with ${r.compareRange.label}`, W - M, 27.5, { size: 8.5, color: [230, 225, 218], align: "right" });
  text(`Made ${dateTime(r.generatedAt)}`, W - M, 32.5, { size: 8, color: [180, 175, 168], align: "right" });
  y = 50;
  text(`Includes: ${sections.map((s) => s.title).join(", ")}`, M, y, { size: 8.5, color: GREY, maxW: CW });
  y += 7;

  sections.forEach((s, si) => {
    if (si > 0) {
      doc.addPage();
      y = 16;
    }
    drawSection(s);
  });

  function drawSection(s: XSection) {
    // title
    ensure(30);
    doc.setFillColor(...TOMATO);
    doc.rect(M, y - 5.2, 2.2, 7, "F");
    text(s.title, M + 5, y, { size: 16, bold: true });
    y += 6;
    const n = text(s.intro, M, y, { size: 9, color: GREY, maxW: CW });
    y += n * 4 + 3;

    // tiles, four to a row
    const tw = (CW - 3 * 3) / 4;
    for (let i = 0; i < s.tiles.length; i += 4) {
      ensure(22);
      s.tiles.slice(i, i + 4).forEach((t, j) => {
        const x = M + j * (tw + 3);
        doc.setFillColor(...PAPER);
        doc.roundedRect(x, y, tw, 19, 2, 2, "F");
        text(t.label.toUpperCase(), x + 3, y + 5, { size: 6.5, bold: true, color: GREY, maxW: tw - 6 });
        text(t.value, x + 3, y + 11.5, { size: 12, bold: true });
        if (t.sub) text(t.sub, x + 3, y + 16, { size: 6.8, color: GREY });
      });
      y += 22;
    }

    // plain-language points
    if (s.bullets?.length) {
      y += 2;
      ensure(10);
      text(s.id === "overview" ? "In plain words" : "Note", M, y, { size: 11, bold: true });
      y += 5.5;
      for (const b of s.bullets) {
        const lines = doc.splitTextToSize(clean(b), CW - 6) as string[];
        ensure(lines.length * 4.2 + 1.5);
        doc.setFillColor(...TOMATO);
        doc.circle(M + 1.3, y - 1.1, 0.8, "F");
        text(b, M + 5, y, { size: 9, maxW: CW - 6 });
        y += lines.length * 4.2 + 1.5;
      }
      y += 2;
    }

    for (const c of s.charts) drawChart(c);
    for (const t of s.tables) drawTable(t);
  }

  function drawChart(c: XSection["charts"][number]) {
    if (!c.rows.length || c.rows.every((x) => !x.value)) return;
    if (c.kind === "split") {
      const parts = c.rows.filter((x) => x.value > 0);
      const total = parts.reduce((a, x) => a + x.value, 0);
      ensure(14 + Math.ceil(parts.length / 2) * 5);
      text(c.title, M, y + 2, { size: 11, bold: true });
      y += 6;
      let x = M;
      for (const p of parts) {
        const w = (p.value / total) * CW;
        doc.setFillColor(...hex(p.color ?? "#257de0"));
        doc.rect(x, y, Math.max(0.4, w - 0.6), 7, "F");
        if (w > 14) text(`${Math.round((p.value / total) * 100)}%`, x + 1.8, y + 4.8, { size: 7.5, bold: true, color: p.color === "#eda100" ? [11, 11, 11] : [255, 255, 255] });
        x += w;
      }
      y += 11;
      parts.forEach((p, i) => {
        const cx = M + (i % 2) * (CW / 2);
        const cy = y + Math.floor(i / 2) * 5;
        doc.setFillColor(...hex(p.color ?? "#257de0"));
        doc.rect(cx, cy - 2.6, 2.8, 2.8, "F");
        text(`${p.label}: ${fmtValue(p.value, c.fmt)} (${Math.round((p.value / total) * 100)}%)`, cx + 4.5, cy, { size: 8.5 });
      });
      y += Math.ceil(parts.length / 2) * 5 + 4;
      return;
    }
    if (c.kind === "columns") {
      const ch = 44;
      ensure(ch + 16);
      text(c.title, M, y + 2, { size: 11, bold: true });
      y += 6;
      const max = Math.max(...c.rows.map((x) => x.value)) || 1;
      const left = M + 14;
      const w = CW - 14;
      const slot = w / c.rows.length;
      const bw = Math.min(6, Math.max(0.6, slot * 0.7));
      doc.setDrawColor(231, 231, 231);
      doc.setLineWidth(0.2);
      for (const f of [0, 0.5, 1]) {
        const gy = y + ch - ch * f;
        doc.line(left, gy, M + CW, gy);
        text(short(max * f), left - 1.5, gy + 1, { size: 6.5, color: GREY, align: "right" });
      }
      const every = Math.ceil(c.rows.length / 10);
      c.rows.forEach((x, i) => {
        const bh = (x.value / max) * ch;
        const bx = left + i * slot + (slot - bw) / 2;
        doc.setFillColor(...BLUE);
        if (bh > 0) doc.rect(bx, y + ch - bh, bw, bh, "F");
        if (i % every === 0) text(x.label, bx + bw / 2, y + ch + 4, { size: 6.2, color: GREY, align: "center" });
      });
      y += ch + 10;
      return;
    }
    // ranked bars
    const rows = c.rows.slice(0, 12);
    ensure(10 + rows.length * 5.6);
    text(c.title, M, y + 2, { size: 11, bold: true });
    y += 7;
    const max = Math.max(...rows.map((x) => x.value)) || 1;
    const lw = 58;
    const vw = 26;
    const bwMax = CW - lw - vw - 4;
    for (const x of rows) {
      const lbl = doc.splitTextToSize(clean(x.label), lw - 2)[0] as string;
      text(lbl, M, y + 2.6, { size: 8.2 });
      doc.setFillColor(240, 240, 240);
      doc.roundedRect(M + lw, y, bwMax, 3.2, 1.6, 1.6, "F");
      if (x.value > 0) {
        doc.setFillColor(...(x.color ? hex(x.color) : BLUE));
        doc.roundedRect(M + lw, y, Math.max(1.5, (x.value / max) * bwMax), 3.2, 1.6, 1.6, "F");
      }
      text(fmtValue(x.value, c.fmt), M + CW, y + 2.6, { size: 8.2, bold: true, align: "right" });
      y += 5.6;
    }
    y += 4;
  }

  function drawTable(t: XSection["tables"][number]) {
    ensure(22);
    text(t.title, M, y + 2, { size: 11, bold: true });
    y += 4;
    const wide = t.head.length > 8;
    // wide tables: say "Rs" once instead of in every cell, so amounts stay on one line
    const hasRs = wide && t.rows.some((row) => row.some((c) => typeof c === "object" && c?.f === "rs"));
    const note = [t.note, hasRs ? "All amounts are in Rs." : ""].filter(Boolean).join(" ");
    if (note) {
      const n = text(note, M, y + 2.5, { size: 7.8, color: GREY, maxW: CW });
      y += n * 3.4;
    }
    const cellText = (c: Cell) => clean(hasRs && typeof c === "object" && c?.f === "rs" && c.v != null ? (c.v < 0 ? "-" : "") + num(Math.abs(c.v)) : fmtCell(c));
    const right = new Set(["rs", "num", "pct", "dec", "min"]);
    const columnStyles: Record<number, { halign: "right" | "left" }> = {};
    t.fmt.forEach((f, i) => (columnStyles[i] = { halign: right.has(f) ? "right" : "left" }));
    autoTable(doc, {
      startY: y + 2,
      margin: { left: M, right: M, top: 16, bottom: 18 },
      head: [t.head.map(clean)],
      body: t.rows.map((row) => row.map(cellText)),
      foot: t.total ? [t.total.map(cellText)] : undefined,
      showFoot: "lastPage",
      theme: "plain",
      styles: { font: "helvetica", fontSize: wide ? 6.6 : 8, cellPadding: wide ? 1.2 : 1.6, textColor: INK, overflow: "linebreak", valign: "middle" },
      headStyles: { fillColor: INK, textColor: [255, 255, 255], fontStyle: "bold", fontSize: wide ? 6.4 : 7.6 },
      footStyles: { fillColor: [235, 231, 224], textColor: INK, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [249, 247, 244] },
      columnStyles,
      didParseCell: (d) => {
        if (d.section !== "body") {
          d.cell.styles.halign = columnStyles[d.column.index]?.halign ?? "left";
        }
        if (d.section === "body" && d.column.index === 0) d.cell.styles.fontStyle = "bold";
      },
    });
    y = ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable?.finalY ?? y) + 8;
  }

  // footers
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(220, 215, 208);
    doc.setLineWidth(0.2);
    doc.line(M, H - 12, W - M, H - 12);
    text(`${r.businessName} · ${r.range.label} · private owner report`, M, H - 7.5, { size: 7.5, color: GREY });
    text(`Page ${i} of ${pages}`, W - M, H - 7.5, { size: 7.5, color: GREY, align: "right" });
  }
  return { blob: doc.output("blob") as Blob, pages, name: fileName(r, "pdf") };
}

function short(n: number) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : n % 1 ? n.toFixed(1) : String(Math.round(n));
}
