import { describe, expect, it } from "vitest";
import { canonical, identificationHash, memoText } from "../lib/solana/memo";

const rec = { v: 1 as const, wallet: "W", mint: "M", method: "FIFO" as const, createdAt: "2026-12-12T00:00:00Z",
  lots: [{ id: "L1", acquiredAt: "2026-01-01T00:00:00Z", units: "100", basisUsd: "12.5" }] };

describe("identification record", () => {
  it("canonical JSON is key-order independent", () => {
    const shuffled = { createdAt: rec.createdAt, lots: [{ basisUsd: "12.5", units: "100", acquiredAt: "2026-01-01T00:00:00Z", id: "L1" }], mint: "M", method: "FIFO", wallet: "W", v: 1 };
    expect(canonical(shuffled)).toBe(canonical(rec));
    expect(identificationHash(shuffled as typeof rec)).toBe(identificationHash(rec));
  });
  it("any edit changes the hash (tamper test)", () => {
    const edited = { ...rec, lots: [{ ...rec.lots[0], basisUsd: "99.0" }] };
    expect(identificationHash(edited)).not.toBe(identificationHash(rec));
  });
  it("memo text is under the 566 byte limit and well formed", () => {
    const m = memoText("FIFO", identificationHash(rec));
    expect(m).toMatch(/^lagan:1:FIFO:[0-9a-f]{64}$/);
    expect(Buffer.byteLength(m)).toBeLessThan(566);
  });
});
