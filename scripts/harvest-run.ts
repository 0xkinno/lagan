// Mainnet harvest session for the proof page. The harvest wallet buys three small long-tail positions with SOL,
// then sells each through the same builder and guard the site uses, signing locally. It also records one deliberate refusal.
// Usage: npx tsx --env-file=.env.local scripts/harvest-run.ts [--send]    (without --send it only simulates)
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { AddressLookupTableAccount, ComputeBudgetProgram, Connection, Keypair, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { canonical } from "../lib/solana/memo";
import { createHash } from "node:crypto";

const SEND = process.argv.includes("--send");
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const conn = new Connection(process.env.SOLANA_RPC_URL!, "confirmed");
const kp = Keypair.fromSecretKey(bs58.decode(process.env.HARVEST_WALLET_SECRET_BASE58!));
const owner = kp.publicKey.toBase58();
const WSOL = "So11111111111111111111111111111111111111112";
const TOKENS = [["FLOAT", "Bv1a7cEj5aRnJQhMw4kRQqAFesMSd5LwcDnUzq52BMmr"], ["ASI", "BZQNgbagwYnEUQULeeD2oZJvUP6zivXqz5eC9skWYfTE"], ["MEMECOINER", "6oWk8rNbizta49y9nVTwnjnBRTQGHtYtvGyVh9gWpump"]] as const;
const BUY_LAMPORTS = Number(process.env.BUY_LAMPORTS ?? 7_000_000);

const toIx = (i: { programId: string; accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[]; data: string }) => new TransactionInstruction({ programId: new PublicKey(i.programId), keys: i.accounts.map((k) => ({ pubkey: new PublicKey(k.pubkey), isSigner: k.isSigner, isWritable: k.isWritable })), data: Buffer.from(i.data, "base64") });

async function buy(mint: string) {
  const u = new URL("https://api.jup.ag/swap/v2/build");
  for (const [k, v] of Object.entries({ inputMint: WSOL, outputMint: mint, amount: String(BUY_LAMPORTS), taker: owner, slippageBps: 300 })) u.searchParams.set(k, String(v));
  const b = await (await fetch(u)).json();
  if (!b.swapInstruction) throw new Error("build failed " + JSON.stringify(b).slice(0, 200));
  const alts = Object.entries(b.addressesByLookupTableAddress ?? {}).map(([k, a]) => new AddressLookupTableAccount({ key: new PublicKey(k), state: { deactivationSlot: BigInt("18446744073709551615"), lastExtendedSlot: 0, lastExtendedSlotStartIndex: 0, addresses: (a as string[]).map((x) => new PublicKey(x)) } }));
  const bh = (await conn.getLatestBlockhash("confirmed"));
  const ixs = [ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }), ...b.computeBudgetInstructions.filter((i: { data: string }) => Buffer.from(i.data, "base64")[0] !== 2).map(toIx), ...b.setupInstructions.map(toIx), toIx(b.swapInstruction), ...(b.cleanupInstruction ? [toIx(b.cleanupInstruction)] : [])];
  const tx = new VersionedTransaction(new TransactionMessage({ payerKey: kp.publicKey, recentBlockhash: bh.blockhash, instructions: ixs }).compileToV0Message(alts));
  tx.sign([kp]);
  const sim = await conn.simulateTransaction(tx, { commitment: "confirmed" });
  if (sim.value.err) throw new Error("buy simulation failed " + JSON.stringify(sim.value.err));
  if (!SEND) return { sig: null as string | null, out: b.outAmount as string };
  const sig = await conn.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
  await conn.confirmTransaction({ signature: sig, ...bh }, "confirmed");
  return { sig, out: b.outAmount as string };
}

