/** Simulation guard. Pure: it compares decoded account snapshots before and after a simulation.
 *  Any violation throws GuardRefused with a code and a plain reason. Never return an unsafe transaction. */

export type TokenSnap = { kind: "token"; address: string; program: string; mint: string; owner: string; amount: bigint; delegate: string | null; closeAuthority: string | null; lamports?: bigint };
export type SystemSnap = { kind: "system"; address: string; lamports: bigint; owner: string };
export type OtherSnap = { kind: "other"; address: string; lamports: bigint; owner: string };
export type Snap = TokenSnap | SystemSnap | OtherSnap;
export type Pair = { pre: Snap | null; post: Snap | null };

export class GuardRefused extends Error {
  constructor(public code: GuardCode, public reason: string) { super(`${code}: ${reason}`); }
}
export type GuardCode =
  | "unknown_program" | "memo_missing" | "sold_not_emptied" | "sold_not_closed" | "output_below_minimum" | "other_token_fell"
  | "authority_changed" | "sol_overspend" | "wallet_not_system" | "simulation_failed" | "extra_account_touched" | "system_instruction" | "output_below_market" | "token_instruction" | "new_account_unsafe";

/** Top-level programs a harvest transaction may call. Jupiter reaches DEX programs by CPI, not at the top level. */
export const ALLOWED_PROGRAMS = new Set([
  "ComputeBudget111111111111111111111111111111",
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
  "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
  "11111111111111111111111111111111",
]);

export type GuardInput = {
  owner: string; soldAta: string; usdcAta: string; soldMint: string; usdcMint: string;
  preBalance: bigint; soldRemainder: bigint; minOut: bigint; expectClose: boolean; memoHash: string;
  programIds: string[]; memoTexts: string[];
  /** Every Token-program and Associated-Token instruction in the transaction, decoded. Anything outside the allowed shapes is refused. */
  tokenIxs?: { program: "token" | "ata"; tag: number; destination?: string | null; walletArg?: string | null }[];
  accounts: Record<string, Pair>;      // every writable account owned or controlled by the user, plus the wallet itself
  walletLamports: { pre: bigint; post: bigint };
  walletOwner: string | null;          // owner program of the wallet account after simulation
  feeLamportsMax: bigint;              // base fee + priority fee ceiling
  newAccountRentMax: bigint;           // allowance for at most one new token account
  simError: unknown;
  marketFloor?: bigint;               // independent floor in USDC units from CoinGecko, when a price was available
};

