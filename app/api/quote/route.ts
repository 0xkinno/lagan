import { NextResponse } from "next/server";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";
import { USDC } from "@/lib/ledger/trades";

const JUP = "https://api.jup.ag/swap/v2/build";

/** Live exit quote for a full balance into USDC. This is the realisable side of "marked vs realisable". */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const mint = u.searchParams.get("mint"); const amount = u.searchParams.get("amount"); const taker = u.searchParams.get("taker");
  if (!isAddress(mint) || !isAddress(taker) || !amount || !/^\d{1,30}$/.test(amount)) return bad("mint, taker and raw amount required");
  if (!(await allowed(`quote:${ipOf(req)}`, 60))) return bad("Too many quote requests from this visitor.", 429);
  const url = new URL(JUP);
  Object.entries({ inputMint: mint, outputMint: USDC, amount, taker, slippageBps: "100" }).forEach(([k, v]) => url.searchParams.set(k, v));
  const drift = process.env.LAGAN_FAULT === "quote_drift";
  try {
    const res = await fetch(url, { headers: process.env.JUPITER_API_KEY ? { "x-api-key": process.env.JUPITER_API_KEY } : {}, cache: "no-store" });
    const at = new Date().toISOString();
    if (!res.ok) return NextResponse.json({ routable: false, status: res.status, reason: (await res.text()).slice(0, 200), at });
    const b = await res.json();
    const out = BigInt(b.outAmount) * (drift ? 2n : 1n);
    return NextResponse.json({ routable: true, outUsdc: out.toString(), minOutUsdc: String(b.otherAmountThreshold), priceImpactPct: b.priceImpactPct, route: b.routePlan?.map((r: { swapInfo: { label: string } }) => r.swapInfo.label), at });
  } catch (e) { return NextResponse.json({ routable: false, reason: (e as Error).message, at: new Date().toISOString() }); }
}
