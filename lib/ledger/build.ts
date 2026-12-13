import Decimal from "decimal.js";
import { replay } from "./lots";
import { tradesToEvents, type WalletTrade } from "./trades";
import { toRows, fmtUnits, type Row8949 } from "../tax/us/form8949";
import { DEFAULT_TZ, ymdInZone } from "../tax/us/holding";
import type { FeeUsd } from "./fees";
import { transfersToEvents, tradeKeys, type Transfer, type Answers, type PriceAt, type TransferResult } from "./transfers";
import type { LedgerEvent, LedgerResult, Lot } from "./types";

export type TokenMeta = {
  mint: string; symbol: string | null; name: string | null; decimals: number; priceUsd: string | null;
  listed: boolean; coingeckoCoinId: string | null; reserveUsd: string | null; topPool: string | null;
};

export type Position = {
  mint: string; symbol: string; name: string; decimals: number; listed: boolean; topPool: string | null;
  heldUnits: bigint; heldBasis: Decimal; priceUsd: Decimal | null; markedValue: Decimal | null;
  markedLoss: Decimal | null; // basis minus marked value, positive means a loss
  lots: Lot[];
  realizedYear: Decimal; disposalsYear: number;
};

export type Review = { kind: "no_basis" | "no_valuation" | "no_decimals" | "inflow" | "outflow" | "carried"; mint: string; units?: bigint; ref: string; at?: number; note: string; counterparty?: string };

export type Ledger = {
  wallet: string; year: number; tz: string;
  result: LedgerResult; positions: Position[]; rows: Row8949[]; reviews: Review[];
  skipped: { id: string; reason: string }[];
  transfers: TransferResult | null;
  totals: { tradesUsed: number; anomalousUsed: number; realizedYear: Decimal; markedLoss: Decimal; longTailDisposals: number; disposalsYear: number };
};

