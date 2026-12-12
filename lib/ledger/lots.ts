import Decimal from "decimal.js";
import { isLongTerm, DEFAULT_TZ } from "../tax/us/holding";
import type { Disposal, LedgerEvent, LedgerResult, Lot, Matched, Unmatched } from "./types";

const D = (n: bigint) => new Decimal(n.toString());

/**
 * Match one disposal against the open lots of one wallet and mint. Pure: mutates only the lots it is given.
 * FIFO is the legal default. SPECID uses the lot ids the user named, which must exist at the sale.
 * Units that cannot be matched are returned, never zero-filled.
 */
export function matchDisposal(openLots: Lot[], d: Disposal, tz = DEFAULT_TZ): { matched: Matched[]; unmatched: Unmatched | null } {
  const pool = openLots.filter((l) => l.wallet === d.wallet && l.mint === d.mint && l.units > 0n && l.acquiredAt <= d.at);
  const ordered =
    d.method === "SPECID"
      ? (d.pick ?? []).map((id) => pool.find((l) => l.id === id)).filter((l): l is Lot => !!l)
      : [...pool].sort((a, b) => a.acquiredAt - b.acquiredAt || a.id.localeCompare(b.id));
  const net = d.proceedsUsd.sub(d.feeUsd);
  let left = d.units;
  const out: Matched[] = [];
  for (const lot of ordered) {
    if (left === 0n) break;
    const take = lot.units < left ? lot.units : left;
    const basis = take === lot.units ? lot.basisUsd : lot.basisUsd.mul(D(take)).div(D(lot.units));
    out.push({
      disposalId: d.id, lotId: lot.id, mint: d.mint, wallet: d.wallet, units: take, basisUsd: basis,
      proceedsUsd: net.mul(D(take)).div(D(d.units)), acquiredAt: lot.acquiredAt, soldAt: d.at,
      term: isLongTerm(lot.acquiredAt, d.at, tz) ? "long" : "short", ref: d.ref,
    });
    lot.basisUsd = lot.basisUsd.sub(basis);
    lot.units -= take;
    left -= take;
  }
  const unmatched: Unmatched | null = left > 0n
    ? { disposalId: d.id, wallet: d.wallet, mint: d.mint, units: left, at: d.at, ref: d.ref }
    : null;
  return { matched: out, unmatched };
}

/** Replay events in time order (acquisitions before disposals at the same instant, then by sequence). */
export function replay(events: LedgerEvent[], tz = DEFAULT_TZ): LedgerResult {
  const sorted = [...events].sort((a, b) => a.at - b.at || (a.kind === b.kind ? 0 : a.kind === "acquire" ? -1 : 1) || a.seq - b.seq);
  const open: Lot[] = [];
  const matched: Matched[] = [];
  const unmatched: Unmatched[] = [];
  for (const e of sorted) {
    if (e.kind === "acquire") {
      open.push({ ...e.lot, basisUsd: new Decimal(e.lot.basisUsd) });
    } else {
      const r = matchDisposal(open, e.disposal, tz);
      matched.push(...r.matched);
      if (r.unmatched) unmatched.push(r.unmatched);
    }
  }
  return { matched, unmatched, open: open.filter((l) => l.units > 0n) };
}
