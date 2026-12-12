// Records one live scan of a public wallet into public/recorded/judge.json.
// Usage: BASE=http://localhost:3100 npx tsx scripts/record-wallet.ts <wallet>
import { writeFileSync, mkdirSync } from "node:fs";
import { buildLedger, type TokenMeta } from "../lib/ledger/build";
import type { WalletTrade } from "../lib/ledger/trades";

const BASE = process.env.BASE ?? "http://localhost:3100";
const wallet = process.argv[2];
if (!wallet) throw new Error("wallet address required");
const j = async <T,>(p: string): Promise<T> => { const r = await fetch(BASE + p); const b = await r.json(); if (!r.ok) throw new Error(`${p}: ${b.error ?? r.status}`); return b as T; };

const end = new Date().toISOString().slice(0, 16) + ":00Z";
const windows = Math.ceil((Date.now() - Date.UTC(2026, 0, 1)) / (30 * 86400_000));
const requests: { path: string; params: unknown }[] = [];
const trades: WalletTrade[] = [];
for (let w = 0; w < windows; w++) {
  const p = `/api/scan?wallet=${wallet}&w=${w}&end=${encodeURIComponent(end)}`;
  const r = await j<{ trades: WalletTrade[] }>(p); trades.push(...r.trades); requests.push({ path: "/api/scan", params: { wallet, w, end } });
}
let tokens: Record<string, TokenMeta> = {};
const mints = [...new Set(trades.flatMap((t) => [t.attributes.from_token_address, t.attributes.to_token_address]))];
for (let i = 0; i < mints.length; i += 30) tokens = { ...tokens, ...(await j<{ tokens: Record<string, TokenMeta> }>(`/api/tokens?mints=${mints.slice(i, i + 30).join(",")}`)).tokens };
const ledger = buildLedger(wallet, trades, tokens, { includeAnomalous: true });
const quotes: Record<string, unknown> = {}; const dead: Record<string, unknown> = {};
for (const p of ledger.positions.filter((x) => x.markedLoss?.gt(0) && x.heldUnits > 0n).slice(0, 8)) {
  try { quotes[p.mint] = await j(`/api/quote?mint=${p.mint}&amount=${p.heldUnits}&taker=${wallet}`); if (p.topPool) dead[p.mint] = await j(`/api/dead?pool=${p.topPool}`).catch(() => undefined); } catch { /* skip */ }
}
mkdirSync("public/recorded", { recursive: true });
writeFileSync("public/recorded/judge.json", JSON.stringify({ wallet, recordedAt: new Date().toISOString(), end, windows, requests, trades, tokens, quotes, dead }));
console.log(`recorded ${trades.length} trades, ${Object.keys(tokens).length} tokens, ${Object.keys(quotes).length} quotes`);
