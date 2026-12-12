import { cg, CoinGeckoError } from "./client";
import { TradesPage } from "./schemas";

const iso = (d: Date) => d.toISOString().slice(0, 16);
export const WINDOW_DAYS = 30;

export type WindowResult = { trades: TradesPage["data"]; pages: number; restarts: number; request: { path: string; params: Record<string, unknown> }; at: string };

/** All trades of one wallet in one 30-day window. Expired cursor: restart the window and dedupe. */
export async function tradesInWindow(wallet: string, from: Date, to: Date, includeAnomalous = true): Promise<WindowResult> {
  const path = `/onchain/networks/solana/wallets/${wallet}/trades`;
  const out: TradesPage["data"] = [];
  let cursor: string | undefined;
  let restarts = 0;
  let pages = 0;
  let at = "";
  for (let guard = 0; guard < 60; guard++) {
    try {
      const r = await cg<unknown>(path, { from: iso(from), to: iso(to), include_anomalous: includeAnomalous, per_page: 300, cursor });
      at = r.at;
      const p = TradesPage.parse(r.data);
      pages++;
      out.push(...p.data);
      cursor = p.meta?.next_cursor ?? undefined;
      if (!cursor) break;
    } catch (e) {
      if (e instanceof CoinGeckoError && e.status === 400 && cursor && restarts < 3) { cursor = undefined; restarts++; continue; }
      throw e;
    }
  }
  const seen = new Set<string>();
  const trades = out.filter((t) => {
    const k = `${t.attributes.tx_hash}:${t.attributes.from_token_address}:${t.attributes.to_token_address}:${t.attributes.from_token_amount}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
  return { trades, pages, restarts, request: { path, params: { from: iso(from), to: iso(to), include_anomalous: includeAnomalous, per_page: 300 } }, at };
}

/** Window i counts back from `end`; window 0 is the most recent 30 days. */
export function windowBounds(end: Date, i: number): { from: Date; to: Date } {
  const to = new Date(end.getTime() - i * WINDOW_DAYS * 86400_000);
  return { from: new Date(to.getTime() - WINDOW_DAYS * 86400_000), to };
}
