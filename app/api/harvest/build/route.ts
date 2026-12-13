import { NextResponse } from "next/server";
import { buildHarvest, type Tamper } from "@/lib/solana/harvest";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";

export const maxDuration = 60;

/** Compose, simulate and guard one harvest transaction. Returns an unsigned transaction only when the guard passes. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as { owner?: string; mint?: string; method?: string; idHash?: string; slippageBps?: number; tamper?: string } | null;
  if (!b || !isAddress(b.owner ?? null) || !isAddress(b.mint ?? null) || !/^[0-9a-f]{64}$/.test(b.idHash ?? "")) return bad("owner, mint and a 64 hex idHash are required");
  if (!(await allowed(`build:${ipOf(req)}`, 20))) return bad("Too many harvest builds from this visitor. Try again in a few minutes.", 429);
  const method = b.method === "SPECID" ? "SPECID" : "FIFO";
  const slippage = Math.min(500, Math.max(10, Number(b.slippageBps ?? 100)));
  const tamper = (["min_out", "unknown_program", "extra_transfer", "no_close"].includes(b.tamper ?? "") ? b.tamper : "none") as Tamper;
  const r = await buildHarvest({ owner: b.owner!, mint: b.mint!, method, idHash: b.idHash!, slippageBps: slippage, tamper });
  return NextResponse.json(r, { status: 200 });
}
