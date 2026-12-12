import "server-only";
import { Redis } from "@upstash/redis";

const BASE = process.env.COINGECKO_BASE_URL ?? "https://pro-api.coingecko.com/api/v3";

const redis = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN
  ? new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN })
  : null;

export class CoinGeckoError extends Error {
  constructor(public status: number, public path: string, msg: string) { super(msg); }
}

type Params = Record<string, string | number | boolean | undefined>;

/** Path with addresses and mints masked, so counters group by endpoint, not by wallet. */
export const maskPath = (p: string) => p.replace(/\/[1-9A-HJ-NP-Za-km-z]{32,44}(?=\/|$)/g, "/:addr").replace(/\/0x[0-9a-fA-F]{40}/g, "/:addr");

export type CgResult<T> = { data: T; at: string; request: { path: string; params: Params } };

/** Every call is counted durably in Redis (since launch), never per process. */
export async function cg<T>(path: string, params: Params = {}): Promise<CgResult<T>> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set");
  if (process.env.LAGAN_KILL_SWITCH === "1") throw new CoinGeckoError(503, path, "kill switch on");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
  let last = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { "x-cg-pro-api-key": key, accept: "application/json" }, cache: "no-store" });
    void redis?.hincrby("lagan:cg:calls", maskPath(path), 1).catch(() => {});
    void redis?.incr(`lagan:cg:day:${new Date().toISOString().slice(0, 10)}`).catch(() => {});
    if (res.ok) return { data: (await res.json()) as T, at: new Date().toISOString(), request: { path, params } };
    last = res.status;
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 400 * 2 ** attempt)); continue; }
    throw new CoinGeckoError(res.status, path, (await res.text()).slice(0, 300));
  }
  throw new CoinGeckoError(last || 429, path, "failed after retries");
}