export function buildLedger(wallet: string, trades: WalletTrade[], tokens: Record<string, TokenMeta>, opts: {
  includeAnomalous?: boolean; tz?: string; year?: number;
  transfers?: Transfer[]; answers?: Answers; declared?: string[]; priceAt?: PriceAt;
  /** Other declared wallets scanned together. Their transfers between each other become moves. */
  extra?: { wallet: string; trades: WalletTrade[]; transfers: Transfer[] }[];
  /** Fees paid by the wallet, per transaction, from transaction meta. Absent means not read. */
  fees?: Record<string, FeeUsd>;
} = {}): Ledger {
  const tz = opts.tz ?? DEFAULT_TZ;
  const year = opts.year ?? 2026;
  const { events, skipped } = tradesToEvents(wallet, trades, (m) => tokens[m]?.decimals, { includeAnomalous: opts.includeAnomalous, fee: (tx) => opts.fees?.[tx] });
  const declared = new Set(opts.declared ?? []);
  const scanned = new Set([wallet, ...(opts.extra ?? []).map((x) => x.wallet)]);
  const decimalsOf = (m: string) => tokens[m]?.decimals;
  const answers = opts.answers ?? {};
  const allEvents: LedgerEvent[] = [...events];
  const tAll: TransferResult = { events: [], excluded: [], open: [] };
  const feed = (w: string, tr: WalletTrade[], xf: Transfer[]) => {
    const r = transfersToEvents(w, xf, tradeKeys(tr, decimalsOf), { declared, scanned, answers, priceAt: opts.priceAt, decimalsOf });
    tAll.events.push(...r.events); tAll.excluded.push(...r.excluded); tAll.open.push(...r.open);
  };
  feed(wallet, trades, opts.transfers ?? []);
  for (const x of opts.extra ?? []) {
    allEvents.push(...tradesToEvents(x.wallet, x.trades, (m) => tokens[m]?.decimals, { includeAnomalous: opts.includeAnomalous, fee: (tx) => opts.fees?.[tx] }).events);
    feed(x.wallet, x.trades, x.transfers);
  }
  allEvents.push(...tAll.events);
  const result = replay(allEvents, tz);
  const inYear = (at: number) => ymdInZone(at, tz).y === year;
  const metaOf = (mint: string) => ({ symbol: tokens[mint]?.symbol ?? mint.slice(0, 4), decimals: tokens[mint]?.decimals ?? 0 });
  const yearMatched = result.matched.filter((m) => inYear(m.soldAt));
  const rows = toRows(yearMatched.filter((m) => !m.review && !m.exclude), metaOf, tz);

  const byMint = new Map<string, Lot[]>();
  for (const l of result.open) (byMint.get(l.mint) ?? byMint.set(l.mint, []).get(l.mint)!).push(l);
  const mints = new Set<string>([...byMint.keys(), ...result.matched.map((m) => m.mint)]);
  const positions: Position[] = [];
  for (const mint of mints) {
    const t = tokens[mint]; const lots = byMint.get(mint) ?? [];
    const heldUnits = lots.reduce((a, l) => a + l.units, 0n);
    const known = lots.filter((l) => !l.review);
    const knownUnits = known.reduce((a, l) => a + l.units, 0n);
    const heldBasis = known.reduce((a, l) => a.add(l.basisUsd), new Decimal(0));
    const price = t?.priceUsd ? new Decimal(t.priceUsd) : null;
    const marked = price && t ? price.mul(new Decimal(fmtUnits(knownUnits, t.decimals))) : null;
    const ym = yearMatched.filter((m) => m.mint === mint);
    positions.push({
      mint, symbol: t?.symbol ?? mint.slice(0, 4), name: t?.name ?? "Unknown token", decimals: t?.decimals ?? 0, listed: !!t?.listed, topPool: t?.topPool ?? null,
      heldUnits, heldBasis, priceUsd: price, markedValue: marked, markedLoss: marked && knownUnits > 0n ? heldBasis.sub(marked) : null, lots,
      realizedYear: ym.reduce((a, m) => a.add(m.proceedsUsd).sub(m.basisUsd), new Decimal(0)),
      disposalsYear: new Set(ym.map((m) => m.disposalId)).size,
    });
  }
  const reviews: Review[] = [
    ...result.unmatched.map((u): Review => ({ kind: "no_basis", mint: u.mint, units: u.units, ref: u.ref, at: u.at, note: "Units sold with no acquisition in the scanned history. Basis unknown." })),
    ...tAll.open.map((o): Review => ({ counterparty: o.counterparty, kind: o.dir === "in" ? "inflow" : "outflow", mint: o.mint, units: o.units, ref: o.ref, at: o.at, note: o.dir === "in" ? "Tokens arrived from an address you have not answered about." : "Tokens left to an address you have not classified." })),
    ...result.open.filter((l) => l.review && /not added|not scanned/.test(l.review)).map((l): Review => ({ kind: "carried", mint: l.mint, units: l.units, ref: l.source.ref, at: l.acquiredAt, note: l.review! })),
    ...skipped.filter((s) => /valuation/.test(s.reason)).map((s): Review => ({ kind: "no_valuation", mint: "", ref: s.id, note: "No priced leg on this trade." })),
  ];
  const disp = new Set(yearMatched.filter((m) => !m.review && !m.exclude).map((m) => m.disposalId));
  const longTail = new Set(yearMatched.filter((m) => !tokens[m.mint]?.listed).map((m) => m.disposalId));
  const anomalousUsed = opts.includeAnomalous === false ? 0 : trades.filter((t) => t.attributes.is_anomalous).length;
  return {
    wallet, year, tz, result, positions: positions.sort((a, b) => (b.markedLoss?.toNumber() ?? -1e18) - (a.markedLoss?.toNumber() ?? -1e18)), rows, reviews, skipped, transfers: opts.transfers || opts.extra ? tAll : null,
    totals: {
      tradesUsed: trades.length - skipped.length, anomalousUsed,
      realizedYear: rows.reduce((a, r) => a.add(r.gain), new Decimal(0)),
      markedLoss: positions.reduce((a, p) => (p.markedLoss && p.markedLoss.gt(0) ? a.add(p.markedLoss) : a), new Decimal(0)),
      longTailDisposals: longTail.size, disposalsYear: disp.size,
    },
  };
}

/** Realisable loss: basis minus what a live exit quote pays today. Never below the marked loss's sign convention. */
export function realisable(basis: Decimal, outUsdcRaw: string): { proceeds: Decimal; loss: Decimal } {
  const proceeds = new Decimal(outUsdcRaw).div(1e6);
  return { proceeds, loss: basis.sub(proceeds) };
}
