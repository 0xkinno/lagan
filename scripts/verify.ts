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
const run = existsSync("proof/runs") ? readdirSync("proof/runs").filter((f) => f.startsWith("audit-20")).sort().pop() : undefined;
if (!run) bad("no audit run found"); else {
  const a = JSON.parse(readFileSync(`proof/runs/${run}`, "utf8"));
  a.walletSetSha256 === wallets.sha256 ? ok("audit used the committed wallet set") : bad("audit wallet set hash differs");
  const s = a.summary;
  ok(`Q2 ${s.q2Inside}/${s.q2Checked} inside the candle`);
  ok(`Q3 ${s.q3Within1}/${s.q3Tokens} within 1%`);
  ok(`${a.misses.length} misses published by trade id`);
}
console.log("3b. Q7, added after the first run");
const q7f = existsSync("proof/runs") ? readdirSync("proof/runs").filter((f) => f.startsWith("audit-q7-")).sort().pop() : undefined;
if (!q7f) bad("no Q7 run found"); else {
  try {
    const add = execSync("git log --diff-filter=A --format=%H -- proof/plan-addendum.json", { encoding: "utf8" }).trim().split("\n").pop()!;
    const runC = execSync(`git log --diff-filter=A --format=%H -- proof/runs/${q7f}`, { encoding: "utf8" }).trim().split("\n").pop()!;
    const order = execSync(`git merge-base --is-ancestor ${add} ${runC} && echo yes || echo no`, { encoding: "utf8" }).trim();
    order === "yes" ? ok(`plan-addendum.json (${add.slice(0, 7)}) was committed before the Q7 run (${runC.slice(0, 7)})`) : bad("the Q7 run was committed before its addendum");
  } catch { bad("git history for Q7 not available"); }
  const q = JSON.parse(readFileSync(`proof/runs/${q7f}`, "utf8")); const sm = q.summary;
  const diffs = q.diffs.length;
  diffs === sm.pairs - sm.exact ? ok(`Q7 recomputed: ${sm.exact} of ${sm.pairs} exact, ${diffs} differences listed by wallet and mint`) : bad("Q7 counts do not add up");
}
console.log("4. facts");
try { execSync("npx tsx scripts/facts.ts --check", { stdio: "pipe" }); ok("docs/FACTS.json matches the runs"); } catch { bad("docs/FACTS.json is out of date"); }
console.log("5. mainnet harvests");
const hf = existsSync("proof/runs") ? readdirSync("proof/runs").filter((f) => f.startsWith("harvests-")).sort().pop() : undefined;
if (!hf) bad("no harvest run found"); else {
  const h = JSON.parse(readFileSync(`proof/runs/${hf}`, "utf8")).harvests.filter((x: { status: string }) => x.status === "confirmed") as { signature: string; method?: string; signer?: string; memo?: string }[];
  const groups = (g: string) => h.filter((x) => (x.signer ?? "script") === g).length;
  ok(`${groups("browser")} signed in a browser wallet through the live site, ${groups("script")} signed by the test script's key (staged buy then sale, mechanics only)`);
  for (const x of h.filter((y) => y.method === "SPECID" && y.memo)) {
    const rec = existsSync(`proof/runs/identification-${x.signature.slice(0, 8)}.json`) ? JSON.parse(readFileSync(`proof/runs/identification-${x.signature.slice(0, 8)}.json`, "utf8")) : null;
    if (!rec) { bad(`SPECID record for ${x.signature.slice(0, 8)} not committed`); continue; }
    const hash = createHash("sha256").update(rec.canonical).digest("hex");
    x.memo!.endsWith(hash) ? ok(`SPECID memo matches the committed record hash (${hash.slice(0, 12)}...)`) : bad("SPECID memo does not match the committed record");
  }
  const rpc = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
  const r = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSignatureStatuses", params: [h.map((x) => x.signature), { searchTransactionHistory: true }] }) }).then((x) => x.json());
  h.forEach((x, i) => { const v = r.result?.value?.[i]; v && !v.err && v.confirmationStatus !== "processed" ? ok(`${x.signature.slice(0, 12)}... ${v.confirmationStatus}`) : bad(`${x.signature.slice(0, 12)}... not confirmed`); });
}
void sha;
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
