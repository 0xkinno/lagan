import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";
import { verifyAnswers, type AnswersFile } from "@/lib/solana/auth";

const redis = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN ? new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN }) : null;

/** Saves the answers file under the wallet address, only if the primary wallet signed it. A message signature, never a transaction. */
export async function POST(req: Request) {
  if (!redis) return bad("No durable store is connected on this deployment. Your answers stay on this device.", 503);
  if (!(await allowed(`ans:${ipOf(req)}`, 20))) return bad("Too many saves from this visitor.", 429);
  const f = await req.json().catch(() => null) as (AnswersFile & { sig: string }) | null;
  if (!f || !isAddress(f.primary) || JSON.stringify(f).length > 200_000) return bad("bad answers file");
  if (!verifyAnswers(f)) return bad("signature does not match the answers", 400);
  await redis.set(`lagan:answers:${f.primary}`, JSON.stringify(f));
  return NextResponse.json({ saved: true, at: new Date().toISOString() });
}

export async function GET(req: Request) {
  const w = new URL(req.url).searchParams.get("wallet");
  if (!redis || !isAddress(w)) return bad("not available", 404);
  const raw = await redis.get<string | object>(`lagan:answers:${w}`);
  if (!raw) return NextResponse.json({ file: null });
  const file = (typeof raw === "string" ? JSON.parse(raw) : raw) as AnswersFile & { sig: string };
  return NextResponse.json({ file, verified: verifyAnswers(file) });
}
