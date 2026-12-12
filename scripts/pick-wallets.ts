// Applies the committed wallet rule in proof/plan.json. Output: proof/wallets.json (list and sha256 of the list).
// Usage: npx tsx --env-file=.env.local scripts/pick-wallets.ts
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { cgGet, counter, MAJORS, pool, rpc, walletTrades } from "./lib/cg";

const START = new Date("2026-01-01T00:00:00Z");
const END = new Date();
const plan = JSON.parse((await import("node:fs")).readFileSync("proof/plan.json", "utf8"));

const pools: any[] = [];
for (const page of [1, 2, 3]) {
  const j = await cgGet("/onchain/networks/solana/pools", { page, sort: "h24_volume_usd_desc" }).catch(() => null);
  if (j) pools.push(...j.data);
}
const eligible = pools.filter((p) => {
  const id = p.relationships.base_token.data.id.replace("solana_", ""); const q = p.relationships.quote_token.data.id.replace("solana_", "");
  return !(MAJORS.has(id) && MAJORS.has(q));
}).slice(0, 20);
console.log("pools", eligible.length, eligible.map((p: any) => p.attributes.name).join(", "));

const cands = new Set<string>();
await pool(eligible, 4, async (p) => {
  const j = await cgGet(`/onchain/networks/solana/pools/${p.attributes.address}/trades`, { per_page: 100 }).catch(() => ({ data: [] }));
  for (const t of j.data) if (t.attributes.tx_from_address) cands.add(t.attributes.tx_from_address);
});
console.log("candidates", cands.size);

const list = [...cands].sort();
const kept: { wallet: string; trades2026: number }[] = [];
// Account owner check in batches of 100.
const owners = new Map<string, string | null>();
for (let i = 0; i < list.length; i += 100) {
  const r = await rpc("getMultipleAccounts", [list.slice(i, i + 100), { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]);
  r.value.forEach((v: any, k: number) => owners.set(list[i + k], v ? v.owner : null));
}
const sysOwned = list.filter((w) => owners.get(w) === "11111111111111111111111111111111");
console.log("system-owned candidates", sysOwned.length);

await pool(sysOwned, 3, async (w) => {
  try {
    // Cheap pre-filter: count most recent 7 days first; skip clear bots (more than 300 in a week) and empties.
    const trades = await walletTrades(w, START, END, true, 600);
    if (trades.length >= 20 && trades.length <= 600) kept.push({ wallet: w, trades2026: trades.length });
  } catch (e) { console.log("skip", w, (e as Error).message.slice(0, 80)); }
});
kept.sort((a, b) => a.wallet.localeCompare(b.wallet));
const chosen = kept.slice(0, plan.walletRule.target);
const sha = createHash("sha256").update(chosen.map((c) => c.wallet).join("\n")).digest("hex");
writeFileSync("proof/wallets.json", JSON.stringify({ planRegistered: plan.registeredAt, generatedAt: new Date().toISOString(), poolsUsed: eligible.map((p: any) => p.attributes.address), candidates: list.length, systemOwned: sysOwned.length, keptBeforeCap: kept.length, wallets: chosen, sha256: sha, cgCalls: counter.calls }, null, 1));
console.log(`chosen ${chosen.length} of ${kept.length} kept; sha256 ${sha}; calls ${counter.calls}`);
