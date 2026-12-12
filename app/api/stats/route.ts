import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";

export const dynamic = "force-dynamic";

/** Durable CoinGecko call counters since launch, from Redis. Reports "not configured" instead of a made-up zero. */
export async function GET() {
  if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) return NextResponse.json({ configured: false, note: "No durable counter store is connected on this deployment." });
  const r = new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
  const byPath = (await r.hgetall<Record<string, number>>("lagan:cg:calls")) ?? {};
  const total = Object.values(byPath).reduce((a, b) => a + Number(b), 0);
  const since = (await r.get<string>("lagan:since")) ?? (await r.set("lagan:since", new Date().toISOString(), { nx: true }), new Date().toISOString());
  return NextResponse.json({ configured: true, since, total, byPath, at: new Date().toISOString() });
}
