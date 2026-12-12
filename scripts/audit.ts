// Three-way audit on the committed wallet set (proof/wallets.json). Every miss is published by trade id.
//   Q1 token amount vs the wallet's own onchain balance change (Solana RPC getTransaction)
//   Q2 trade price vs the pool's one-minute candle range, widened by the plan's 3%
//   Q3 our average-cost realized PnL per token vs CoinGecko Wallet PnL
//   Q4 counterfactual: a listed-coins-only pricer    Q5 include_anomalous=false    Q6 both error directions
// Usage: npx tsx --env-file=.env.local scripts/audit.ts [limitWallets]
import { readFileSync, writeFileSync } from "node:fs";
import Decimal from "decimal.js";
import { cgGet, counter, pool, rpc, walletTrades } from "./lib/cg";
import { buildLedger, type TokenMeta } from "../lib/ledger/build";
import { BASE_MINTS, toRaw, valueTrade, type WalletTrade } from "../lib/ledger/trades";

const plan = JSON.parse(readFileSync("proof/plan.json", "utf8"));
const set = JSON.parse(readFileSync("proof/wallets.json", "utf8"));
const START = new Date("2024-01-01T00:00:00Z");
const YEAR0 = Date.UTC(2026, 0, 1) / 1000;
const END = new Date();
const limit = Number(process.argv[2] ?? set.wallets.length);
const tol = plan.thresholds.q2CandleWidenPct / 100;

type Miss = { q: string; wallet: string; id: string; reason: string };
const misses: Miss[] = [];
const wallets: any[] = [];
const tokenCache: Record<string, TokenMeta> = {};

async function tokensFor(mints: string[]) {
  const need = mints.filter((m) => !tokenCache[m]);
  for (let i = 0; i < need.length; i += 30) {
    const j = await cgGet(`/onchain/networks/solana/tokens/multi/${need.slice(i, i + 30).join(",")}`, { include: "top_pools" }).catch(() => ({ data: [] }));
    for (const t of j.data) {
      const a = t.attributes;
      tokenCache[a.address] = { mint: a.address, symbol: a.symbol, name: a.name, decimals: a.decimals, priceUsd: a.price_usd, listed: !!a.coingecko_coin_id, coingeckoCoinId: a.coingecko_coin_id ?? null, reserveUsd: a.total_reserve_in_usd ?? null, topPool: t.relationships?.top_pools?.data?.[0]?.id?.replace(/^solana_/, "") ?? null };
    }
  }
}

