// Builds docs/FACTS.json from committed run files. Every number in the README and UI comes from here.
// Usage: tsx scripts/facts.ts [--check]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const latest = (prefix: string) => {
  if (!existsSync("proof/runs")) return null;
  const f = readdirSync("proof/runs").filter((x) => x.startsWith(prefix) && x.endsWith(".json")).sort().pop();
  return f ? { file: f, data: JSON.parse(readFileSync(`proof/runs/${f}`, "utf8")) } : null;
};
const audit = latest("audit-20");
const harv = latest("harvests-");
const facts: Record<string, unknown> = {};
const isHop = (m: { q: string; reason: string }) => m.q === "Q1" && /^onchain delta 0 vs/.test(m.reason);
if (audit) {
  const s = audit.data.summary;
  facts.audit = { run: audit.file, wallets: s.wallets, walletsAttempted: s.walletsAttempted, disposals: s.disposals2026, trades: s.tradesTotal, q2Inside: s.q2Inside, q2Checked: s.q2Checked, q3Tokens: s.q3Tokens, q3Within1: s.q3Within1, q3Within5: s.q3Within5, q1Match: s.q1Match, q1Checked: s.q1Checked, longTailDisposals: s.longTailDisposals, listedDisposals: s.listedDisposals, lossUnrecordedUsd: s.lossUnrecordedUsd, lossTotalUsd: s.lossTotalUsd, anomalousTrades: s.anomalousTrades, wronglyRefused: s.wronglyRefused, misses: audit.data.misses.length, q1Intermediate: audit.data.misses.filter(isHop).length, q1Mismatch: audit.data.misses.filter((m: { q: string; reason: string }) => m.q === "Q1" && !isHop(m)).length, q3Misses: audit.data.misses.filter((m: { q: string }) => m.q === "Q3").length, cgCalls: s.cgCalls };
}
const conf = harv ? harv.data.harvests.filter((h: { status: string }) => h.status === "confirmed") : [];
facts.harvests = { confirmed: conf.length, script: conf.filter((h: { signer?: string }) => (h.signer ?? "script") === "script").length, browser: conf.filter((h: { signer?: string }) => h.signer === "browser").length, specid: conf.filter((h: { method?: string }) => h.method === "SPECID").length };
const lh = latest("lighthouse-");
if (lh) {
  const pg = lh.data.pages as Record<string, Record<string, number | string>>;
  const one = (k: string) => ({ performance: pg[k].performance, accessibility: pg[k].accessibility, bestPractices: pg[k]["best-practices"], seo: pg[k].seo, lcp: pg[k].lcp, tbt: pg[k].tbt });
  facts.lighthouse = { run: lh.file, at: lh.data.at, device: lh.data.device, home: one("/"), judge: one("/judge"), proof: one("/proof") };
}
const q7 = latest("audit-q7-");
if (q7) {
  const q = q7.data.summary;
  facts.q7 = { run: q7.file, wallets: q.wallets, pairs: q.pairs, exact: q.exact, within1: q.within1, transfers: q.transfers, differing: q.pairs - q.exact, exactPct: ((q.exact / q.pairs) * 100).toFixed(1), registered: "proof/plan-addendum.json" };
}
if (existsSync("public/recorded/judge.json")) {
  const r = JSON.parse(readFileSync("public/recorded/judge.json", "utf8"));
  const f = Object.values(r.fees ?? {}) as { ok: boolean; payerIsWallet?: boolean; feeLamports?: string; tipLamports?: string }[];
  let lam = 0n; for (const x of f) if (x.ok) lam += BigInt(x.feeLamports ?? "0") + BigInt(x.tipLamports ?? "0");
  facts.sample = { wallet: r.wallet, recordedAt: r.recordedAt, trades: r.trades.length, transfers: (r.transfers ?? []).length, feesRead: f.filter((x) => x.ok).length, feesPaidByWallet: f.filter((x) => x.ok && x.payerIsWallet).length, feeLamports: lam.toString(), feeSol: (Number(lam) / 1e9).toFixed(6) };
}
const next = JSON.stringify(facts, null, 2) + "\n";
if (process.argv.includes("--check")) {
  const cur = existsSync("docs/FACTS.json") ? readFileSync("docs/FACTS.json", "utf8") : "";
  if (cur !== next) { console.error("docs/FACTS.json is out of date. Run npm run facts."); process.exit(1); }
  console.log("facts ok");
} else { writeFileSync("docs/FACTS.json", next); console.log("wrote docs/FACTS.json"); }
