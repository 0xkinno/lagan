import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import { buildLedger, type TokenMeta } from "../lib/ledger/build";
import type { WalletTrade } from "../lib/ledger/trades";
import type { Transfer } from "../lib/ledger/transfers";
import { USDC } from "../lib/ledger/trades";

const W = "WalletAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", W2 = "WalletBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB", X = "Stranger11111111111111111111111111111111111", M = "MintTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT";
const tokens: Record<string, TokenMeta> = { [M]: { mint: M, symbol: "TT", name: "Test", decimals: 6, priceUsd: "0.5", listed: false, coingeckoCoinId: null, reserveUsd: null, topPool: null } };
const ts = (d: number) => new Date(Date.UTC(2026, 0, 1 + d)).toISOString();
const buy = (id: string, day: number, amt: string, usd: string): WalletTrade => ({ id, attributes: { pool_address: "p", block_number: 1, block_timestamp: ts(day), tx_hash: id, from_token_address: USDC, to_token_address: M, from_token_amount: usd, to_token_amount: amt, price_from_in_usd: "1", price_to_in_usd: null, volume_in_usd: usd, is_anomalous: false } });
const sell = (id: string, day: number, amt: string, usd: string): WalletTrade => ({ id, attributes: { pool_address: "p", block_number: 1, block_timestamp: ts(day), tx_hash: id, from_token_address: M, to_token_address: USDC, from_token_amount: amt, to_token_amount: usd, price_from_in_usd: null, price_to_in_usd: "1", volume_in_usd: usd, is_anomalous: false } });
const xf = (id: string, day: number, dir: "in" | "out", other: string, raw: string, tx = id): Transfer => ({ id, attributes: { block_number: 1, tx_hash: tx, direction: dir, token_address: M, amount_raw: raw, amount: null, block_timestamp: ts(day), from_address: dir === "in" ? other : W, to_address: dir === "in" ? W : other } });
const held = (l: ReturnType<typeof buildLedger>) => l.result.open.reduce((a, x) => a + x.units, 0n);

describe("transfers in the ledger", () => {
  it("an unanswered inflow that is later sold gets a REVIEW basis and stays off Form 8949", () => {
    const L = buildLedger(W, [sell("s1", 10, "100", "50")], tokens, { transfers: [xf("t1", 1, "in", X, "100000000")] });
    expect(L.rows.length).toBe(0);
    expect(L.reviews.some((r) => r.kind === "inflow")).toBe(true);
    expect(L.result.unmatched.length).toBe(0);
  });
  it("an answered airdrop takes the value at the block as basis", () => {
    const priceAt = () => ({ usd: new Decimal("0.2"), by: "minute candle" });
    const L = buildLedger(W, [sell("s1", 10, "100", "50")], tokens, { transfers: [xf("t1", 1, "in", X, "100000000")], answers: { ["in:" + X]: "airdrop" }, priceAt });
    expect(L.rows.length).toBe(1);
    expect(L.rows[0].basis).toBe("20.00");
    expect(L.rows[0].gain).toBe("30.00");
  });
  it("a transfer that is a leg of a counted trade is not counted twice", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40")], tokens, { transfers: [xf("t1", 1, "in", X, "100000000", "b1")] });
    expect(held(L)).toBe(100000000n);
    expect(L.transfers?.excluded.some((e) => /already counted/.test(e.reason))).toBe(true);
  });
  it("spam is excluded and listed", () => {
    const L = buildLedger(W, [], tokens, { transfers: [xf("t1", 1, "in", X, "5")], answers: { ["in:" + X]: "spam" } });
    expect(held(L)).toBe(0n);
    expect(L.transfers?.excluded.length).toBe(1);
  });
  it("a move between two declared scanned wallets keeps date and basis and makes no disposal", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40")], tokens, {
      declared: [W, W2], transfers: [xf("o1", 5, "out", W2, "100000000")],
      extra: [{ wallet: W2, trades: [], transfers: [{ id: "i1", attributes: { ...xf("o1", 5, "in", W, "100000000").attributes, from_address: W, to_address: W2 } }] }],
    });
    expect(L.result.matched.length).toBe(0);
    const lot = L.result.open.find((l) => l.wallet === W2)!;
    expect(lot.basisUsd.toFixed(2)).toBe("40.00");
    expect(held(L)).toBe(100000000n);
  });
  it("an unanswered outflow consumes units, is REVIEW and never reaches Form 8949", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40")], tokens, { transfers: [xf("o1", 5, "out", X, "100000000")] });
    expect(L.rows.length).toBe(0);
    expect(held(L)).toBe(0n);
    expect(L.reviews.some((r) => r.kind === "outflow")).toBe(true);
  });
  it("a gift out removes units without a gain", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40")], tokens, { transfers: [xf("o1", 5, "out", X, "40000000")], answers: { ["out:" + X]: "gift" } });
    expect(L.rows.length).toBe(0);
    expect(held(L)).toBe(60000000n);
  });
  it("units are conserved across trades and transfers", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40"), sell("s1", 8, "30", "20")], tokens, { transfers: [xf("t1", 2, "in", X, "10000000"), xf("o1", 9, "out", X, "5000000")] });
    expect(held(L)).toBe(100000000n + 10000000n - 30000000n - 5000000n);
  });
});

