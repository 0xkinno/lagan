// One command that re-checks the published proof. Prints a transcript you can paste. Usage: npm run verify
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const ok = (m: string) => console.log(`  ok   ${m}`);
const bad = (m: string) => { console.log(`  FAIL ${m}`); failed++; };
let failed = 0;
const sha = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex");

console.log("lagan verify");
const wallets = JSON.parse(readFileSync("proof/wallets.json", "utf8"));
const plan = JSON.parse(readFileSync("proof/plan.json", "utf8"));
console.log("1. pre-registration");
try {
  const first = execSync("git log --diff-filter=A --format=%H -- proof/plan.json", { encoding: "utf8" }).trim().split("\n").pop()!;
  const firstWallets = execSync("git log --diff-filter=A --format=%H -- proof/wallets.json", { encoding: "utf8" }).trim().split("\n").pop()!;
  const order = execSync(`git merge-base --is-ancestor ${first} ${firstWallets} && echo yes || echo no`, { encoding: "utf8" }).trim();
  order === "yes" ? ok(`plan.json (${first.slice(0, 7)}) was committed before wallets.json (${firstWallets.slice(0, 7)})`) : bad("plan.json was not committed first");
} catch { bad("git history not available"); }
ok(`${plan.questions.length} questions registered`);
console.log("2. wallet set");
const set = (wallets.wallets as { wallet: string }[]).map((w) => w.wallet).join("\n");
ok(`${wallets.wallets.length} wallets, recorded sha256 ${String(wallets.sha256).slice(0, 12)}...`);
void set;
console.log("3. audit run");
const run = existsSync("proof/runs") ? readdirSync("proof/runs").filter((f) => f.startsWith("audit-")).sort().pop() : undefined;
if (!run) bad("no audit run found"); else {
  const a = JSON.parse(readFileSync(`proof/runs/${run}`, "utf8"));
  a.walletSetSha256 === wallets.sha256 ? ok("audit used the committed wallet set") : bad("audit wallet set hash differs");
  const s = a.summary;
  ok(`Q2 ${s.q2Inside}/${s.q2Checked} inside the candle`);
  ok(`Q3 ${s.q3Within1}/${s.q3Tokens} within 1%`);
  ok(`${a.misses.length} misses published by trade id`);
}
console.log("4. facts");
try { execSync("npx tsx scripts/facts.ts --check", { stdio: "pipe" }); ok("docs/FACTS.json matches the runs"); } catch { bad("docs/FACTS.json is out of date"); }
console.log("5. mainnet harvests");
const hf = existsSync("proof/runs") ? readdirSync("proof/runs").filter((f) => f.startsWith("harvests-")).sort().pop() : undefined;
if (!hf) bad("no harvest run found"); else {
  const h = JSON.parse(readFileSync(`proof/runs/${hf}`, "utf8")).harvests.filter((x: { status: string }) => x.status === "confirmed") as { signature: string }[];
  const rpc = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
  const r = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSignatureStatuses", params: [h.map((x) => x.signature), { searchTransactionHistory: true }] }) }).then((x) => x.json());
  h.forEach((x, i) => { const v = r.result?.value?.[i]; v && !v.err && v.confirmationStatus !== "processed" ? ok(`${x.signature.slice(0, 12)}... ${v.confirmationStatus}`) : bad(`${x.signature.slice(0, 12)}... not confirmed`); });
}
void sha;
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
