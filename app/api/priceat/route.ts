import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko/client";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";

export const maxDuration = 30;

/** Price of a token at a block time, from the pool's one-minute candle that contains it (CoinGecko pool OHLCV).
 *  The pool trades endpoint only serves the last 24 hours, so a candle is the historical source. Returns REVIEW, never a guess. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const pool = u.searchParams.get("pool"); const mint = u.searchParams.get("mint"); const at = Number(u.searchParams.get("at"));
  if (!isAddress(pool) || !isAddress(mint) || !Number.isInteger(at) || at < 1.7e9) return bad("pool, mint and unix time required");
  if (!(await allowed(`px:${ipOf(req)}`, 120))) return bad("Too many price reads from this visitor.", 429);
  try {
    const r = await cg<{ data: { attributes: { ohlcv_list: number[][] } } }>(`/onchain/networks/solana/pools/${pool}/ohlcv/minute`, { limit: 3, token: mint, before_timestamp: at + 60, include_empty_intervals: false });
    const c = r.data.data.attributes.ohlcv_list.find((x) => x[0] <= at && at < x[0] + 60) ?? null;
    if (!c) return NextResponse.json({ status: "REVIEW", reason: "no minute candle contains this time", at: r.at, request: r.request });
    return NextResponse.json({ status: "OBSERVED", priceUsd: String(c[4]), candle: { t: c[0], o: c[1], h: c[2], l: c[3], c: c[4] }, at: r.at, request: r.request });
  } catch (e) { return NextResponse.json({ status: "REVIEW", reason: (e as Error).message.slice(0, 120) }); }
}
