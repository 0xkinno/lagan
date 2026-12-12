import { describe, expect, it } from "vitest";
import fc from "fast-check";
import Decimal from "decimal.js";
import { replay, matchDisposal } from "../lib/ledger/lots";
import type { LedgerEvent, Lot } from "../lib/ledger/types";
import { isLongTerm } from "../lib/tax/us/holding";
import { toRows } from "../lib/tax/us/form8949";
import { toRaw, valueTrade, tradesToEvents, WSOL, USDC } from "../lib/ledger/trades";

const W = "Wallet1111111111111111111111111111111111111";
const M = "Mint111111111111111111111111111111111111111";
const day = 86400;
const T0 = 1_767_225_600; // 2026-01-01T00:00:00Z

const acq = (i: number, at: number, units: bigint, basis: number, wallet = W): LedgerEvent => ({
  kind: "acquire", at, seq: i, lot: { id: `L${i}`, wallet, mint: M, acquiredAt: at, units, basisUsd: new Decimal(basis), source: { kind: "trade", ref: `r${i}` } },
});
const sell = (i: number, at: number, units: bigint, proceeds: number, wallet = W, method: "FIFO" | "SPECID" = "FIFO", pick?: string[]): LedgerEvent => ({
  kind: "dispose", at, seq: 1000 + i, disposal: { id: `D${i}`, wallet, mint: M, at, units, proceedsUsd: new Decimal(proceeds), feeUsd: new Decimal(0), ref: `s${i}`, method, pick },
});

describe("lot engine", () => {
  it("FIFO consumes the oldest lot first and splits basis pro rata", () => {
    const r = replay([acq(1, T0, 100n, 100), acq(2, T0 + day, 100n, 300), sell(1, T0 + 2 * day, 150n, 150)]);
    expect(r.unmatched).toHaveLength(0);
    expect(r.matched.map((m) => [m.lotId, m.units, m.basisUsd.toString()])).toEqual([["L1", 100n, "100"], ["L2", 50n, "150"]]);
    expect(r.open[0].units).toBe(50n);
    expect(r.open[0].basisUsd.toString()).toBe("150");
  });

  it("specific identification picks the named lot (HIFO-style) and changes the loss", () => {
    const fifo = replay([acq(1, T0, 100n, 100), acq(2, T0 + day, 100n, 300), sell(1, T0 + 2 * day, 100n, 50)]);
    const spec = replay([acq(1, T0, 100n, 100), acq(2, T0 + day, 100n, 300), sell(1, T0 + 2 * day, 100n, 50, W, "SPECID", ["L2"])]);
    expect(fifo.matched[0].basisUsd.toString()).toBe("100");
    expect(spec.matched[0].basisUsd.toString()).toBe("300");
  });

  it("units sold with no lot are returned as unmatched, never zero basis", () => {
    const r = replay([acq(1, T0, 50n, 10), sell(1, T0 + day, 80n, 40)]);
    expect(r.unmatched).toEqual([expect.objectContaining({ units: 30n })]);
    expect(r.matched.reduce((a, m) => a + m.units, 0n)).toBe(50n);
  });

  it("never uses a lot acquired after the sale", () => {
    const r = replay([sell(1, T0, 10n, 5), acq(1, T0 + day, 10n, 5)]);
    expect(r.matched).toHaveLength(0);
    expect(r.unmatched).toHaveLength(1);
  });

  it("does not mix wallets (basis is per wallet)", () => {
    const r = replay([acq(1, T0, 10n, 5, "OtherWallet"), sell(1, T0 + day, 10n, 5)]);
    expect(r.unmatched).toHaveLength(1);
  });

  it("property: units are conserved, no lot used beyond its units, FIFO order holds", () => {
    fc.assert(fc.property(
      fc.array(fc.record({ gap: fc.integer({ min: 0, max: 5 }), units: fc.bigInt({ min: 1n, max: 1000n }), basis: fc.integer({ min: 1, max: 5000 }) }), { minLength: 1, maxLength: 8 }),
      fc.array(fc.record({ gap: fc.integer({ min: 1, max: 5 }), units: fc.bigInt({ min: 1n, max: 1500n }), proceeds: fc.integer({ min: 1, max: 5000 }) }), { minLength: 1, maxLength: 6 }),
      (buys, sells) => {
        let t = T0; let i = 0; const events: LedgerEvent[] = [];
        for (const b of buys) { t += b.gap * day; events.push(acq(++i, t, b.units, b.basis)); }
        t += day;
        for (const s of sells) { t += s.gap * day; events.push(sell(++i, t, s.units, s.proceeds)); }
        const r = replay(events);
        const bought = buys.reduce((a, b) => a + b.units, 0n);
        const sold = sells.reduce((a, s) => a + s.units, 0n);
        const matched = r.matched.reduce((a, m) => a + m.units, 0n);
        const unm = r.unmatched.reduce((a, u) => a + u.units, 0n);
        const held = r.open.reduce((a, l) => a + l.units, 0n);
        expect(matched + unm).toBe(sold);                 // every sold unit is matched or surfaced
        expect(bought).toBe(matched + held);              // acquired = disposed + held
        const perLot = new Map<string, bigint>();
        for (const m of r.matched) perLot.set(m.lotId, (perLot.get(m.lotId) ?? 0n) + m.units);
        for (const [id, u] of perLot) expect(u <= buys[Number(id.slice(1)) - 1].units).toBe(true); // no lot used twice
        const order = r.matched.map((m) => m.acquiredAt);
        for (const d of new Set(r.matched.map((m) => m.disposalId))) {
          const ts = r.matched.filter((m) => m.disposalId === d).map((m) => m.acquiredAt);
          expect([...ts].sort((a, b) => a - b)).toEqual(ts);
        }
        void order;
      }));
  });

  it("property: full liquidation basis equals the sum of lot bases", () => {
    fc.assert(fc.property(fc.array(fc.record({ units: fc.bigInt({ min: 1n, max: 999n }), basis: fc.integer({ min: 1, max: 9999 }) }), { minLength: 1, maxLength: 7 }), (buys) => {
      const events: LedgerEvent[] = buys.map((b, i) => acq(i + 1, T0 + i * day, b.units, b.basis));
      const total = buys.reduce((a, b) => a + b.units, 0n);
      events.push(sell(1, T0 + 30 * day, total, 1));
      const r = replay(events);
      const basis = r.matched.reduce((a, m) => a.add(m.basisUsd), new Decimal(0));
      expect(basis.toString()).toBe(new Decimal(buys.reduce((a, b) => a + b.basis, 0)).toString());
      expect(r.open).toHaveLength(0);
    }));
  });

  it("property: time zone never changes amounts, only the term can differ", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 400 }), (days) => {
      const ev = [acq(1, T0, 100n, 100), sell(1, T0 + days * day, 100n, 40)];
      const a = replay(ev, "America/New_York"); const b = replay(ev, "Pacific/Auckland");
      expect(a.matched[0].basisUsd.toString()).toBe(b.matched[0].basisUsd.toString());
      expect(a.matched[0].proceedsUsd.toString()).toBe(b.matched[0].proceedsUsd.toString());
    }));
  });
});

