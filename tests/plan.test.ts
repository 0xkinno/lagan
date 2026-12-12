import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import { planSale, identificationRecord } from "../lib/ledger/plan";
import { identificationHash } from "../lib/solana/memo";
import type { Lot } from "../lib/ledger/types";

const W = "W", M = "M"; const T = Date.UTC(2026, 0, 5) / 1000, DAY = 86400;
const lot = (id: string, d: number, units: bigint, basis: number): Lot => ({ id, wallet: W, mint: M, acquiredAt: T + d * DAY, units, basisUsd: new Decimal(basis), source: { kind: "trade", ref: id } });
const lots = [lot("a", 0, 100n, 100), lot("b", 10, 100n, 400), lot("c", 20, 100n, 250)];
const now = Date.UTC(2026, 11, 20) / 1000;

describe("harvest planner", () => {
  it("FIFO books the oldest lot, HIFO the highest cost per unit, and the loss differs by the exact dollars", () => {
    const f = planSale(lots, W, M, 100n, new Decimal(30), now, "FIFO");
    const h = planSale(lots, W, M, 100n, new Decimal(30), now, "HIFO");
    expect(f.gainLoss.toString()).toBe("-70");
    expect(h.gainLoss.toString()).toBe("-370");
    expect(h.pickIds).toEqual(["b"]);
    expect(h.legalMethod).toBe("SPECID");
  });
  it("does not mutate the ledger's lots", () => {
    planSale(lots, W, M, 150n, new Decimal(10), now, "FIFO");
    expect(lots.map((l) => l.units)).toEqual([100n, 100n, 100n]);
  });
  it("the identification hash changes with the pick, so the memo names the lot", async () => {
    const f = planSale(lots, W, M, 100n, new Decimal(30), now, "FIFO"), h = planSale(lots, W, M, 100n, new Decimal(30), now, "HIFO");
    const d = new Date("2026-12-20T00:00:00Z");
    expect(await identificationHash(identificationRecord(f, W, M, lots, d))).not.toBe(await identificationHash(identificationRecord(h, W, M, lots, d)));
  });
  it("splits short and long term", () => {
    const old = [lot("o", -400, 100n, 100)];
    const p = planSale(old, W, M, 100n, new Decimal(10), now, "FIFO");
    expect(p.long.toString()).toBe("-90");
    expect(p.short.toString()).toBe("0");
  });
});
