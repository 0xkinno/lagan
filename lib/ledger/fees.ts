import Decimal from "decimal.js";
import { WSOL, type WalletTrade } from "./trades";
import type { TxFee } from "../solana/fees";

export type FeeUsd = { usd: Decimal; lamports: bigint; priority: boolean } | null;

/** SOL price at a block, from the wallet's own SOL-leg trades closest in time (within a day). Null when there is none: the row then says "fee not read". */
export function solPriceNear(trades: WalletTrade[], at: number): Decimal | null {
  let best: { d: number; p: string } | null = null;
  for (const t of trades) {
    const a = t.attributes; const ts = Math.floor(Date.parse(a.block_timestamp) / 1000);
    const p = a.from_token_address === WSOL ? a.price_from_in_usd : a.to_token_address === WSOL ? a.price_to_in_usd : null;
    if (!p) continue;
    const d = Math.abs(ts - at);
    if (d <= 86400 && (!best || d < best.d)) best = { d, p };
  }
  return best ? new Decimal(best.p) : null;
}

/** Fee in dollars per transaction: base, priority and tips the wallet paid, at the SOL price near the block. Unread fees are absent, not zero. */
export function feeMap(trades: WalletTrade[], fees: Record<string, TxFee> | undefined): Record<string, FeeUsd> {
  const out: Record<string, FeeUsd> = {};
  if (!fees) return out;
  for (const t of trades) {
    const a = t.attributes; const f = fees[a.tx_hash];
    if (!f || !f.ok) continue;
    const at = Math.floor(Date.parse(a.block_timestamp) / 1000);
    const lam = BigInt(f.feeLamports) + BigInt(f.tipLamports);
    if (lam === 0n) { out[a.tx_hash] = { usd: new Decimal(0), lamports: 0n, priority: false }; continue; }
    const px = solPriceNear(trades, at);
    if (!px) continue;
    out[a.tx_hash] = { usd: px.mul(new Decimal(lam.toString())).div(1e9), lamports: lam, priority: lam > 5000n };
  }
  return out;
}
