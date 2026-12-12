import Decimal from "decimal.js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Matched } from "../../ledger/types";
import { fmtUnits, type Row8949 } from "./form8949";

const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const iso = (t: number) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 19);

/** Koinly Universal CSV, one row per matched sale. Net Worth carries the USD proceeds so the app never assumes $0.00. */
export function toKoinlyCsv(matched: Matched[], meta: (mint: string) => { symbol: string; decimals: number }): string {
  const cols = ["Date", "Sent Amount", "Sent Currency", "Received Amount", "Received Currency", "Fee Amount", "Fee Currency", "Net Worth Amount", "Net Worth Currency", "Label", "Description", "TxHash"];
  const rows = matched.map((m) => {
    const { symbol, decimals } = meta(m.mint);
    return [iso(m.soldAt), fmtUnits(m.units, decimals), symbol, m.proceedsUsd.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2), "USD", "", "", m.proceedsUsd.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2), "USD", "", `Lagan sale ${m.mint.slice(0, 4)}...${m.mint.slice(-4)}`, m.ref];
  });
  return [cols.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}

export async function sha256Hex(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A plain PDF of the Form 8949 lines. The footer carries the SHA-256 of the CSV, so an edited export no longer matches. */
export async function toPdf(rows: Row8949[], meta: { wallet: string; generatedAt: string; csvHash: string }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792, M = 40;
  const cols: [string, number][] = [["Pt", 24], ["Box", 28], ["Description", 190], ["Acquired", 62], ["Sold", 62], ["Proceeds", 58], ["Basis", 58], ["Gain/(loss)", 62]];
  let page = pdf.addPage([W, H]); let y = H - M;
  const head = () => {
    page.drawText("Form 8949 worksheet", { x: M, y, size: 16, font: bold }); y -= 16;
    page.drawText(`Wallet ${meta.wallet}`, { x: M, y, size: 8, font }); y -= 11;
    page.drawText(`Generated ${meta.generatedAt} UTC. Data by CoinGecko API. Not tax advice.`, { x: M, y, size: 8, font }); y -= 20;
    let x = M; for (const [c, w] of cols) { page.drawText(c, { x, y, size: 7.5, font: bold }); x += w; } y -= 4;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: .6, color: rgb(.2, .2, .2) }); y -= 11;
  };
  head();
  for (const r of rows) {
    if (y < M + 40) { page = pdf.addPage([W, H]); y = H - M; head(); }
    const vals = [r.part, r.box, r.description.length > 46 ? r.description.slice(0, 45) + "..." : r.description, r.acquired, r.sold, r.proceeds, r.basis, r.gain];
    let x = M; vals.forEach((v, i) => { page.drawText(v, { x, y, size: 7.5, font }); x += cols[i][1]; }); y -= 11;
  }
  const last = pdf.getPages()[pdf.getPageCount() - 1];
  last.drawText(`CSV sha256 ${meta.csvHash}`, { x: M, y: M - 14, size: 6.5, font });
  return pdf.save();
}
