import Decimal from "decimal.js";
import { matchDisposal } from "./lots";
import type { Lot, Matched } from "./types";
import { DEFAULT_TZ } from "../tax/us/holding";
import type { IdentificationRecord } from "../solana/memo";

export type PlanMethod = "FIFO" | "HIFO";
export type Plan = {
  method: PlanMethod; legalMethod: "FIFO" | "SPECID"; matched: Matched[]; pickIds: string[];
  basis: Decimal; proceeds: Decimal; gainLoss: Decimal; short: Decimal; long: Decimal; unmatched: bigint;
};

/** What selling `units` for `proceedsUsd` today would book under each method. Pure: works on clones of the lots. */
export function planSale(lots: Lot[], wallet: string, mint: string, units: bigint, proceedsUsd: Decimal, nowSec: number, method: PlanMethod, tz = DEFAULT_TZ): Plan {
  const clone = lots.filter((l) => l.mint === mint && l.wallet === wallet).map((l) => ({ ...l, basisUsd: new Decimal(l.basisUsd) }));
  const per = (l: Lot) => l.basisUsd.div(new Decimal(l.units.toString()));
  const pick = method === "HIFO" ? [...clone].sort((a, b) => per(b).cmp(per(a)) || a.acquiredAt - b.acquiredAt).map((l) => l.id) : undefined;
  const r = matchDisposal(clone, { id: "plan", wallet, mint, at: nowSec, units, proceedsUsd, feeUsd: new Decimal(0), ref: "plan", method: method === "HIFO" ? "SPECID" : "FIFO", pick }, tz);
  const sum = (xs: Matched[], f: (m: Matched) => Decimal) => xs.reduce((a, m) => a.add(f(m)), new Decimal(0));
  const gl = (m: Matched) => m.proceedsUsd.sub(m.basisUsd);
  return {
    method, legalMethod: method === "HIFO" ? "SPECID" : "FIFO", matched: r.matched, pickIds: r.matched.map((m) => m.lotId),
    basis: sum(r.matched, (m) => m.basisUsd), proceeds: sum(r.matched, (m) => m.proceedsUsd), gainLoss: sum(r.matched, gl),
    short: sum(r.matched.filter((m) => m.term === "short"), gl), long: sum(r.matched.filter((m) => m.term === "long"), gl), unmatched: r.unmatched?.units ?? 0n,
  };
}

/** The record whose SHA-256 goes into the memo. Raw lot facts stay off-chain in the user's export. */
export function identificationRecord(plan: Plan, wallet: string, mint: string, lots: Lot[], createdAt: Date): IdentificationRecord {
  const by = new Map(lots.map((l) => [l.id, l]));
  return {
    v: 1, wallet, mint, method: plan.legalMethod, createdAt: createdAt.toISOString(),
    lots: plan.matched.map((m) => ({ id: m.lotId, acquiredAt: new Date(by.get(m.lotId)!.acquiredAt * 1000).toISOString(), units: m.units.toString(), basisUsd: m.basisUsd.toFixed(6) })),
  };
}
