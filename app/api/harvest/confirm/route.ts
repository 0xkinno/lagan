import { NextResponse } from "next/server";
import { rpcConn } from "@/lib/solana/harvest";
import { USDC } from "@/lib/ledger/trades";
import { bad, isAddress } from "@/lib/server/guard";

/** Reads the confirmed transaction back from mainnet: the memo as written onchain, actual USDC received (not the quote), fee, SOL change, rent. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const sig = u.searchParams.get("sig"), owner = u.searchParams.get("owner"), mint = u.searchParams.get("mint");
  if (!sig || !/^[1-9A-HJ-NP-Za-km-z]{60,100}$/.test(sig) || !isAddress(owner) || !isAddress(mint)) return bad("sig, owner and mint required");
  const conn = rpcConn();
  const st = (await conn.getSignatureStatuses([sig], { searchTransactionHistory: true })).value[0];
  if (!st) return NextResponse.json({ status: "pending" });
  if (st.err) return NextResponse.json({ status: "failed", err: st.err });
  if (!st.confirmationStatus || st.confirmationStatus === "processed") return NextResponse.json({ status: "processed" });
  const tx = await conn.getParsedTransaction(sig, { maxSupportedTransactionVersion: 1, commitment: "confirmed" }).catch(() => null);
  if (!tx?.meta) return NextResponse.json({ status: st.confirmationStatus });
  const sum = (arr: typeof tx.meta.postTokenBalances, m: string) => (arr ?? []).filter((b) => b.mint === m && b.owner === owner).reduce((a, b) => a + BigInt(b.uiTokenAmount.amount), 0n);
  const d = (m: string) => sum(tx.meta!.postTokenBalances, m) - sum(tx.meta!.preTokenBalances, m);
  const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey.toBase58());
  const i = keys.indexOf(owner!);
  const memoIx = tx.transaction.message.instructions.find((x) => "program" in x && x.program === "spl-memo") as { parsed?: unknown } | undefined;
  const memo = typeof memoIx?.parsed === "string" ? memoIx.parsed : null;
  return NextResponse.json({
    memo, status: st.confirmationStatus, slot: tx.slot, blockTime: tx.blockTime, feeLamports: tx.meta.fee,
    usdcReceivedRaw: d(USDC).toString(), soldRaw: (-d(mint!)).toString(), solDeltaLamports: i >= 0 ? String(tx.meta.postBalances[i] - tx.meta.preBalances[i]) : null,
    instructions: tx.transaction.message.instructions.length, computeUnits: tx.meta.computeUnitsConsumed ?? null,
  });
}
