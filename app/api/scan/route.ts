import { NextResponse } from "next/server";
import { tradesInWindow, windowBounds } from "@/lib/coingecko/wallet";
import { CoinGeckoError } from "@/lib/coingecko/client";
import { bad, ipOf, isAddress, killed, scanAllowed } from "@/lib/server/guard";

export const maxDuration = 60;

/** One 30-day window of one wallet per request. The browser drives the walk. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const wallet = u.searchParams.get("wallet");
  const w = Number(u.searchParams.get("w") ?? 0);
  const endParam = u.searchParams.get("end");
  const anomalous = process.env.LAGAN_FAULT === "hide_anomalous" ? false : u.searchParams.get("anomalous") !== "0";
  if (!isAddress(wallet)) return bad("wallet must be a Solana address");
  if (!Number.isInteger(w) || w < 0 || w > 60) return bad("w out of range");
  if (killed()) return bad("Scans are paused by the daily budget kill switch.", 503);
  if (w === 0 && !(await scanAllowed(ipOf(req)))) return bad("Scan limit reached: 6 wallets per 10 minutes per visitor. This keeps the public CoinGecko budget alive for everyone.", 429);
  if (w > 0 && !(await scanAllowed(`w:${ipOf(req)}`, 120))) return bad("Too many window requests from this visitor.", 429);
  const end = endParam ? new Date(endParam) : new Date();
  if (Number.isNaN(end.getTime())) return bad("bad end");
  const { from, to } = windowBounds(end, w);
  try {
    const r = await tradesInWindow(wallet, from, to, anomalous);
    return NextResponse.json({ wallet, w, from: from.toISOString(), to: to.toISOString(), trades: r.trades, pages: r.pages, restarts: r.restarts, request: r.request, at: r.at });
  } catch (e) {
    if (e instanceof CoinGeckoError) return bad(`CoinGecko ${e.status}: ${e.message}`, e.status === 429 ? 429 : 502);
    return bad((e as Error).message, 500);
  }
}
