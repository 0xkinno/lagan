// Q7 (plan-addendum.json): ledger held units against CoinGecko Wallet Balances on the 40-wallet set.
// Usage: npx tsx --env-file=.env.local scripts/audit-q7.ts [limit]
import { readFileSync, writeFileSync } from "node:fs";
import { cgGet, counter, pool, walletTrades, iso, MAJORS } from "./lib/cg";
import { buildLedger, type TokenMeta } from "../lib/ledger/build";
import { reconcile } from "../lib/ledger/reconcile";
import type { Transfer } from "../lib/ledger/transfers";
import type { WalletTrade } from "../lib/ledger/trades";

const set = JSON.parse(readFileSync("proof/wallets.json", "utf8"));
const wallets: string[] = set.wallets.map((w: any) => (typeof w === "string" ? w : w.wallet ?? w.address)).slice(0, Number(process.argv[2] ?? 999));
const START = new Date("2024-01-01T00:00:00Z"); const END = new Date();
const tokenCache: Record<string, TokenMeta> = {};
async function tokensFor(mints: string[]) {
  const need = mints.filter((m) => !tokenCache[m]);
  for (let i = 0; i < need.length; i += 30) {
    const j = await cgGet(`/onchain/networks/solana/tokens/multi/${need.slice(i, i + 30).join(",")}`, { include: "top_pools" }).catch(() => ({ data: [] }));
    for (const t of j.data) { const a = t.attributes; tokenCache[a.address] = { mint: a.address, symbol: a.symbol, name: a.name, decimals: a.decimals, priceUsd: a.price_usd, listed: !!a.coingecko_coin_id, coingeckoCoinId: a.coingecko_coin_id ?? null, reserveUsd: a.total_reserve_in_usd ?? null, topPool: t.relationships?.top_pools?.data?.[0]?.id?.replace(/^solana_/, "") ?? null }; }
  }
}
async function transfers(wallet: string): Promise<Transfer[]> {
  const out: Transfer[] = [];
  for (let k = 0; k < 2; k++) {
    const to = new Date(END.getTime() - k * 30 * 86400_000), from = new Date(to.getTime() - 30 * 86400_000);
    let cursor: string | undefined;
    for (let g = 0; g < 30; g++) { const j = await cgGet(`/onchain/networks/solana/wallets/${wallet}/transfers`, { from: iso(from), to: iso(to), per_page: 300, cursor }).catch(() => null); if (!j) break; out.push(...j.data); cursor = j.meta?.next_cursor ?? undefined; if (!cursor) break; }
  }
  return out;
}

type Diff = { wallet: string; mint: string; symbol: string | null; ledger: string; chain: string };
const diffs: Diff[] = []; const perWallet: any[] = [];
let pairs = 0, exact = 0, within1 = 0, transferCount = 0;
await pool(wallets, 3, async (wallet) => {
  try {
    const before = counter.calls;
    const trades = (await walletTrades(wallet, START, END, true)) as WalletTrade[];
    const xf = await transfers(wallet); transferCount += xf.length;
    await tokensFor([...new Set([...trades.flatMap((t) => [t.attributes.from_token_address, t.attributes.to_token_address]), ...xf.map((t) => t.attributes.token_address)])]);
    const bal = await cgGet(`/onchain/wallets/${wallet}/balances`, { networks: "solana" });
    const chain: Record<string, string> = {};
    for (const b of bal.data.attributes.balances) if (b.token_type === "spl" && !MAJORS.has(b.address)) chain[b.address] = b.balance_raw;
    const L = buildLedger(wallet, trades, tokenCache, { includeAnomalous: true, transfers: xf });
    const open = L.result.open.filter((l) => !MAJORS.has(l.mint));
    const rc = reconcile(open, chain, [wallet]);
    let p = 0, e = 0;
    for (const r of Object.values(rc)) {
      if (r.ledger === 0n && r.chain === 0n) continue;
      p++; pairs++;
      if (r.match) { e++; exact++; within1++; continue; }
      const big = r.ledger > r.chain ? r.ledger : r.chain; const d = r.diff < 0n ? -r.diff : r.diff;
      if (big > 0n && d * 100n <= big) within1++;
      diffs.push({ wallet, mint: r.mint, symbol: tokenCache[r.mint]?.symbol ?? null, ledger: r.ledger.toString(), chain: r.chain.toString() });
    }
    perWallet.push({ wallet, trades: trades.length, transfers: xf.length, pairs: p, exact: e, cgCalls: counter.calls - before });
    console.log(wallet.slice(0, 6), p, e);
  } catch (e) { console.log("fail", wallet.slice(0, 6), (e as Error).message.slice(0, 100)); perWallet.push({ wallet, error: (e as Error).message.slice(0, 120) }); }
});
const out = { question: "Q7", plan: "proof/plan-addendum.json", generatedAt: new Date().toISOString(), summary: { wallets: perWallet.filter((w) => !w.error).length, walletsAttempted: wallets.length, pairs, exact, within1, transfers: transferCount, cgCalls: counter.calls }, perWallet, diffs };
writeFileSync(`proof/runs/audit-q7-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.summary));
