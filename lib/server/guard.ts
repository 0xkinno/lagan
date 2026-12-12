import "server-only";
import { NextResponse } from "next/server";

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isAddress = (s: string | null): s is string => !!s && B58.test(s);

const hits = new Map<string, number[]>();
/** Per-IP cap on wallet scans. In memory per instance; the cap and its reason are shown on screen. */
export function scanAllowed(ip: string, limit = Number(process.env.LAGAN_SCANS_PER_IP_PER_10MIN ?? 6), windowMs = 600_000) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) { hits.set(ip, arr); return false; }
  arr.push(now); hits.set(ip, arr);
  return true;
}

export const ipOf = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
export const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
export const killed = () => process.env.LAGAN_KILL_SWITCH === "1";
