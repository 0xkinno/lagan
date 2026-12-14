import { describe, expect, it } from "vitest";
import { evaluateGuard, GuardRefused, type GuardInput, type TokenSnap } from "../lib/solana/guard";

const OWNER = "Owner1111111111111111111111111111111111111", SOLD = "SoldAta11111111111111111111111111111111111", USDCA = "UsdcAta1111111111111111111111111111111111", OTHER = "OtherAta111111111111111111111111111111111";
const tok = (address: string, amount: bigint, extra: Partial<TokenSnap> = {}): TokenSnap => ({ kind: "token", address, program: "Tokenkeg", mint: "M", owner: OWNER, amount, delegate: null, closeAuthority: null, ...extra });
const HASH = "ab".repeat(32);
const base = (): GuardInput => ({
  owner: OWNER, soldAta: SOLD, usdcAta: USDCA, soldMint: "M", usdcMint: "U", preBalance: 1000n, soldRemainder: 0n, minOut: 500n, expectClose: true, memoHash: HASH,
  programIds: ["ComputeBudget111111111111111111111111111111", "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4", "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"],
  memoTexts: [`lagan:1:FIFO:${HASH}`],
  accounts: { [SOLD]: { pre: tok(SOLD, 1000n), post: null }, [USDCA]: { pre: tok(USDCA, 10n), post: tok(USDCA, 600n) }, [OTHER]: { pre: tok(OTHER, 77n), post: tok(OTHER, 77n) } },
  walletLamports: { pre: 100_000_000n, post: 99_990_000n }, walletOwner: "11111111111111111111111111111111", feeLamportsMax: 20_000n, newAccountRentMax: 2_100_000n, simError: null,
});
const refuse = (mut: (g: GuardInput) => void, code: string) => { const g = base(); mut(g); try { evaluateGuard(g); throw new Error("not refused"); } catch (e) { expect(e).toBeInstanceOf(GuardRefused); expect((e as GuardRefused).code).toBe(code); } };

describe("simulation guard", () => {
  it("passes the expected harvest and reports USDC out", () => { expect(evaluateGuard(base()).usdcOut).toBe(590n); });
  it("refuses an unknown top-level program", () => refuse((g) => g.programIds.push("Stake11111111111111111111111111111111111111"), "unknown_program"));
  it("refuses when the identification memo is absent or carries another hash", () => refuse((g) => { g.memoTexts = ["lagan:1:FIFO:" + "00".repeat(32)]; }, "memo_missing"));
  it("refuses when the sold account would not be closed though a close was composed", () => refuse((g) => { g.accounts[SOLD].post = tok(SOLD, 0n); }, "sold_not_closed"));
  it("refuses when output is below the quoted minimum", () => refuse((g) => { g.minOut = 900n; }, "output_below_minimum"));
  it("refuses when another token account of the wallet loses units", () => refuse((g) => { g.accounts[OTHER].post = tok(OTHER, 1n); }, "other_token_fell"));
  it("refuses when another token account would be closed", () => refuse((g) => { g.accounts[OTHER].post = null; }, "extra_account_touched"));
  it("refuses a delegate or close authority change on the wallet's token accounts", () => refuse((g) => { g.accounts[OTHER].post = tok(OTHER, 77n, { delegate: "Evil" }); }, "authority_changed"));
  it("refuses SOL spend above fees plus one account rent", () => refuse((g) => { g.walletLamports.post = 90_000_000n; }, "sol_overspend"));
  it("refuses when the wallet would stop being system-owned", () => refuse((g) => { g.walletOwner = "SomeProgram"; }, "wallet_not_system"));
  it("refuses a failed simulation with the decoded error", () => refuse((g) => { g.simError = { InstructionError: [5, { Custom: 11 }] }; }, "simulation_failed"));
  it("accepts a partial fill when the remainder matches and no close is composed", () => {
    const g = base(); g.expectClose = false; g.soldRemainder = 40n; g.accounts[SOLD] = { pre: tok(SOLD, 1000n), post: tok(SOLD, 40n) };
    expect(evaluateGuard(g).ok).toBe(true);
  });
  it("refuses a partial fill whose remainder differs from the expected one", () => {
    refuse((g) => { g.expectClose = false; g.soldRemainder = 40n; g.accounts[SOLD] = { pre: tok(SOLD, 1000n), post: tok(SOLD, 400n) }; }, "sold_not_emptied");
  });
  it("refuses a Token program instruction other than closing an account", () => refuse((g) => { g.tokenIxs = [{ program: "token", tag: 3 }]; }, "token_instruction"));
  it("refuses a Token program SetAuthority", () => refuse((g) => { g.tokenIxs = [{ program: "token", tag: 6 }]; }, "token_instruction"));
  it("refuses an account close that sends its SOL elsewhere", () => refuse((g) => { g.tokenIxs = [{ program: "token", tag: 9, destination: "Evil" }]; }, "token_instruction"));
  it("accepts closing an account to the wallet and SyncNative", () => { const g = base(); g.tokenIxs = [{ program: "token", tag: 9, destination: OWNER }, { program: "token", tag: 17 }, { program: "ata", tag: 1, walletArg: OWNER }]; expect(evaluateGuard(g).ok).toBe(true); });
  it("refuses an associated token account created for another owner", () => refuse((g) => { g.tokenIxs = [{ program: "ata", tag: 1, walletArg: "Evil" }]; }, "token_instruction"));
  it("refuses a new USDC account whose owner is not the wallet", () => refuse((g) => { g.accounts[USDCA] = { pre: null, post: tok(USDCA, 600n, { owner: "Evil" }) }; }, "new_account_unsafe"));
  it("refuses a new USDC account that has a close authority", () => refuse((g) => { g.accounts[USDCA] = { pre: null, post: tok(USDCA, 600n, { closeAuthority: "Evil" }) }; }, "new_account_unsafe"));
  it("accepts a new USDC account that belongs only to the wallet", () => { const g = base(); g.accounts[USDCA] = { pre: null, post: tok(USDCA, 600n) }; expect(evaluateGuard(g).ok).toBe(true); });
});
