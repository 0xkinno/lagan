// Builds docs/FACTS.json from committed run files. Every number in the README and UI comes from here.
// Usage: tsx scripts/facts.ts [--check]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const latest = (prefix: string) => {
  if (!existsSync("proof/runs")) return null;
  const f = readdirSync("proof/runs").filter((x) => x.startsWith(prefix) && x.endsWith(".json")).sort().pop();
  return f ? { file: f, data: JSON.parse(readFileSync(`proof/runs/${f}`, "utf8")) } : null;
};
const audit = latest("audit-");
const harv = latest("harvests-");
const facts: Record<string, unknown> = {};
const isHop = (m: { q: string; reason: string }) => m.q === "Q1" && /^onchain delta 0 vs/.test(m.reason);
if (audit) {
  const s = audit.data.summary;
  facts.audit = { run: audit.file, wallets: s.wallets, walletsAttempted: s.walletsAttempted, disposals: s.disposals2026, trades: s.tradesTotal, q2Inside: s.q2Inside, q2Checked: s.q2Checked, q3Tokens: s.q3Tokens, q3Within1: s.q3Within1, q3Within5: s.q3Within5, q1Match: s.q1Match, q1Checked: s.q1Checked, longTailDisposals: s.longTailDisposals, listedDisposals: s.listedDisposals, lossUnrecordedUsd: s.lossUnrecordedUsd, lossTotalUsd: s.lossTotalUsd, anomalousTrades: s.anomalousTrades, wronglyRefused: s.wronglyRefused, misses: audit.data.misses.length, q1Intermediate: audit.data.misses.filter(isHop).length, q1Mismatch: audit.data.misses.filter((m: { q: string; reason: string }) => m.q === "Q1" && !isHop(m)).length, q3Misses: audit.data.misses.filter((m: { q: string }) => m.q === "Q3").length, cgCalls: s.cgCalls };
}
facts.harvests = { confirmed: harv ? harv.data.harvests.filter((h: { status: string }) => h.status === "confirmed").length : 0 };
const next = JSON.stringify(facts, null, 2) + "\n";
if (process.argv.includes("--check")) {
  const cur = existsSync("docs/FACTS.json") ? readFileSync("docs/FACTS.json", "utf8") : "";
  if (cur !== next) { console.error("docs/FACTS.json is out of date. Run npm run facts."); process.exit(1); }
  console.log("facts ok");
} else { writeFileSync("docs/FACTS.json", next); console.log("wrote docs/FACTS.json"); }
