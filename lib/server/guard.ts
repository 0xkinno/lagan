import "server-only";
import { NextResponse } from "next/server";

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isAddress = (s: string | null): s is string => !!s && B58.test(s);

import { Redis } from "@upstash/redis";
const redis = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN ? new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN }) : null;
export const rateStore = () => (redis ? "upstash-sliding-window" : "memory-per-instance");

const hits = new Map<string, number[]>();
function memAllowed(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) { hits.set(key, arr); return false; }
  arr.push(now); hits.set(key, arr);
  return true;
}
/** Sliding-window cap by key. Durable in Upstash when connected, otherwise in memory per instance. /api/status says which. */
export async function allowed(key: string, limit: number, windowMs = 600_000): Promise<boolean> {
  if (!redis) return memAllowed(key, limit, windowMs);
  try {
    const k = `lagan:rl:${key}`; const now = Date.now();
    const p = redis.pipeline();
    p.zremrangebyscore(k, 0, now - windowMs);
    p.zcard(k);
    const [, count] = (await p.exec()) as [unknown, number];
    if (Number(count) >= limit) return false;
    await redis.zadd(k, { score: now, member: `${now}:${Math.random().toString(36).slice(2, 8)}` });
    await redis.pexpire(k, windowMs);
    return true;
  } catch { return memAllowed(key, limit, windowMs); }
}
export const scanAllowed = (ip: string, limit = Number(process.env.LAGAN_SCANS_PER_IP_PER_10MIN ?? 6), windowMs = 600_000) => allowed(`scan:${ip}`, limit, windowMs);

export const ipOf = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
export const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
export const killed = () => process.env.LAGAN_KILL_SWITCH === "1";

/** Small server-side response cache in Upstash. Falls back to calling through when no store is connected. */
export async function cached<T>(key: string, ttlSec: number, fn: () => Promise<T>): Promise<T> {
  if (!redis) return fn();
  const k = `lagan:cache:${key}`;
  try { const hit = await redis.get<T>(k); if (hit !== null && hit !== undefined) return hit; } catch { /* read through */ }
  const v = await fn();
  try { await redis.set(k, JSON.stringify(v), { ex: ttlSec }); } catch { /* cache is best effort */ }
  return v;
}
