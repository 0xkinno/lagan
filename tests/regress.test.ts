import { describe, expect, it } from "vitest";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { evaluateGuard, ALLOWED_PROGRAMS, type GuardInput, type TokenSnap } from "../lib/solana/guard";
import { decode } from "../lib/solana/snapshot";
import { classifyOutflow } from "../lib/ledger/classify";

const O = "Owner1111111111111111111111111111111111111";
const tok = (a: string, amount: bigint): TokenSnap => ({ kind: "token", address: a, program: "Tokenkeg", mint: "M", owner: O, amount, delegate: null, closeAuthority: null });
const HASH = "cd".repeat(32);
const g = (): GuardInput => ({ owner: O, soldAta: "S", usdcAta: "U", soldMint: "M", usdcMint: "USDC", preBalance: 10n, soldRemainder: 0n, minOut: 5n, expectClose: true, memoHash: HASH,
  programIds: ["MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4"], memoTexts: [`lagan:1:FIFO:${HASH}`],
  accounts: { S: { pre: tok("S", 10n), post: { kind: "system", address: "S", lamports: 0n, owner: "11111111111111111111111111111111" } }, U: { pre: tok("U", 0n), post: tok("U", 9n) } },
  walletLamports: { pre: 1_000_000n, post: 1_000_000n }, walletOwner: "11111111111111111111111111111111", feeLamportsMax: 20_000n, newAccountRentMax: 2_100_000n, simError: null });

describe("defects the mainnet session caught", () => {
  it("allows the real Token-2022 program id and the real Token program id", () => {
    expect(ALLOWED_PROGRAMS.has(TOKEN_2022_PROGRAM_ID.toBase58())).toBe(true);
    expect(ALLOWED_PROGRAMS.has(TOKEN_PROGRAM_ID.toBase58())).toBe(true);
  });
  it("decodes a Token-2022 account as a token account", () => {
    const buf = Buffer.alloc(182); buf.writeBigUInt64LE(42n, 64);
    const s = decode("A", { lamports: 1, owner: TOKEN_2022_PROGRAM_ID.toBase58(), data: [buf.toString("base64"), "base64"] });
    expect(s?.kind).toBe("token");
  });
  it("reads a zero-lamport system account as a closed token account", () => {
    expect(evaluateGuard(g()).ok).toBe(true);
  });
});

describe("transfers", () => {
  it("never treats a transfer to a declared own wallet as a sale", () => {
    expect(classifyOutflow("W2", new Set(["W2"]))).toBe("own_transfer");
    expect(classifyOutflow("W3", new Set(["W2"]))).not.toBe("own_transfer");
  });
});

describe("hardening from the red-team pass", () => {
  it("refuses a top-level System Program instruction", () => {
    const x = g(); x.programIds.push("11111111111111111111111111111111");
    expect(() => evaluateGuard(x)).toThrowError(/system_instruction/);
  });
  it("refuses output below an independent market floor", () => {
    const x = g(); x.marketFloor = 1_000n;
    expect(() => evaluateGuard(x)).toThrowError(/output_below_market/);
  });
  it("refuses when the wallet account is missing after simulation", () => {
    const x = g(); x.walletOwner = null;
    expect(() => evaluateGuard(x)).toThrowError(/wallet_not_system/);
  });
});

import { assertSimulated, sha256Bytes } from "../lib/solana/bytes";
describe("the signed bytes are the simulated bytes", () => {
  it("accepts the bytes that were simulated", () => {
    const tx = new Uint8Array([1, 2, 3, 4]);
    expect(assertSimulated(new Set([sha256Bytes(tx)]), tx)).toBe(sha256Bytes(tx));
  });
  it("fails if one byte differs from every simulated transaction", () => {
    const simulated = new Set([sha256Bytes(new Uint8Array([1, 2, 3, 4]))]);
    expect(() => assertSimulated(simulated, new Uint8Array([1, 2, 3, 5]))).toThrow(/not the one that was simulated/);
  });
});