const solUsd = Number((await (await fetch(`${process.env.COINGECKO_BASE_URL}/onchain/simple/networks/solana/token_price/${WSOL}`, { headers: { "x-cg-pro-api-key": process.env.COINGECKO_API_KEY! } })).json()).data.attributes.token_prices[WSOL]);
const buyUsd = ((BUY_LAMPORTS / 1e9) * solUsd).toFixed(6);
const results: Record<string, unknown>[] = [];
const before = await conn.getBalance(kp.publicKey);
console.log("balance", before / 1e9, "SOL");
for (const [sym, mint] of TOKENS.filter(([s]) => !process.env.ONLY || s === process.env.ONLY)) {
  try {
    const known = JSON.parse(process.env.BUY_SIGS ?? "{}")[sym] as string | undefined;
    const bought = known ? { sig: known, out: "existing" } : await buy(mint);
    console.log(sym, "buy", bought.sig ?? "(simulated ok)", "out", bought.out);
    if (!SEND) { results.push({ sym, mint, buy: "simulated" }); continue; }
    await new Promise((r) => setTimeout(r, 2500));
    const bal = (await conn.getParsedTokenAccountsByOwner(kp.publicKey, { mint: new PublicKey(mint) })).value[0]?.account.data.parsed.info.tokenAmount;
    const lot = { id: bought.sig!, acquiredAt: new Date().toISOString(), units: String(bal.amount), basisUsd: buyUsd };
    const rec = { v: 1, wallet: owner, mint, method: "FIFO", lots: [lot], createdAt: new Date().toISOString() };
    const idHash = createHash("sha256").update(canonical(rec)).digest("hex");
    const post = async (extra: object) => (await fetch(BASE + "/api/harvest/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner, mint, method: "FIFO", idHash, slippageBps: 150, ...extra }) })).json();
    // deliberate refusal first, on the first token only
    if (sym === TOKENS[0][0] && !known) { const refused = await post({ tamper: "min_out" }); console.log("refusal", refused.code ?? refused.error); results.push({ kind: "refusal", sym, mint, code: refused.code, reason: refused.reason, at: refused.at }); }
    const h = await post({});
    if (!h.ok) { console.log(sym, "sell refused", h.code ?? h.error, h.reason ?? ""); results.push({ kind: "harvest", sym, mint, buySig: bought.sig, status: "refused", code: h.code, reason: h.reason ?? h.error }); continue; }
    const tx = VersionedTransaction.deserialize(Buffer.from(h.tx, "base64")); tx.sign([kp]);
    const sig = await conn.sendRawTransaction(tx.serialize(), { maxRetries: 3 });
    const bh = await conn.getLatestBlockhash("confirmed");
    await conn.confirmTransaction({ signature: sig, blockhash: bh.blockhash, lastValidBlockHeight: h.lastValidBlockHeight ?? bh.lastValidBlockHeight }, "confirmed");
    console.log(sym, "harvest", sig);
    results.push({ kind: "harvest", sym, mint, buySig: bought.sig, signature: sig, method: "FIFO", status: "confirmed", bytes: h.bytes, limit: 1232, instructions: h.ixCount, computeUnits: h.units, memo: h.memo, closesAccount: h.closes, usdcQuote: h.usdcOutQuote, minOut: h.minOut, at: new Date().toISOString() });
  } catch (e) { console.log(sym, "error", (e as Error).message.slice(0, 200)); results.push({ kind: "harvest", sym, mint, status: "error", reason: (e as Error).message.slice(0, 200) }); }
}
const after = await conn.getBalance(kp.publicKey);
if (SEND) {
  mkdirSync("proof/runs", { recursive: true });
  const f = `proof/runs/harvests-${new Date().toISOString().slice(0, 10)}.json`;
  const prev = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).harvests : [];
  writeFileSync(f, JSON.stringify({ wallet: owner, generatedAt: new Date().toISOString(), solBefore: before / 1e9, solAfter: after / 1e9, harvests: [...prev, ...results.filter((r) => r.kind === "harvest")], refusals: results.filter((r) => r.kind === "refusal") }, null, 1));
}
console.log("balance after", after / 1e9);
