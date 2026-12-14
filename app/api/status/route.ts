import { NextResponse } from "next/server";
import { allowed, bad, cached, ipOf, rateStore } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

/** Measured probes only, each with its timestamp. Nothing here is typed in. */
export async function GET(req: Request) {
  if (!(await allowed(`status:${ipOf(req)}`, 30))) return bad("Too many status checks from this visitor.", 429);
  return NextResponse.json(await cached("status", 30, () => run()));
}

async function run() {
  const probe = async (name: string, url: string, init?: RequestInit) => {
    const t = Date.now();
    try { const r = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) }); return { name, ok: r.ok, status: r.status, ms: Date.now() - t, at: new Date().toISOString() }; }
    catch (e) { return { name, ok: false, status: 0, ms: Date.now() - t, at: new Date().toISOString(), error: (e as Error).message }; }
  };
  const cgBase = process.env.COINGECKO_BASE_URL ?? "https://pro-api.coingecko.com/api/v3";
  const checks = await Promise.all([
    probe("coingecko_ping", `${cgBase}/ping`, { headers: { "x-cg-pro-api-key": process.env.COINGECKO_API_KEY ?? "" } }),
    probe("solana_rpc", process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }) }),
    probe("jupiter_build", "https://api.jup.ag/swap/v2/build?inputMint=So11111111111111111111111111111111111111112&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=1000000&taker=11111111111111111111111111111112"),
  ]);
  return ({ checks, fault: process.env.LAGAN_FAULT || null, killSwitch: process.env.LAGAN_KILL_SWITCH === "1", rateLimit: rateStore(), at: new Date().toISOString() });
}
