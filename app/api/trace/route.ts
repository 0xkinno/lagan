import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko/client";
import { tradesInWindow } from "@/lib/coingecko/wallet";
import { valueTrade } from "@/lib/ledger/trades";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";

export const maxDuration = 60;

/** Recompute one lot from live CoinGecko: the trade, its valuation leg and the pool minute candle. Every input is returned with its request path (no key) and time. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const wallet = u.searchParams.get("wallet"); const lot = u.searchParams.get("lot") ?? "";
  if (!isAddress(wallet)) return bad("wallet must be a Solana address");
  const tradeId = lot.replace(/:l$/, "");
  const ts = Number(tradeId.split("_").pop());
  if (!/^solana_\d+_[1-9A-HJ-NP-Za-km-z]+_\d+_\d{10}$/.test(tradeId) || !Number.isFinite(ts)) return bad("lot must be a CoinGecko trade id with :l");
  if (!(await allowed(`trace:${ipOf(req)}`, 30))) return bad("Too many recomputes from this visitor.", 429);
  try {
    const from = new Date((ts - 120) * 1000), to = new Date((ts + 120) * 1000);
    const w = await tradesInWindow(wallet, from, to, true);
    const t = w.trades.find((x) => x.id === tradeId);
    if (!t) return NextResponse.json({ found: false, reason: "CoinGecko did not return this trade for the wallet in a four minute window around it.", request: w.request, at: w.at });
    const a = t.attributes; const val = valueTrade(a);
    const minute = Math.floor(ts / 60) * 60;
    const candlePath = `/onchain/networks/solana/pools/${a.pool_address}/ohlcv/minute`;
    const c = await cg<{ data: { attributes: { ohlcv_list: number[][] } } }>(candlePath, { limit: 3, token: a.to_token_address, before_timestamp: minute + 60, include_empty_intervals: false });
    const candle = c.data.data.attributes.ohlcv_list.find((x) => x[0] === minute) ?? null;
    return NextResponse.json({
      found: true, lot, trade: { id: t.id, tx: a.tx_hash, at: a.block_timestamp, from: a.from_token_address, to: a.to_token_address, fromAmount: a.from_token_amount, toAmount: a.to_token_amount, anomalous: a.is_anomalous },
      valuation: val ? { usd: val.usd.toString(), by: val.by } : null,
      candle: candle ? { t: candle[0], open: candle[1], high: candle[2], low: candle[3], close: candle[4], volume: candle[5] } : null,
      inputs: [{ path: w.request.path, params: w.request.params, at: w.at }, { path: candlePath, params: c.request.params, at: c.at }],
    });
  } catch (e) { return bad((e as Error).message, 502); }
}