export function evaluateGuard(g: GuardInput): { ok: true; usdcOut: bigint; notes: string[] } {
  const notes: string[] = [];
  if (g.programIds.includes("11111111111111111111111111111111")) throw new GuardRefused("system_instruction", "A top-level System Program instruction is not part of a harvest. Lagan refuses it, so no SOL transfer can ride along.");
  for (const p of g.programIds) if (!ALLOWED_PROGRAMS.has(p)) throw new GuardRefused("unknown_program", `Instruction calls ${p}, which is not on the allowed list.`);
  if (!g.memoTexts.some((m) => m.endsWith(`:${g.memoHash}`))) throw new GuardRefused("memo_missing", "The identification memo is missing or does not carry the expected hash.");
  if (g.simError) throw new GuardRefused("simulation_failed", `Simulation returned an error: ${JSON.stringify(g.simError)}`);
  if (g.walletOwner !== "11111111111111111111111111111111") throw new GuardRefused("wallet_not_system", "The wallet account would no longer be owned by the System Program.");

  for (const t of g.tokenIxs ?? []) {
    if (t.program === "token") {
      if (t.tag === 17) continue; // SyncNative: moves nothing
      if (t.tag !== 9) throw new GuardRefused("token_instruction", `A Token program instruction (type ${t.tag}) other than closing an emptied account is not part of a harvest.`);
      if (t.destination !== g.owner) throw new GuardRefused("token_instruction", "An account close would send its SOL to an address other than your wallet.");
    } else if (t.walletArg !== g.owner) throw new GuardRefused("token_instruction", "A token account would be created for an owner other than your wallet.");
  }

  const sold = g.accounts[g.soldAta];
  if (!sold?.pre || sold.pre.kind !== "token") throw new GuardRefused("sold_not_emptied", "The sold token account was not found before the simulation.");
  if (sold.pre.amount !== g.preBalance) notes.push("balance changed since quote");
  if (g.expectClose) {
    if (sold.post !== null && !(sold.post.kind === "system" && sold.post.lamports === 0n)) throw new GuardRefused("sold_not_closed", "The sold token account should be closed in this transaction but still exists.");
  } else if (sold.post && sold.post.kind === "token" && sold.post.amount !== g.soldRemainder) {
    throw new GuardRefused("sold_not_emptied", `The sold token account would hold ${sold.post.amount} units after the sale, but the quote leaves ${g.soldRemainder}.`);
  }

  const usdc = g.accounts[g.usdcAta];
  if (usdc && !usdc.pre && usdc.post) {
    if (usdc.post.kind !== "token" || usdc.post.owner !== g.owner || usdc.post.delegate !== null || usdc.post.closeAuthority !== null) throw new GuardRefused("new_account_unsafe", "The new USDC account would not belong solely to your wallet.");
  }
  const usdcPre = usdc?.pre && usdc.pre.kind === "token" ? usdc.pre.amount : 0n;
  const usdcPost = usdc?.post && usdc.post.kind === "token" ? usdc.post.amount : 0n;
  const usdcOut = usdcPost - usdcPre;
  if (usdcOut < g.minOut) throw new GuardRefused("output_below_minimum", `USDC received would be ${usdcOut}, below the quoted minimum ${g.minOut}.`);

  if (g.marketFloor !== undefined && usdcOut < g.marketFloor) throw new GuardRefused("output_below_market", `USDC received would be ${usdcOut}, below the independent market floor ${g.marketFloor} from CoinGecko.`);

  for (const [addr, pr] of Object.entries(g.accounts)) {
    if (addr === g.soldAta || addr === g.usdcAta) { /* checked above; authority checks below */ }
    if (!pr.pre || pr.pre.kind !== "token" || pr.pre.owner !== g.owner) continue;
    if (addr !== g.soldAta && pr.post === null) throw new GuardRefused("extra_account_touched", `Token account ${addr} of the wallet would be closed.`);
    if (!pr.post || pr.post.kind !== "token") continue;
    if (addr !== g.soldAta && addr !== g.usdcAta && pr.post.amount < pr.pre.amount) throw new GuardRefused("other_token_fell", `Token account ${addr} would lose ${pr.pre.amount - pr.post.amount} units.`);
    if (addr === g.usdcAta && pr.post.amount < pr.pre.amount) throw new GuardRefused("other_token_fell", "The USDC balance would fall.");
    if (pr.post.owner !== pr.pre.owner || pr.post.delegate !== pr.pre.delegate || pr.post.closeAuthority !== pr.pre.closeAuthority)
      throw new GuardRefused("authority_changed", `Owner, delegate or close authority would change on ${addr}.`);
  }

  const spend = g.walletLamports.pre - g.walletLamports.post;
  const closeRefund = g.expectClose && sold.pre.kind === "token" ? 0n : 0n; // refunds only help; they never raise the ceiling
  if (spend - closeRefund > g.feeLamportsMax + g.newAccountRentMax) throw new GuardRefused("sol_overspend", `Wallet SOL would fall by ${spend} lamports, above fees plus one account rent.`);
  return { ok: true, usdcOut, notes };
}

/** Program ids of a v0 or legacy message. A program id must be a static account key: a lookup table cannot supply one.
 *  Returns null when any instruction points past the static keys, so nothing can slip through unchecked. */
export function programIdsOf(tx: { message: { staticAccountKeys: { toBase58(): string }[]; compiledInstructions: { programIdIndex: number }[] } }): string[] | null {
  const keys = tx.message.staticAccountKeys.map((k) => k.toBase58());
  const out: string[] = [];
  for (const i of tx.message.compiledInstructions) { const k = keys[i.programIdIndex]; if (!k) return null; out.push(k); }
  return out;
}
