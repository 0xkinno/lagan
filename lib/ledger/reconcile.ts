import type { Lot } from "./types";
import { BASE_MINTS } from "./trades";

export type Recon = { mint: string; ledger: bigint; chain: bigint; diff: bigint; match: boolean };

/** Compare the ledger's held units per mint with the wallet's real balances. Units, never dollars. */
export function reconcile(open: Lot[], chain: Record<string, string>, wallets: string[]): Record<string, Recon> {
  const ledger = new Map<string, bigint>();
  const set = new Set(wallets);
  for (const l of open) if (set.has(l.wallet)) ledger.set(l.mint, (ledger.get(l.mint) ?? 0n) + l.units);
  const out: Record<string, Recon> = {};
  for (const mint of new Set([...ledger.keys(), ...Object.keys(chain)])) {
    if (BASE_MINTS.has(mint)) continue; // SOL, wSOL, USDC and USDT are cash-like and carry no lots
    const a = ledger.get(mint) ?? 0n; const b = BigInt(chain[mint] ?? "0");
    out[mint] = { mint, ledger: a, chain: b, diff: a - b, match: a === b };
  }
  return out;
}
