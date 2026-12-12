// Plain fetch helper for scripts (the app client is server-only). Counts calls so cost per wallet can be reported.
export const KEY = process.env.COINGECKO_API_KEY!;
export const BASE = process.env.COINGECKO_BASE_URL ?? "https://pro-api.coingecko.com/api/v3";
export const RPC = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
export const counter = { calls: 0 };

let gate = Promise.resolve();
/** Keeps the script under ~6 requests per second so shared rate limits stay healthy. */
const throttle = () => { const p = gate.then(() => new Promise<void>((r) => setTimeout(r, 170))); gate = p; return p; };

export async function cgGet<T = any>(path: string, params: Record<string, string | number | boolean | undefined> = {}): Promise<T> {
  const u = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, String(v));
  for (let a = 0; a < 5; a++) {
    counter.calls++;
    await throttle();
    const r = await fetch(u, { headers: { "x-cg-pro-api-key": KEY, accept: "application/json" } });
    if (r.ok) return (await r.json()) as T;
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 600 * 2 ** a)); continue; }
    const err: any = new Error(`${r.status} ${path} ${(await r.text()).slice(0, 160)}`); err.status = r.status; throw err;
  }
  throw new Error(`failed ${path}`);
}

export async function rpc<T = any>(method: string, params: unknown[]): Promise<T> {
  for (let a = 0; a < 5; a++) {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
    if (r.status === 429) { await new Promise((s) => setTimeout(s, 500 * 2 ** a)); continue; }
    const j = await r.json();
    if (j.error) throw new Error(`${method}: ${j.error.message}`);
    return j.result as T;
  }
  throw new Error(`rpc failed ${method}`);
}

export async function pool<T, R>(items: T[], n: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

export const iso = (d: Date) => d.toISOString().slice(0, 16);
export const MAJORS = new Set(["So11111111111111111111111111111111111111112", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);

/** All wallet trades from `start` to `end`, in 30-day windows with cursor walk and dedupe. */
export async function walletTrades(wallet: string, start: Date, end: Date, anomalous = true, maxTrades = Infinity) {
  const out: any[] = [];
  for (let to = end.getTime(); to > start.getTime(); to -= 30 * 86400_000) {
    const from = Math.max(start.getTime(), to - 30 * 86400_000);
    let cursor: string | undefined; let restarts = 0;
    for (let g = 0; g < 80; g++) {
      try {
        const j = await cgGet(`/onchain/networks/solana/wallets/${wallet}/trades`, { from: iso(new Date(from)), to: iso(new Date(to)), include_anomalous: anomalous, per_page: 300, cursor });
        out.push(...j.data); if (out.length > maxTrades) return out; cursor = j.meta?.next_cursor ?? undefined; if (!cursor) break;
      } catch (e: any) { if (e.status === 400 && cursor && restarts++ < 3) { cursor = undefined; continue; } throw e; }
    }
  }
  const seen = new Set<string>();
  return out.filter((t) => { const a = t.attributes; const k = `${a.tx_hash}:${a.from_token_address}:${a.to_token_address}:${a.from_token_amount}`; return seen.has(k) ? false : (seen.add(k), true); });
}
