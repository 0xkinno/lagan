import Decimal from "decimal.js";

export type RefTrade = { at: number; priceUsd: string; trader: string; anomalous: boolean };
export type Receipt = { at: number; receiver: string };
export const GATE = { minTrades: 3, maxAgeSec: 120, maxSpreadPct: 6 } as const;

export type Priced =
  | { status: "OBSERVED"; priceUsd: Decimal; trades: number; spreadPct: number; oldestSec: number }
  | { status: "REVIEW"; reason: string };

/** Quality gate decided from the reference alone, never from the result: at least 3 trades, the oldest within 120 s,
 *  spread under 6%. The receiver's own trades and anomalous ones are excluded. Median price. */
export function priceReceipt(r: Receipt, refs: RefTrade[], gate = GATE): Priced {
  const use = refs.filter((t) => t.at <= r.at && r.at - t.at <= gate.maxAgeSec && !t.anomalous && t.trader !== r.receiver);
  if (use.length < gate.minTrades) return { status: "REVIEW", reason: `only ${use.length} usable reference trades in the ${gate.maxAgeSec} s before the receipt` };
  const px = use.map((t) => new Decimal(t.priceUsd)).sort((a, b) => a.cmp(b));
  const lo = px[0], hi = px[px.length - 1];
  const spread = hi.sub(lo).div(lo).mul(100).toNumber();
  if (spread >= gate.maxSpreadPct) return { status: "REVIEW", reason: `reference spread ${spread.toFixed(1)}% is not under ${gate.maxSpreadPct}%` };
  const mid = px.length % 2 ? px[(px.length - 1) / 2] : px[px.length / 2 - 1].add(px[px.length / 2]).div(2);
  return { status: "OBSERVED", priceUsd: mid, trades: use.length, spreadPct: spread, oldestSec: Math.max(...use.map((t) => r.at - t.at)) };
}