describe("holding period", () => {
  it("is long only after the anniversary date has passed", () => {
    const acquired = Date.UTC(2025, 5, 10, 15) / 1000;
    expect(isLongTerm(acquired, Date.UTC(2026, 5, 10, 15) / 1000)).toBe(false); // exactly one year
    expect(isLongTerm(acquired, Date.UTC(2026, 5, 11, 15) / 1000)).toBe(true);
  });
  it("reads dates in the filer's zone", () => {
    const acquired = Date.UTC(2025, 5, 10, 3) / 1000; // 9 Jun 23:00 in New York
    const sold = Date.UTC(2026, 5, 10, 3) / 1000;     // 9 Jun 23:00 in New York
    expect(isLongTerm(acquired, sold, "America/New_York")).toBe(false);
  });
});

describe("form 8949", () => {
  it("uses boxes I and L, rounds half up only at the end, and VARIOUS for several dates", () => {
    const r = replay([acq(1, T0, 100n, 100.005), acq(2, T0 + day, 100n, 100), sell(1, T0 + 5 * day, 200n, 50)]);
    const rows = toRows(r.matched, () => ({ symbol: "TST", decimals: 0 }));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ part: "I", box: "I", acquired: "VARIOUS", proceeds: "50.00", basis: "200.01", gain: "-150.01" });
  });
  it("puts a long-term lot in Part II box L", () => {
    const r = replay([acq(1, T0, 10n, 10), sell(1, T0 + 400 * day, 10n, 5)]);
    expect(toRows(r.matched, () => ({ symbol: "TST", decimals: 0 }))[0]).toMatchObject({ part: "II", box: "L", term: "long" });
  });
});

describe("trade valuation", () => {
  const base = { pool_address: "p", block_number: 1, block_timestamp: "2026-03-01T00:00:00Z", tx_hash: "h", is_anomalous: false };
  it("values by the base leg, ignoring the long-tail leg's own price", () => {
    const v = valueTrade({ ...base, from_token_address: WSOL, to_token_address: M, from_token_amount: "2", to_token_amount: "1000", price_from_in_usd: "150", price_to_in_usd: "9999", volume_in_usd: "777" });
    expect(v?.usd.toString()).toBe("300");
    expect(v?.by).toBe("from_leg");
  });
  it("falls back to volume_in_usd only when no base leg exists", () => {
    const v = valueTrade({ ...base, from_token_address: M, to_token_address: "Other", from_token_amount: "2", to_token_amount: "1", price_from_in_usd: "1", price_to_in_usd: "1", volume_in_usd: "42" });
    expect(v?.by).toBe("volume_in_usd");
  });
  it("skips, not zeroes, a trade with no valuation", () => {
    const r = tradesToEvents(W, [{ id: "x", attributes: { ...base, from_token_address: M, to_token_address: "Other", from_token_amount: "1", to_token_amount: "1", price_from_in_usd: null, price_to_in_usd: null, volume_in_usd: null } }], () => 0);
    expect(r.events).toHaveLength(0);
    expect(r.skipped[0].reason).toMatch(/no valuation/);
  });
  it("hiding anomalous trades removes them and reports why", () => {
    const t = { id: "a", attributes: { ...base, is_anomalous: true, from_token_address: USDC, to_token_address: M, from_token_amount: "5", to_token_amount: "100", price_from_in_usd: "1", price_to_in_usd: null, volume_in_usd: null } };
    expect(tradesToEvents(W, [t], () => 6).events).toHaveLength(1);
    expect(tradesToEvents(W, [t], () => 6, { includeAnomalous: false }).skipped[0].reason).toMatch(/anomalous/);
  });
  it("parses raw units exactly and rejects extra precision", () => {
    expect(toRaw("1250000.5", 6)).toBe(1250000500000n);
    expect(() => toRaw("0.1234567", 6)).toThrow();
  });
});

describe("matchDisposal direct", () => {
  it("leaves lots untouched when nothing matches", () => {
    const lots: Lot[] = [];
    expect(matchDisposal(lots, { id: "d", wallet: W, mint: M, at: 1, units: 5n, proceedsUsd: new Decimal(1), feeUsd: new Decimal(0), ref: "r", method: "FIFO" }).unmatched?.units).toBe(5n);
  });
});
