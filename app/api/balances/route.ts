import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko/client";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";

export const maxDuration = 30;

type Bal = { data: { attributes: { balances: { address: string; token_type: string; decimals: number; balance_raw: string; symbol?: string }[] } } };

/** Wallet Balances from CoinGecko, used to reconcile the ledger's held units. Falls back to RPC when CoinGecko fails, and says so. */
export async function GET(req: Request) {
  const wallet = new URL(req.url).searchParams.get("wallet");
  if (!isAddress(wallet)) return bad("wallet must be a Solana address");
  if (!(await allowed(`bal:${ipOf(req)}`, 60))) return bad("Too many balance reads from this visitor.", 429);
  try {
    const r = await cg<Bal>(`/onchain/wallets/${wallet}/balances`, { networks: "solana" });
    const balances: Record<string, string> = {};
    for (const b of r.data.data.attributes.balances) if (b.token_type === "spl") balances[b.address] = b.balance_raw;
    return NextResponse.json({ source: "coingecko", balances, at: r.at, request: r.request });
  } catch {
    try {
      const rpc = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
      const balances: Record<string, string> = {};
      for (const program of ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]) {
        const res = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getParsedTokenAccountsByOwner", params: [wallet, { programId: program }, { encoding: "jsonParsed" }] }) });
        const j = await res.json() as { result?: { value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string } } } } } }[] } };
        for (const v of j.result?.value ?? []) { const i = v.account.data.parsed.info; balances[i.mint] = String(BigInt(balances[i.mint] ?? "0") + BigInt(i.tokenAmount.amount)); }
      }
      return NextResponse.json({ source: "rpc-fallback", balances, at: new Date().toISOString() });
    } catch (e) { return bad((e as Error).message, 502); }
  }
}
