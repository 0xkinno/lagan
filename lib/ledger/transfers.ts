import Decimal from "decimal.js";
import { BASE_MINTS, toRaw, type WalletTrade } from "./trades";
import type { Disposal, LedgerEvent } from "./types";

export type Transfer = {
  id: string;
  attributes: { block_number: number; tx_hash: string; direction: "in" | "out"; token_address: string; amount_raw: string; amount?: string | null;
    block_timestamp: string; from_address: string; to_address: string; name?: string | null; symbol?: string | null; decimals?: number | null };
};

/** Answers the person gave, keyed by direction and counterparty. A model never writes these. */
export type InAnswer = "own" | "work" | "gift" | "airdrop" | "spam" | "unknown";
export type OutAnswer = "own" | "gift" | "payment" | "unknown";
export type Answers = Record<string, InAnswer | OutAnswer>;
export const inKey = (c: string) => `in:${c}`;
export const outKey = (c: string) => `out:${c}`;

export type PriceAt = (mint: string, at: number) => { usd: Decimal; by: string } | null;

export type TransferResult = {
  events: LedgerEvent[];
  /** Transfers excluded from the ledger, with the reason. Spam and legs of trades already counted. */
  excluded: { id: string; reason: string }[];
  /** Questions still open: inflows and outflows with a counterparty that is not declared. */
  open: { dir: "in" | "out"; counterparty: string; mint: string; at: number; ref: string; units: bigint }[];
};

/** Legs of the trades already in the ledger, by transaction, mint and raw amount. A transfer that matches one is not a separate event.
 *  A transfer in the same transaction with a different amount (a platform fee taken in the input token, say) is kept. */
export type LegBook = { legs: Map<string, number>; txMints: Map<string, Set<string>> };
export function tradeKeys(trades: WalletTrade[], decimalsOf: (m: string) => number | undefined = () => undefined): LegBook {
  const s: LegBook = { legs: new Map(), txMints: new Map() };
  const add = (tx: string, mint: string, amt: string) => {
    (s.txMints.get(tx) ?? s.txMints.set(tx, new Set()).get(tx)!).add(mint);
    const d = decimalsOf(mint); if (d === undefined) return;
    try { const k = `${tx}|${mint}|${toRaw(amt, d)}`; s.legs.set(k, (s.legs.get(k) ?? 0) + 1); } catch { /* skip */ }
  };
  for (const t of trades) { const a = t.attributes; add(a.tx_hash, a.from_token_address, a.from_token_amount); add(a.tx_hash, a.to_token_address, a.to_token_amount); }
  return s;
}

