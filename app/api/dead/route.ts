import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko/client";
import { LiquidityEvents } from "@/lib/coingecko/schemas";
import { bad, isAddress } from "@/lib/server/guard";

/** Dead pool evidence: remove-liquidity events (PumpSwap and Meteora DAMM v2 on Solana). */
export async function GET(req: Request) {
  const pool = new URL(req.url).searchParams.get("pool");
  if (!isAddress(pool)) return bad("pool required");
  try {
    const r = await cg<unknown>(`/onchain/networks/solana/pools/${pool}/liquidity_events`, { kind: "remove" });
    const p = LiquidityEvents.parse(r.data);
    const events = p.data.map((e) => ({ at: e.attributes.block_timestamp, tx: e.attributes.tx_hash, usd: e.attributes.volume_in_usd }));
    return NextResponse.json({ pool, events, at: r.at, request: r.request });
  } catch (e) { return bad((e as Error).message, 502); }
}