async function txDelta(sig: string, wallet: string, mint: string): Promise<bigint | null> {
  const r = await rpc("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]).catch(() => null);
  if (!r?.meta) return null;
  const sum = (arr: any[]): bigint => (arr ?? []).filter((b: any) => b.mint === mint && b.owner === wallet).reduce((a: bigint, b: any) => a + BigInt(b.uiTokenAmount.amount), 0n);
  return sum(r.meta.postTokenBalances) - sum(r.meta.preTokenBalances);
}

async function minuteCandle(poolAddr: string, mint: string, ts: number) {
  const minute = Math.floor(ts / 60) * 60;
  const j = await cgGet(`/onchain/networks/solana/pools/${poolAddr}/ohlcv/minute`, { before_timestamp: minute + 60, limit: 2, token: mint, include_empty_intervals: false }).catch(() => null);
  const list: number[][] = j?.data?.attributes?.ohlcv_list ?? [];
  return list.find((c) => c[0] === minute) ?? null;
}

/** Average-cost realized PnL per token from the same trades (running average, valued by the base leg). */
function avgCostPnl(trades: WalletTrade[]) {
  const st = new Map<string, { units: Decimal; cost: Decimal; realized: Decimal }>();
  const sorted = [...trades].sort((a, b) => a.attributes.block_timestamp.localeCompare(b.attributes.block_timestamp));
  for (const t of sorted) {
    const a = t.attributes; const v = valueTrade(a); if (!v) continue;
    if (!BASE_MINTS.has(a.to_token_address)) { const s = st.get(a.to_token_address) ?? { units: new Decimal(0), cost: new Decimal(0), realized: new Decimal(0) }; s.units = s.units.add(a.to_token_amount); s.cost = s.cost.add(v.usd); st.set(a.to_token_address, s); }
    if (!BASE_MINTS.has(a.from_token_address)) {
      const s = st.get(a.from_token_address) ?? { units: new Decimal(0), cost: new Decimal(0), realized: new Decimal(0) };
      const u = new Decimal(a.from_token_amount); const avg = s.units.gt(0) ? s.cost.div(s.units) : new Decimal(0);
      const sold = Decimal.min(u, s.units); s.realized = s.realized.add(v.usd.sub(avg.mul(u)));
      s.units = s.units.sub(sold); s.cost = s.cost.sub(avg.mul(sold)); st.set(a.from_token_address, s);
    }
  }
  return st;
}

const totals = { wallets: 0, disposals2026: 0, q1Checked: 0, q1Match: 0, q1Unavailable: 0, q2Checked: 0, q2Inside: 0, q2NoCandle: 0, q3Tokens: 0, q3Within1: 0, q3Within5: 0,
  longTailDisposals: 0, listedDisposals: 0, lossUnrecordedUsd: new Decimal(0), lossTotalUsd: new Decimal(0), anomalousTrades: 0, tradesTotal: 0, anomalousBasisUsd: new Decimal(0), realizedDeltaUsd: new Decimal(0),
  wronglyPriced: 0, wronglyRefused: 0, reviewTrades: 0 };

for (const w of set.wallets.slice(0, limit)) {
  const wallet: string = w.wallet; const callsBefore = counter.calls;
  try {
    const trades: WalletTrade[] = await walletTrades(wallet, START, END, true);
    await tokensFor([...new Set(trades.flatMap((t) => [t.attributes.from_token_address, t.attributes.to_token_address]))]);
    const withAn = buildLedger(wallet, trades, tokenCache, { includeAnomalous: true });
    const noAn = buildLedger(wallet, trades, tokenCache, { includeAnomalous: false });
    const year = trades.filter((t) => Date.parse(t.attributes.block_timestamp) / 1000 >= YEAR0);
    const disposals = year.filter((t) => !BASE_MINTS.has(t.attributes.from_token_address) && tokenCache[t.attributes.from_token_address]);
    totals.wallets++; totals.disposals2026 += disposals.length; totals.tradesTotal += year.length;
    const an = year.filter((t) => t.attributes.is_anomalous);
    totals.anomalousTrades += an.length;
    for (const t of an) { const v = valueTrade(t.attributes); if (v) totals.anomalousBasisUsd = totals.anomalousBasisUsd.add(v.usd); }
    totals.realizedDeltaUsd = totals.realizedDeltaUsd.add(withAn.totals.realizedYear.sub(noAn.totals.realizedYear));
    // Q4 counterfactual
    const wd = new Set(withAn.rows.map((r) => r.ref));
    for (const t of disposals) { const listed = tokenCache[t.attributes.from_token_address].listed; listed ? totals.listedDisposals++ : totals.longTailDisposals++; }
    for (const m of withAn.result.matched) if (m.soldAt >= YEAR0) { const loss = m.basisUsd.sub(m.proceedsUsd); if (loss.gt(0)) { totals.lossTotalUsd = totals.lossTotalUsd.add(loss); if (!tokenCache[m.mint]?.listed) totals.lossUnrecordedUsd = totals.lossUnrecordedUsd.add(loss); } }
    void wd;
    // Q1 and Q2 per disposal (grouped by tx and mint for Q1)
    const byTx = new Map<string, WalletTrade[]>();
    for (const t of disposals) { const k = `${t.attributes.tx_hash}|${t.attributes.from_token_address}`; (byTx.get(k) ?? byTx.set(k, []).get(k)!).push(t); }
    await pool([...byTx.entries()], 3, async ([k, ts]) => {
      const [sig, mint] = k.split("|"); const dec = tokenCache[mint].decimals;
      const expected = ts.reduce((a, t) => a + toRaw(t.attributes.from_token_amount, dec), 0n);
      const d = await txDelta(sig, wallet, mint);
      if (d === null) { totals.q1Unavailable++; return; }
      totals.q1Checked++;
      if (-d === expected) totals.q1Match++; else { totals.wronglyPriced++; misses.push({ q: "Q1", wallet, id: ts[0].id, reason: `onchain delta ${-d} vs CoinGecko ${expected}` }); }
    });
    await pool(disposals, 3, async (t) => {
      const a = t.attributes; const ts = Date.parse(a.block_timestamp) / 1000; const mint = a.from_token_address;
      const price = new Decimal(a.price_from_in_usd ?? "NaN");
      const c = price.isNaN() ? null : await minuteCandle(a.pool_address, mint, ts);
      if (price.isNaN()) return;
      if (!c) { totals.q2NoCandle++; return; }
      totals.q2Checked++;
      const lo = c[3] * (1 - tol), hi = c[2] * (1 + tol);
      if (price.gte(lo) && price.lte(hi)) totals.q2Inside++; else { totals.wronglyPriced++; misses.push({ q: "Q2", wallet, id: t.id, reason: `price ${price.toSignificantDigits(6)} outside candle ${c[3]}..${c[2]}` }); }
    });
    // Q6 wrongly refused: trades we could not value although a minute candle with volume existed
    for (const s of withAn.skipped.filter((x) => /valuation/.test(x.reason))) {
      totals.reviewTrades++; const t = trades.find((x) => x.id === s.id)!; const c = await minuteCandle(t.attributes.pool_address, t.attributes.from_token_address, Date.parse(t.attributes.block_timestamp) / 1000);
      if (c && c[5] > 0) { totals.wronglyRefused++; misses.push({ q: "Q6", wallet, id: s.id, reason: "marked REVIEW but the pool minute candle had volume" }); }
    }
    // Q3 PnL
    const pnl = await cgGet(`/onchain/wallets/${wallet}/pnl`, { networks: "solana", per_page: 300 }).catch(() => null);
    const mine = avgCostPnl(trades);
    const rows3: any[] = [];
    for (const ts of pnl?.data?.attributes?.token_stats ?? []) {
      if (ts.realized_pnl_usd === null || !mine.has(ts.address)) continue;
      const cgv = new Decimal(ts.realized_pnl_usd); const my = mine.get(ts.address)!.realized;
      const diff = my.sub(cgv).abs(); const rel = cgv.isZero() ? (my.isZero() ? new Decimal(0) : new Decimal(1)) : diff.div(cgv.abs());
      totals.q3Tokens++; if (rel.lte(0.01) || diff.lte(0.01)) totals.q3Within1++; if (rel.lte(0.05) || diff.lte(0.01)) totals.q3Within5++;
      rows3.push({ mint: ts.address, symbol: ts.symbol, cg: cgv.toFixed(2), lagan: my.toFixed(2), relPct: rel.mul(100).toFixed(2) });
    }
    for (const r of rows3.filter((x) => Number(x.relPct) > 5 && Math.abs(Number(x.cg) - Number(x.lagan)) > 0.01)) misses.push({ q: "Q3", wallet, id: r.mint, reason: `CoinGecko ${r.cg} vs Lagan ${r.lagan} (${r.relPct}%)` });
    wallets.push({ wallet, trades: trades.length, trades2026: year.length, disposals2026: disposals.length, anomalous2026: an.length, cgCalls: counter.calls - callsBefore, pnlTokensCompared: rows3.length });
    console.log(`ok ${wallet.slice(0, 6)} trades ${trades.length} disp ${disposals.length} calls ${counter.calls - callsBefore}`);
  } catch (e) { console.log("fail", wallet, (e as Error).message.slice(0, 100)); wallets.push({ wallet, error: (e as Error).message.slice(0, 120) }); }
}
const out = {
  generatedAt: new Date().toISOString(), planRegistered: plan.registeredAt, walletSetSha256: set.sha256,
  summary: { ...Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v instanceof Decimal ? v.toFixed(2) : v])), cgCalls: counter.calls, walletsAttempted: Math.min(limit, set.wallets.length) },
  wallets, misses,
};
writeFileSync(`proof/runs/audit-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.summary, null, 1));
