import { describe, expect, it } from "vitest";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { priceReceipt, type RefTrade } from "../lib/pricing/quality";
import { classifyOutflow, inflowQuestions } from "../lib/ledger/classify";
import { declarationMessage, verifyDeclaration } from "../lib/solana/auth";

const T = 1_800_000_000;
const ref = (dt: number, p: string, trader = "x", anomalous = false): RefTrade => ({ at: T - dt, priceUsd: p, trader, anomalous });

describe("receipt quality gate", () => {
  it("prices from the median when the gate passes", () => {
    const r = priceReceipt({ at: T, receiver: "me" }, [ref(10, "1.00"), ref(30, "1.02"), ref(60, "1.01")]);
    expect(r.status).toBe("OBSERVED"); if (r.status === "OBSERVED") expect(r.priceUsd.toString()).toBe("1.01");
  });
  it("refuses to REVIEW with fewer than 3 trades", () => expect(priceReceipt({ at: T, receiver: "me" }, [ref(10, "1"), ref(20, "1")]).status).toBe("REVIEW"));
  it("refuses a stale reference (oldest beyond 120 s)", () => expect(priceReceipt({ at: T, receiver: "me" }, [ref(300, "1"), ref(400, "1"), ref(500, "1")]).status).toBe("REVIEW"));
  it("refuses a wide spread", () => expect(priceReceipt({ at: T, receiver: "me" }, [ref(5, "1"), ref(10, "1.5"), ref(20, "1.1")]).status).toBe("REVIEW"));
  it("excludes the receiver's own trades and anomalous ones", () => expect(priceReceipt({ at: T, receiver: "me" }, [ref(5, "1", "me"), ref(6, "1", "x", true), ref(7, "1"), ref(8, "1")]).status).toBe("REVIEW"));
});
describe("own wallet transfers", () => {
  const own = new Set(["B"]);
  it("a transfer to a declared wallet is never a sale", () => expect(classifyOutflow("B", own)).toBe("own_transfer"));
  it("a transfer to anyone else is a disposal the user must classify", () => expect(classifyOutflow("C", own)).toBe("disposal_to_classify"));
  it("asks once per counterparty and defaults dust to spam", () => {
    const q = inflowQuestions([{ from: "S", usd: 0.01 }, { from: "S", usd: 0.02 }, { from: "P", usd: 500 }, { from: "B", usd: 90 }], own);
    expect(q.map((x) => x.counterparty)).toEqual(["P", "S"]);
    expect(q[1].defaultAnswer).toBe("spam"); expect(q[0].defaultAnswer).toBeNull();
  });
});
describe("wallet declaration", () => {
  it("verifies an ed25519 signature over the exact message and rejects any change", () => {
    const kp = nacl.sign.keyPair(); const wallet = bs58.encode(kp.publicKey);
    const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(declarationMessage(wallet, "n1", "2026-12-12T00:00:00Z")), kp.secretKey));
    expect(verifyDeclaration(wallet, "n1", "2026-12-12T00:00:00Z", sig)).toBe(true);
    expect(verifyDeclaration(wallet, "n2", "2026-12-12T00:00:00Z", sig)).toBe(false);
  });
});
