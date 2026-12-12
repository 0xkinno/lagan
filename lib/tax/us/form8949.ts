import Decimal from "decimal.js";
import { isoDate, DEFAULT_TZ } from "./holding";
import type { Matched } from "../../ledger/types";

/** Boxes for digital assets with no Form 1099-DA, from the IRS Form 8949 instructions (2025): short I, long L. */
export const BOX = { short: "I", long: "L" } as const;

export type Row8949 = {
  part: "I" | "II";
  box: "I" | "L";
  description: string;
  acquired: string;
  sold: string;
  proceeds: string;
  basis: string;
  code: string;
  adjustment: string;
  gain: string;
  term: "short" | "long";
  ref: string;
};

const cents = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);

export function fmtUnits(units: bigint, decimals: number): string {
  const s = units.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = decimals ? s.slice(-decimals).replace(/0+$/, "") : "";
  return frac ? `${whole}.${frac}` : whole;
}

/** One row per disposal and term. Several lots on different dates collapse to VARIOUS. Rounding happens only here. */
export function toRows(
  matched: Matched[],
  meta: (mint: string) => { symbol: string; decimals: number },
  tz = DEFAULT_TZ,
): Row8949[] {
  const groups = new Map<string, Matched[]>();
  for (const m of matched) {
    const k = `${m.disposalId}|${m.term}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(m);
  }
  const rows: Row8949[] = [];
  for (const g of groups.values()) {
    const first = g[0];
    const units = g.reduce((a, m) => a + m.units, 0n);
    const proceeds = g.reduce((a, m) => a.add(m.proceedsUsd), new Decimal(0));
    const basis = g.reduce((a, m) => a.add(m.basisUsd), new Decimal(0));
    const dates = new Set(g.map((m) => isoDate(m.acquiredAt, tz)));
    const { symbol, decimals } = meta(first.mint);
    const p = new Decimal(cents(proceeds));
    const b = new Decimal(cents(basis));
    rows.push({
      part: first.term === "short" ? "I" : "II",
      box: BOX[first.term],
      description: `${fmtUnits(units, decimals)} ${symbol} (${first.mint.slice(0, 4)}...${first.mint.slice(-4)})`,
      acquired: dates.size === 1 ? [...dates][0] : "VARIOUS",
      sold: isoDate(first.soldAt, tz),
      proceeds: p.toFixed(2),
      basis: b.toFixed(2),
      code: "",
      adjustment: "",
      gain: p.sub(b).toFixed(2),
      term: first.term,
      ref: first.ref,
    });
  }
  return rows.sort((a, b) => a.sold.localeCompare(b.sold));
}

export function toCsv(rows: Row8949[], meta: { wallet: string; generatedAt: string }): string {
  const head = `# Lagan Form 8949 worksheet. Data by CoinGecko API (https://www.coingecko.com/en/api). Wallet ${meta.wallet}. Generated ${meta.generatedAt} UTC. Not tax advice.`;
  const cols = ["Part", "Box", "(a) Description", "(b) Date acquired", "(c) Date sold", "(d) Proceeds", "(e) Cost basis", "(f) Code", "(g) Adjustment", "(h) Gain or (loss)", "Transaction"];
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return [head, cols.join(","), ...rows.map((r) => [r.part, r.box, r.description, r.acquired, r.sold, r.proceeds, r.basis, r.code, r.adjustment, r.gain, r.ref].map(esc).join(","))].join("\n");
}