import { reconcile } from "../lib/ledger/reconcile";
import { programIdsOf } from "../lib/solana/guard";
import { walletsMessage, verifyWallets, canonicalAnswers, answersMessage, verifyAnswers } from "../lib/solana/auth";
import nacl from "tweetnacl";
import bs58 from "bs58";

describe("reconcile", () => {
  it("held units equal the balance when the ledger is complete", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40")], tokens, {});
    const r = reconcile(L.result.open, { [M]: "100000000" }, [W]);
    expect(r[M].match).toBe(true);
  });
  it("reports the difference in units when the wallet holds more", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40")], tokens, {});
    const r = reconcile(L.result.open, { [M]: "130000000" }, [W]);
    expect(r[M].diff).toBe(-30000000n);
  });
});

describe("program ids are static in a message", () => {
  const key = (s: string) => ({ toBase58: () => s });
  it("accepts instructions that point at static keys", () => {
    expect(programIdsOf({ message: { staticAccountKeys: [key("A"), key("B")], compiledInstructions: [{ programIdIndex: 1 }] } })).toEqual(["B"]);
  });
  it("rejects an instruction whose program index points past the static keys (a lookup-table slot)", () => {
    expect(programIdsOf({ message: { staticAccountKeys: [key("A")], compiledInstructions: [{ programIdIndex: 3 }] } })).toBeNull();
  });
});

describe("signed declarations", () => {
  it("verifies a wallets message and rejects a changed list", () => {
    const kp = nacl.sign.keyPair(); const pub = bs58.encode(kp.publicKey);
    const msg = walletsMessage([pub, "OtherWallet"], "n1", "2026-12-13T00:00:00Z");
    const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(msg), kp.secretKey));
    expect(verifyWallets(pub, [pub, "OtherWallet"], "n1", "2026-12-13T00:00:00Z", sig)).toBe(true);
    expect(verifyWallets(pub, [pub, "Different"], "n1", "2026-12-13T00:00:00Z", sig)).toBe(false);
  });
  it("verifies the answers file and detects an edited answer", () => {
    const kp = nacl.sign.keyPair(); const pub = bs58.encode(kp.publicKey);
    const f = { v: 1 as const, primary: pub, declared: [], nonce: "n", issuedAt: "2026-12-13T00:00:00Z", answers: { "in:X": "airdrop" }, savedAt: "x" };
    const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(answersMessage(canonicalAnswers(f))), kp.secretKey));
    expect(verifyAnswers({ ...f, sig })).toBe(true);
    expect(verifyAnswers({ ...f, answers: { "in:X": "work" }, sig })).toBe(false);
  });
});

import { readFee, JITO_TIP_ACCOUNTS } from "../lib/solana/fees";
describe("fees from transaction meta", () => {
  const tx = (payer: string, fee: number, ixs: unknown[] = []) => ({ meta: { fee, err: null }, transaction: { message: { accountKeys: [{ pubkey: payer }], instructions: ixs as never } } });
  it("counts base plus priority fee when the wallet pays, and a Jito tip it sends", () => {
    const r = readFee(tx(W, 5400, [{ program: "system", parsed: { type: "transfer", info: { source: W, destination: JITO_TIP_ACCOUNTS[0], lamports: 10000 } } }]), W);
    expect(r).toEqual({ ok: true, payer: W, payerIsWallet: true, feeLamports: "5400", tipLamports: "10000" });
  });
  it("a relayer-paid transaction carries no fee for the wallet", () => {
    const r = readFee(tx("RelayerXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX", 5000), W);
    expect(r.ok && r.feeLamports).toBe("0");
  });
  it("a missing transaction is not read, never zero", () => {
    expect(readFee(null, W)).toEqual({ ok: false, reason: "transaction not found" });
  });
});

import { feeMap } from "../lib/ledger/fees";
describe("fees in basis and proceeds", () => {
  it("adds a buy fee to basis and subtracts a sell fee from proceeds", () => {
    const b = buy("b1", 1, "100", "40"), sl = sell("s1", 8, "100", "50");
    const fees = { b1: { usd: new Decimal("0.10"), lamports: 1n, priority: false }, s1: { usd: new Decimal("0.05"), lamports: 1n, priority: false } };
    const L = buildLedger(W, [b, sl], tokens, { fees });
    expect(L.rows[0].basis).toBe("40.10");
    expect(L.rows[0].proceeds).toBe("49.95");
  });
  it("an unread fee adds nothing and is not zero-filled as a fee", () => {
    const L = buildLedger(W, [buy("b1", 1, "100", "40"), sell("s1", 8, "100", "50")], tokens, { fees: {} });
    expect(L.rows[0].basis).toBe("40.00");
  });
  it("feeMap needs a SOL price near the block, else the fee stays unread", () => {
    const m = feeMap([buy("b1", 1, "100", "40")], { b1: { ok: true, payer: W, payerIsWallet: true, feeLamports: "5000", tipLamports: "0" } });
    expect(m.b1).toBeUndefined();
  });
});
