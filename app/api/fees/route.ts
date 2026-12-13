import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";
import { readFee, type TxFee } from "@/lib/solana/fees";

export const maxDuration = 60;
const redis = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN ? new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN }) : null;

/** Fees paid by the wallet, read from transaction meta (RPC getTransaction), batched and cached by signature. A failed read says so, never zero. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as { wallet?: string; sigs?: string[] } | null;
  if (!b || !isAddress(b.wallet ?? null) || !Array.isArray(b.sigs) || b.sigs.length > 40 || !b.sigs.every((s) => /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(s))) return bad("wallet and up to 40 signatures required");
  if (!(await allowed(`fees:${ipOf(req)}`, 120))) return bad("Too many fee reads from this visitor.", 429);
  const wallet = b.wallet!; const out: Record<string, TxFee> = {};
  const cached = redis ? await redis.mget<(TxFee | null)[]>(...b.sigs.map((s) => `lagan:fee:${wallet}:${s}`)).catch(() => []) : [];
  const need: string[] = [];
  b.sigs.forEach((s, i) => { const c = cached?.[i]; if (c) out[s] = c; else need.push(s); });
  if (need.length) {
    const rpc = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
    try {
      const res = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(need.map((s, i) => ({ jsonrpc: "2.0", id: i, method: "getTransaction", params: [s, { encoding: "jsonParsed", maxSupportedTransactionVersion: 255, commitment: "confirmed" }] }))) });
      const arr = await res.json() as { id: number; result?: unknown; error?: { message: string } }[];
      if (!Array.isArray(arr)) throw new Error("rpc batch failed");
      for (const r of arr) {
        const s = need[r.id]; const f: TxFee = r.error ? { ok: false, reason: r.error.message.slice(0, 80) } : readFee(r.result as Parameters<typeof readFee>[0], wallet);
        out[s] = f;
        if (redis && f.ok) void redis.set(`lagan:fee:${wallet}:${s}`, f, { ex: 60 * 60 * 24 * 90 }).catch(() => {});
      }
    } catch (e) { for (const s of need) out[s] = { ok: false, reason: (e as Error).message.slice(0, 80) }; }
  }
  return NextResponse.json({ fees: out, at: new Date().toISOString() });
}
