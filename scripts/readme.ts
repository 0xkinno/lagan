// Fills every *.template.md from docs/FACTS.json. A missing fact renders as "not measured yet", never a typed value.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
const facts = JSON.parse(readFileSync("docs/FACTS.json", "utf8"));
const harvestTable = () => {
  const dir = "proof/runs"; const f = readdirSync(dir).filter((x) => x.startsWith("harvests-")).sort().pop();
  if (!f) return "not measured yet";
  const h = (JSON.parse(readFileSync(`${dir}/${f}`, "utf8")).harvests as { status: string; signer?: string; method?: string; sym?: string; signature: string; bytes?: number; instructions?: number; computeUnits?: number }[]).filter((x) => x.status === "confirmed");
  const rows = h.map((x) => `| ${x.signer === "browser" ? "Browser wallet (Phantom), live site" : "Test script key"} | ${x.sym} | ${x.method ?? "FIFO"} | [${x.signature.slice(0, 8)}...${x.signature.slice(-6)}](https://solscan.io/tx/${x.signature}) | ${x.instructions} | ${x.bytes} of 1232 | ${x.computeUnits?.toLocaleString("en-US")} |`);
  return ["| Signed by | Token | Method | Signature | Instructions | Bytes | Compute units |", "|---|---|---|---|---|---|---|", ...rows].join("\n");
};
const get = (k: string) => k === "harvests.table" ? harvestTable() : k.split(".").reduce<unknown>((a, p) => (a && typeof a === "object" ? (a as Record<string, unknown>)[p] : undefined), facts);
const _unused = (k: string) => k.split(".").reduce<unknown>((a, p) => (a && typeof a === "object" ? (a as Record<string, unknown>)[p] : undefined), facts);
const jobs: [string, string][] = [
  ["reference/README.template.md", "README.md"], ["docs/PROOF.template.md", "docs/PROOF.md"], ["docs/EVIDENCE.template.md", "docs/EVIDENCE.md"], ["docs/DISCOVERY.template.md", "docs/DISCOVERY.md"],
  ["docs/THESIS.template.md", "docs/THESIS.md"], ["reference/THREAD.template.md", "THREAD.md"], ["reference/SUBMISSION_SUPERTEAM.template.md", "SUBMISSION_SUPERTEAM.md"],
];
for (const [from, to] of jobs) {
  if (!existsSync(from)) { console.log("skip", from, "(not in this checkout)"); continue; }
  const out = readFileSync(from, "utf8").replace(/\{\{([\w.]+)\}\}/g, (_, k) => { const v = get(k); return v === undefined || v === null ? "not measured yet" : String(v); });
  writeFileSync(to, out); console.log("wrote", to);
}
