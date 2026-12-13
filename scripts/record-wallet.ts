// Records one live scan of a public wallet into public/recorded/judge.json.
// Usage: BASE=http://localhost:3100 npx tsx scripts/record-wallet.ts <wallet>
import { writeFileSync, mkdirSync } from "node:fs";
import { buildLedger, type TokenMeta } from "../lib/ledger/build";
import type { WalletTrade } from "../lib/ledger/trades";
import type { Transfer } from "../lib/ledger/transfers";
import { reconcile } from "../lib/ledger/reconcile";

const BASE = process.env.BASE ?? "http://localhost:3100";
const wallet = process.argv[2];
if (!wallet) throw new Error("wallet address required");
const j = async <T,>(p: string): Promise<T> => { const r = await fetch(BASE + p); const b = await r.json(); if (!r.ok) throw new Error(`${p}: ${b.error ?? r.status}`); return b as T; };

const end = new Date().toISOString().slice(0, 16) + ":00Z";
const windows = Math.ceil((Date.now() - Date.UTC(2026, 0, 1)) / (30 * 86400_000));
const requests: { path: string; params: unknown }[] = [];
const trades: WalletTrade[] = []; const transfers: Transfer[] = [];
for (let w = 0; w < windows; w++) {
  const p = `/api/scan?wallet=${wallet}&w=${w}&end=${encodeURIComponent(end)}`;
  const r = await j<{ trades: WalletTrade[] }>(p); trades.push(...r.trades); requests.push({ path: "/api/scan", params: { wallet, w, end } });
  const x = await j<{ transfers: Transfer[] }>(`/api/transfers?wallet=${wallet}&w=${w}&end=${encodeURIComponent(end)}`); transfers.push(...x.transfers); requests.push({ path: "/api/transfers", params: { wallet, w, end } });
}
let tokens: Record<string, TokenMeta> = {};
const mints = [...new Set([...trades.flatMap((t) => [t.attributes.from_token_address, t.attributes.to_token_address]), ...transfers.map((t) => t.attributes.token_address)])];
for (let i = 0; i < mints.length; i += 30) tokens = { ...tokens, ...(await j<{ tokens: Record<string, TokenMeta> }>(`/api/tokens?mints=${mints.slice(i, i + 30).join(",")}`)).tokens };
const fees: Record<string, unknown> = {};
const sigs = [...new Set(trades.map((t) => t.attributes.tx_hash))];
for (let i = 0; i < sigs.length; i += 40) {
  const r = await fetch(BASE + "/api/fees", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet, sigs: sigs.slice(i, i + 40) }) }); const b = await r.json();
  if (r.ok) Object.assign(fees, b.fees);
}
const balances = await j<{ source: string; balances: Record<string, string>; at: string }>(`/api/balances?wallet=${wallet}`);
const ledger = buildLedger(wallet, trades, tokens, { includeAnomalous: true, transfers });
const quotes: Record<string, unknown> = {}; const dead: Record<string, unknown> = {};
for (const p of ledger.positions.filter((x) => x.markedLoss?.gt(0) && x.heldUnits > 0n).slice(0, 8)) {
  try { quotes[p.mint] = await j(`/api/quote?mint=${p.mint}&amount=${p.heldUnits}&taker=${wallet}`); if (p.topPool) dead[p.mint] = await j(`/api/dead?pool=${p.topPool}`).catch(() => undefined); } catch { /* skip */ }
}
mkdirSync("public/recorded", { recursive: true });
writeFileSync("public/recorded/judge.json", JSON.stringify({ wallet, recordedAt: new Date().toISOString(), end, windows, requests, trades, transfers, fees, balances, tokens, quotes, dead }));
const rc = reconcile(ledger.result.open, balances.balances, [wallet]);
console.log(`reconcile: ${Object.values(rc).filter((r) => r.match).length} of ${Object.keys(rc).length} mints match; open questions ${ledger.reviews.filter((r) => r.kind === "inflow" || r.kind === "outflow").length}; transfers ${transfers.length}`);
console.log(`recorded ${trades.length} trades, ${Object.keys(tokens).length} tokens, ${Object.keys(quotes).length} quotes`);