export function transfersToEvents(
  wallet: string, transfers: Transfer[], keys: LegBook,
  ctx: { declared: ReadonlySet<string>; scanned: ReadonlySet<string>; answers: Answers; priceAt?: PriceAt; decimalsOf: (m: string) => number | undefined },
): TransferResult {
  const events: LedgerEvent[] = []; const excluded: TransferResult["excluded"] = []; const open: TransferResult["open"] = [];
  let seq = 1_000_000;
  for (const tr of transfers) {
    const a = tr.attributes; const mint = a.token_address;
    if (BASE_MINTS.has(mint)) { excluded.push({ id: tr.id, reason: "cash-like leg, carries no lot" }); continue; }
    let units: bigint; try { units = BigInt(a.amount_raw); } catch { excluded.push({ id: tr.id, reason: "bad amount" }); continue; }
    const lk = `${a.tx_hash}|${mint}|${units}`; const left = keys.legs.get(lk) ?? 0;
    if (left > 0) { keys.legs.set(lk, left - 1); excluded.push({ id: tr.id, reason: "leg of a trade already counted" }); continue; }
    const inSwap = keys.txMints.get(a.tx_hash);
    if (inSwap) {
      // Inside a swap transaction already counted: not a separate event the person can explain.
      const at0 = Math.floor(Date.parse(a.block_timestamp) / 1000);
      if (a.direction === "out" && inSwap.has(mint)) {
        const d: Disposal = { id: `${tr.id}:fee`, wallet, mint, at: at0, units, proceedsUsd: new Decimal(0), feeUsd: new Decimal(0), ref: a.tx_hash, method: "FIFO", exclude: "fee in kind inside a swap" };
        events.push({ kind: "dispose", at: at0, seq: seq++, disposal: d });
        excluded.push({ id: tr.id, reason: "fee in kind inside a swap: units leave the lots, no gain reported" });
      } else excluded.push({ id: tr.id, reason: "side flow inside a swap already counted" });
      continue;
    }
    if (units <= 0n) continue;
    const at = Math.floor(Date.parse(a.block_timestamp) / 1000); const ref = a.tx_hash;
    if (a.direction === "in") {
      const from = a.from_address;
      if (ctx.declared.has(from) && from !== wallet && ctx.scanned.has(from)) continue; // the sender's move event carries the lots
      const ans = ctx.declared.has(from) ? "own" : ctx.answers[inKey(from)];
      const lot = (basisUsd: Decimal, kind: "receipt" | "carryover", extra: { review?: string; valuedBy?: string } = {}): LedgerEvent => ({ kind: "acquire", at, seq: seq++, lot: { id: `${tr.id}:in`, wallet, mint, acquiredAt: at, units, basisUsd, source: { kind, ref, valuedBy: extra.valuedBy }, review: extra.review } });
      if (ans === "own") { events.push(lot(new Decimal(0), "carryover", { review: "Basis carried from a wallet you have not added" })); continue; }
      if (ans === "spam") { excluded.push({ id: tr.id, reason: "marked as spam by you" }); continue; }
      if (ans === "work" || ans === "airdrop") {
        const p = ctx.priceAt?.(mint, at);
        const d = ctx.decimalsOf(mint);
        if (p && d !== undefined) { events.push(lot(p.usd.mul(new Decimal(units.toString())).div(new Decimal(10).pow(d)), "receipt", { valuedBy: p.by })); continue; }
        events.push(lot(new Decimal(0), "receipt", { review: "No usable price at the block" })); continue;
      }
      events.push(lot(new Decimal(0), "receipt", { review: ans === "gift" ? "Gift received: donor basis needed" : "Source not answered" }));
      if (!ans || ans === "unknown") open.push({ dir: "in", counterparty: from, mint, at, ref, units });
    } else {
      const to = a.to_address;
      if (ctx.declared.has(to)) { events.push({ kind: "move", at, seq: seq++, from: wallet, to: ctx.scanned.has(to) ? to : null, mint, units, ref }); continue; }
      const ans = ctx.answers[outKey(to)];
      const mk = (proceeds: Decimal, extra: { review?: string; exclude?: string }): LedgerEvent => {
        const d: Disposal = { id: `${tr.id}:out`, wallet, mint, at, units, proceedsUsd: proceeds, feeUsd: new Decimal(0), ref, method: "FIFO", ...extra };
        return { kind: "dispose", at, seq: seq++, disposal: d };
      };
      if (ans === "own") { events.push({ kind: "move", at, seq: seq++, from: wallet, to: null, mint, units, ref }); continue; }
      if (ans === "gift") { events.push(mk(new Decimal(0), { exclude: "gift out" })); continue; }
      if (ans === "payment") {
        const p = ctx.priceAt?.(mint, at); const d = ctx.decimalsOf(mint);
        if (p && d !== undefined) events.push(mk(p.usd.mul(new Decimal(units.toString())).div(new Decimal(10).pow(d)), {}));
        else events.push(mk(new Decimal(0), { review: "No usable price at the block" }));
        continue;
      }
      events.push(mk(new Decimal(0), { review: "Outflow not classified" }));
      open.push({ dir: "out", counterparty: to, mint, at, ref, units });
    }
  }
  return { events, excluded, open };
}
