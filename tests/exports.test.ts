import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import { toKoinlyCsv, toPdf, sha256Hex } from "../lib/tax/us/exports";

const m = { disposalId: "d1", lotId: "l1", mint: "So11111111111111111111111111111111111111112", wallet: "w", units: 1500000000n, basisUsd: new Decimal(10), proceedsUsd: new Decimal("7.005"), acquiredAt: 1_700_000_000, soldAt: 1_760_000_000, term: "long" as const, ref: "sig1" };
describe("exports", () => {
  it("writes a Koinly universal row with the USD net worth set", () => {
    const csv = toKoinlyCsv([m], () => ({ symbol: "TKN", decimals: 9 }));
    const [h, r] = csv.split("\n");
    expect(h.split(",")).toHaveLength(12);
    expect(r).toContain("1.5,TKN,7.01,USD");
    expect(r.endsWith("sig1")).toBe(true);
  });
  it("hashes deterministically and makes a pdf", async () => {
    expect(await sha256Hex("a")).toBe("ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb");
    const b = await toPdf([], { wallet: "w", generatedAt: "2026-12-12T00:00:00", csvHash: "x" });
    expect(Buffer.from(b.slice(0, 4)).toString()).toBe("%PDF");
  });
});
