import Decimal from "decimal.js";
import type { Disposal, LedgerEvent } from "./types";

export const WSOL = "So11111111111111111111111111111111111111112";
export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
/** Legs CoinGecko prices most reliably. A trade is valued by one of these when present. */
/** Native SOL appears in Wallet Transfers under the System Program address. It is cash-like, like wSOL. */
export const NATIVE_SOL = "11111111111111111111111111111111";
export const BASE_MINTS = new Set([WSOL, USDC, USDT, NATIVE_SOL]);

export type WalletTrade = {
  id: string;
  attributes: {
    pool_address: string;
    block_number: number;
    block_timestamp: string;
    tx_hash: string;
    from_token_address: string;
    to_token_address: string;
    from_token_amount: string;
    to_token_amount: string;
    price_from_in_usd: string | null;
    price_to_in_usd: string | null;
    volume_in_usd: string | null;
    is_anomalous: boolean;
  };
};

export type Valuation = { usd: Decimal; by: "from_leg" | "to_leg" | "volume_in_usd" } | null;

/** Value a swap by its base leg. Never by the long-tail leg's own price when a base leg exists. */
export function valueTrade(t: WalletTrade["attributes"]): Valuation {
  const num = (s: string | null) => (s === null || s === "" ? null : new Decimal(s));
  if (BASE_MINTS.has(t.from_token_address)) {
    const p = num(t.price_from_in_usd);
    if (p) return { usd: new Decimal(t.from_token_amount).mul(p), by: "from_leg" };
  }
  if (BASE_MINTS.has(t.to_token_address)) {
    const p = num(t.price_to_in_usd);
    if (p) return { usd: new Decimal(t.to_token_amount).mul(p), by: "to_leg" };
  }
  const v = num(t.volume_in_usd);
  return v ? { usd: v, by: "volume_in_usd" } : null;
}

/** Exact decimal string to raw integer units. Extra precision beyond `decimals` is rejected, not rounded. */
export function toRaw(amount: string, decimals: number): bigint {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim());
  if (!m) throw new Error(`bad amount "${amount}"`);
  const frac = (m[2] ?? "").padEnd(decimals, "0");
  if (frac.length > decimals && /[1-9]/.test(frac.slice(decimals))) throw new Error(`amount "${amount}" exceeds ${decimals} decimals`);
  return BigInt(m[1] + frac.slice(0, decimals));
}

export type TradeConversion = { events: LedgerEvent[]; skipped: { id: string; reason: string }[] };

/**
 * Turn wallet trades into ledger events for one wallet. Base legs (SOL, USDC, USDT) are cash-like and carry no lots.
 * A trade that cannot be valued is skipped and reported, never valued at zero.
 */
export function tradesToEvents(
  wallet: string,
  trades: WalletTrade[],
  decimalsOf: (mint: string) => number | undefined,
  opts: { includeAnomalous?: boolean; fee?: (tx: string) => { usd: Decimal } | null | undefined } = {},
): TradeConversion {
  const events: LedgerEvent[] = [];
  const skipped: TradeConversion["skipped"] = [];
  let seq = 0;
  for (const tr of trades) {
    const a = tr.attributes;
    if (a.is_anomalous && opts.includeAnomalous === false) { skipped.push({ id: tr.id, reason: "anomalous, hidden" }); continue; }
    const val = valueTrade(a);
    if (!val) { skipped.push({ id: tr.id, reason: "no valuation leg" }); continue; }
    const at = Math.floor(Date.parse(a.block_timestamp) / 1000);
    const ref = a.tx_hash;
    const fromDec = decimalsOf(a.from_token_address);
    const toDec = decimalsOf(a.to_token_address);
    const fee = opts.fee?.(ref)?.usd ?? new Decimal(0);
    const feeOnDisposal = !BASE_MINTS.has(a.from_token_address);
    if (!BASE_MINTS.has(a.from_token_address)) {
      if (fromDec === undefined) { skipped.push({ id: tr.id, reason: "unknown decimals (from)" }); continue; }
      const d: Disposal = { id: `${tr.id}:d`, wallet, mint: a.from_token_address, at, units: toRaw(a.from_token_amount, fromDec),
        proceedsUsd: val.usd, feeUsd: fee, ref, method: "FIFO" };
      events.push({ kind: "dispose", at, seq: seq++, disposal: d });
    }
    if (!BASE_MINTS.has(a.to_token_address)) {
      if (toDec === undefined) { skipped.push({ id: tr.id, reason: "unknown decimals (to)" }); continue; }
      events.push({ kind: "acquire", at, seq: seq++, lot: { id: `${tr.id}:l`, wallet, mint: a.to_token_address, acquiredAt: at,
        units: toRaw(a.to_token_amount, toDec), basisUsd: feeOnDisposal ? val.usd : val.usd.add(fee), source: { kind: "trade", ref, valuedBy: val.by, feeUsd: feeOnDisposal ? undefined : fee.toString() } } });
    }
  }
  return { events, skipped };
}
