import { cg } from "@/lib/coingecko/client";
import "server-only";
import { AddressLookupTableAccount, ComputeBudgetProgram, Connection, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction, SystemProgram } from "@solana/web3.js";
import { createCloseAccountInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { MEMO_PROGRAM, memoIx, memoText } from "./memo";
import { jupBuild, toIx } from "../jupiter/client";
import { evaluateGuard, GuardRefused, type Pair } from "./guard";
import { decode } from "./snapshot";
import { USDC } from "../ledger/trades";
import { assertSimulated, sha256Bytes } from "./bytes";

export const TX_LIMIT = 1232;
export type Tamper = "none" | "min_out" | "unknown_program" | "extra_transfer" | "no_close";
export type HarvestArgs = { owner: string; mint: string; method: "FIFO" | "SPECID"; idHash: string; slippageBps: number; tamper?: Tamper };

export const rpcConn = () => new Connection(process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com", "confirmed");

export type HarvestResult =
  | { ok: true; tx: string; bytes: number; ixCount: number; units: number; computeLimit: number; usdcOutQuote: string; minOut: string; usdcSimulated: string; priceImpactPct: string; txSha256: string;
      route: string[]; sold: string; balance: string; closes: boolean; closeSkipReason?: string; rentReclaimedLamports: string; lastValidBlockHeight?: number; memo: string; programs: string[]; at: string }
  | { ok: false; refused: true; code: string; reason: string; at: string }
  | { ok: false; refused: false; error: string; at: string };

export async function buildHarvest(a: HarvestArgs): Promise<HarvestResult> {
  const at = new Date().toISOString();
  const conn = rpcConn();
  try {
    const owner = new PublicKey(a.owner), mint = new PublicKey(a.mint), usdc = new PublicKey(USDC);
    const mintInfo = await conn.getAccountInfo(mint);
    if (!mintInfo) return { ok: false, refused: false, error: "Mint not found on mainnet.", at };
    const tokenProgram = mintInfo.owner;
    const ata = getAssociatedTokenAddressSync(mint, owner, false, tokenProgram);
    const usdcAta = getAssociatedTokenAddressSync(usdc, owner, false);
    const bal = await conn.getTokenAccountBalance(ata).catch(() => null);
    if (!bal || bal.value.amount === "0") return { ok: false, refused: false, error: "No balance of this token in the wallet's associated account.", at };
    const rawBalance = BigInt(bal.value.amount);
    // Token-2022 mints with extensions may hold withheld fees that block a close; skip the close and say so.
    const t22Ext = tokenProgram.toBase58() !== "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" && mintInfo.data.length > 82;
    const closeAllowed = !t22Ext && a.tamper !== "no_close";

    const b = await jupBuild({ inputMint: a.mint, outputMint: USDC, amount: rawBalance.toString(), taker: a.owner, slippageBps: a.slippageBps });
    // Lookup tables are read from the chain, not taken from the quote response, so the guard watches the accounts the runtime will.
    const alts: AddressLookupTableAccount[] = [];
    for (const k of Object.keys(b.addressesByLookupTableAddress ?? {})) {
      const r = await conn.getAddressLookupTable(new PublicKey(k));
      if (!r.value) throw new GuardRefused("extra_account_touched", `Lookup table ${k} was not found on chain.`);
      alts.push(r.value);
    }
    const blockhash = new PublicKey(Uint8Array.from(b.blockhashWithMetadata.blockhash)).toBase58();
    let priceMicro = 0n;
    for (const i of b.computeBudgetInstructions) { const d = Buffer.from(i.data, "base64"); if (d[0] === 3) priceMicro = d.readBigUInt64LE(1); }

    const assemble = (cu: number, close: boolean) => {
      const ixs: TransactionInstruction[] = [
        ComputeBudgetProgram.setComputeUnitLimit({ units: cu }),
        ...b.computeBudgetInstructions.filter((i) => Buffer.from(i.data, "base64")[0] !== 2).map(toIx),
        memoIx(owner, a.method, a.idHash),
        ...b.setupInstructions.map(toIx), toIx(b.swapInstruction),
        ...(b.cleanupInstruction ? [toIx(b.cleanupInstruction)] : []),
        ...(close ? [createCloseAccountInstruction(ata, owner, owner, [], tokenProgram)] : []),
      ];
      if (a.tamper === "unknown_program") ixs.push(new TransactionInstruction({ programId: new PublicKey("Stake11111111111111111111111111111111111111"), keys: [], data: Buffer.from([0]) }));
      if (a.tamper === "extra_transfer") ixs.push(SystemProgram.transfer({ fromPubkey: owner, toPubkey: new PublicKey("Gw2pTmbiJ5tYHTpTTvRqaFZpyEiQ6sBNoqbwWzXQnLcD"), lamports: 5_000_000 }));
      return new VersionedTransaction(new TransactionMessage({ payerKey: owner, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message(alts));
    };

    const simulatedHashes = new Set<string>();
    const simulate = async (tx: VersionedTransaction) => {
      simulatedHashes.add(sha256Bytes(tx.serialize()));
      const keys = tx.message.getAccountKeys({ addressLookupTableAccounts: alts });
      const writable: string[] = [];
      for (let i = 0; i < keys.length; i++) if (tx.message.isAccountWritable(i)) writable.push(keys.get(i)!.toBase58());
      const addrs = [...new Set([a.owner, ata.toBase58(), usdcAta.toBase58(), ...writable])];
      if (addrs.length > 100) throw new GuardRefused("extra_account_touched", `The transaction writes ${addrs.length} accounts. Lagan checks at most 100, so it refuses.`);
      const pre = await conn.getMultipleAccountsInfo(addrs.map((x) => new PublicKey(x)));
      const sim = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed", accounts: { addresses: addrs, encoding: "base64" } });
      const accounts: Record<string, Pair> = {};
      addrs.forEach((x, i) => {
        const toRpc = (v: { lamports: number; owner: PublicKey | string; data: Buffer | [string, string] | string } | null) =>
          v ? { lamports: v.lamports, owner: typeof v.owner === "string" ? v.owner : v.owner.toBase58(), data: Buffer.isBuffer(v.data) ? ([v.data.toString("base64"), "base64"] as [string, string]) : v.data } : null;
        accounts[x] = { pre: decode(x, toRpc(pre[i] as never)), post: decode(x, toRpc((sim.value.accounts?.[i] ?? null) as never)) };
      });
      return { sim, accounts, addrs };
    };

    // Pass 1 without the close: measures what the pool really consumes, so a partial fill never reaches the wallet as a failing close.
    const pass1 = await simulate(assemble(1_400_000, false));
    const post1 = pass1.accounts[ata.toBase58()]?.post;
    const remainder = post1 && post1.kind === "token" ? post1.amount : 0n;
    if (!pass1.sim.value.err && remainder * 10n > rawBalance) throw new GuardRefused("sold_not_emptied", `The route would sell only ${rawBalance - remainder} of ${rawBalance} units. More than 10% would stay unsold.`);
    const canClose = closeAllowed && remainder === 0n && !pass1.sim.value.err;
    const first = canClose ? await simulate(assemble(1_400_000, true)) : pass1;
    const soldNow = rawBalance - remainder;
    const units = first.sim.value.unitsConsumed ?? 400_000;
    const computeLimit = Math.min(1_400_000, Math.ceil(units * 1.2) + 10_000);
    const tx = assemble(computeLimit, canClose);
    // Simulate the exact bytes that will be signed, and guard that result. Nothing else is returned.
    const final = await simulate(tx);

    const minOutRaw = BigInt(b.otherAmountThreshold);
    const minOut = a.tamper === "min_out" ? minOutRaw * 3n : minOutRaw;
    const memo = memoText(a.method, a.idHash);
    const keysAll = tx.message.getAccountKeys({ addressLookupTableAccounts: alts });
    const memoTexts = tx.message.compiledInstructions.filter((ci) => keysAll.get(ci.programIdIndex)!.toBase58() === MEMO_PROGRAM.toBase58()).map((ci) => Buffer.from(ci.data).toString("utf8"));
    // Independent floor: half of CoinGecko's price-implied value. Jupiter's own threshold is not trusted alone.
    let marketFloor: bigint | undefined;
    try {
      const px = await cg<{ data: { attributes: { token_prices: Record<string, string | null> } } }>(`/onchain/simple/networks/solana/token_price/${a.mint}`);
      const price = Number(px.data.data.attributes.token_prices[a.mint] ?? NaN);
      if (Number.isFinite(price) && price > 0) marketFloor = BigInt(Math.floor(price * (Number(rawBalance) / 10 ** (bal.value.decimals)) * 1e6 * 0.5));
    } catch { /* no independent price: the guard says so in its notes */ }
    const priorityLamports = (priceMicro * BigInt(computeLimit)) / 1_000_000n;
    if (priorityLamports > 1_000_000n) throw new GuardRefused("sol_overspend", `The priority fee would be ${priorityLamports} lamports, above Lagan's ceiling of 1000000.`);
    const feeMax = 5000n + priorityLamports + 100n;
    const TOKEN_PROGRAMS = new Set(["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]);
    const ATA_PROGRAM = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
    type TIx = { program: "token" | "ata"; tag: number; destination?: string | null; walletArg?: string | null };
    const tokenIxs: TIx[] = tx.message.compiledInstructions.flatMap((ci): TIx[] => {
      const prog = keysAll.get(ci.programIdIndex)!.toBase58();
      const acct = (n: number) => { const i = ci.accountKeyIndexes[n]; return i === undefined ? null : keysAll.get(i)?.toBase58() ?? null; };
      if (TOKEN_PROGRAMS.has(prog)) return [{ program: "token" as const, tag: ci.data[0], destination: acct(1) }];
      if (prog === ATA_PROGRAM) return [{ program: "ata" as const, tag: ci.data[0] ?? 0, walletArg: (ci.data[0] ?? 0) <= 1 ? acct(2) : null }];
      return [];
    });
    const programIds = tx.message.compiledInstructions.map((ci) => tx.message.getAccountKeys({ addressLookupTableAccounts: alts }).get(ci.programIdIndex)!.toBase58());
    const walletPair = final.accounts[a.owner];
    const verdict = evaluateGuard({
      owner: a.owner, soldAta: ata.toBase58(), usdcAta: usdcAta.toBase58(), soldMint: a.mint, usdcMint: USDC, preBalance: rawBalance, soldRemainder: remainder, minOut, expectClose: canClose,
      memoHash: a.idHash, programIds, memoTexts, tokenIxs, marketFloor, accounts: final.accounts,
      walletLamports: { pre: (walletPair?.pre as { lamports?: bigint } | null)?.lamports ?? 0n, post: (walletPair?.post as { lamports?: bigint } | null)?.lamports ?? 0n },
      walletOwner: walletPair?.post && "owner" in walletPair.post ? (walletPair.post as { owner: string }).owner : null,
      feeLamportsMax: feeMax, newAccountRentMax: 2_100_000n, simError: final.sim.value.err,
    });
    const bytes = tx.serialize().length;
    if (bytes > TX_LIMIT) return { ok: false, refused: false, error: `Transaction is ${bytes} bytes, over the ${TX_LIMIT} byte limit.`, at };
    const soldPre = final.accounts[ata.toBase58()]?.pre;
    const txSha256 = assertSimulated(simulatedHashes, tx.serialize());
    return {
      ok: true, tx: Buffer.from(tx.serialize()).toString("base64"), bytes, ixCount: tx.message.compiledInstructions.length, units, computeLimit,
      usdcOutQuote: b.outAmount, minOut: b.otherAmountThreshold, usdcSimulated: verdict.usdcOut.toString(), priceImpactPct: String(b.priceImpactPct ?? ""),
      route: (b.routePlan ?? []).map((r) => r.swapInfo.label ?? "route"), sold: soldNow.toString(), balance: rawBalance.toString(), closes: canClose,
      closeSkipReason: canClose ? undefined : remainder > 0n ? `The route fills ${soldNow} of ${rawBalance} units at this size. ${remainder} units stay in the wallet and the account is not closed.` : "Token-2022 mint with extensions: the account may hold withheld fees, so it is not closed.",
      rentReclaimedLamports: canClose && soldPre && "lamports" in soldPre && soldPre.lamports !== undefined ? String(soldPre.lamports) : "0", txSha256, lastValidBlockHeight: b.blockhashWithMetadata.lastValidBlockHeight,
      memo, programs: [...new Set(programIds)], at,
    };
  } catch (e) {
    if (e instanceof GuardRefused) return { ok: false, refused: true, code: e.code, reason: e.reason, at };
    return { ok: false, refused: false, error: (e as Error).message.slice(0, 300), at };
  }
}
