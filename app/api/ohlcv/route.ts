import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko/client";
import { bad, isAddress } from "@/lib/server/guard";

const TF = new Set(["minute", "hour", "day"]);
export async function GET(req: Request) {
  const u = new URL(req.url);
  const pool = u.searchParams.get("pool"); const tf = u.searchParams.get("tf") ?? "hour"; const token = u.searchParams.get("token");
  if (!isAddress(pool) || !TF.has(tf) || (token && !isAddress(token))) return bad("pool and timeframe required");
  try {
    const r = await cg<{ data: { attributes: { ohlcv_list: number[][] } } }>(`/onchain/networks/solana/pools/${pool}/ohlcv/${tf}`, {
      limit: 500, token: token ?? undefined, before_timestamp: u.searchParams.get("before") ?? undefined, include_empty_intervals: false });
    return NextResponse.json({ candles: r.data.data.attributes.ohlcv_list, at: r.at, request: r.request });
  } catch (e) { return bad((e as Error).message, 502); }
}
