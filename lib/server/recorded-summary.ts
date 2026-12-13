import "server-only";
import fs from "node:fs";
import path from "node:path";
import { buildLedger } from "@/lib/ledger/build";
import { fmtUnits } from "@/lib/tax/us/form8949";
import { feeMap } from "@/lib/ledger/fees";

export type Summary = {
  wallet: string; recordedAt: string; trades: number; tokens: number; realized: string; markedLoss: string; disposals: number; questions: number; rows: number;
  top: { symbol: string; held: string; basis: string; marked: string | null }[];
};
const fmt = (d: { toFixed(n: number): string }) => Number(d.toFixed(2)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Headline figures of the recorded sample, computed on the server from the same JSON and the same engine the browser uses. */
export function recordedSummary(): Summary | null {
  try {
    const r = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/recorded/judge.json"), "utf8"));
    const L = buildLedger(r.wallet, r.trades, r.tokens, { includeAnomalous: true, transfers: r.transfers, fees: feeMap(r.trades, r.fees) });
    const q = new Set(L.reviews.filter((x) => (x.kind === "inflow" || x.kind === "outflow") && x.counterparty).map((x) => `${x.kind}:${x.counterparty}`)).size;
    const sign = (n: string) => (n.startsWith("-") ? `-$${n.slice(1)}` : `$${n}`);
    return {
      wallet: r.wallet, recordedAt: r.recordedAt, trades: r.trades.length, tokens: Object.keys(r.tokens).length,
      realized: sign(fmt(L.totals.realizedYear)), markedLoss: `$${fmt(L.totals.markedLoss)}`, disposals: L.totals.disposalsYear, questions: q, rows: L.rows.length,
      top: L.positions.filter((p) => p.heldUnits > 0n).slice(0, 6).map((p) => ({ symbol: p.symbol, held: fmtUnits(p.heldUnits, p.decimals).slice(0, 12), basis: `$${fmt(p.heldBasis)}`, marked: p.markedValue ? `$${fmt(p.markedValue)}` : null })),
    };
  } catch { return null; }
}
