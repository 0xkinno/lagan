// Fills every *.template.md from docs/FACTS.json. A missing fact renders as "not measured yet", never a typed value.
import { readFileSync, writeFileSync } from "node:fs";
const facts = JSON.parse(readFileSync("docs/FACTS.json", "utf8"));
const get = (k: string) => k.split(".").reduce<unknown>((a, p) => (a && typeof a === "object" ? (a as Record<string, unknown>)[p] : undefined), facts);
const jobs: [string, string][] = [
  ["README.template.md", "README.md"], ["docs/PROOF.template.md", "docs/PROOF.md"], ["docs/EVIDENCE.template.md", "docs/EVIDENCE.md"], ["docs/DISCOVERY.template.md", "docs/DISCOVERY.md"],
  ["docs/THESIS.template.md", "docs/THESIS.md"], ["THREAD.template.md", "THREAD.md"], ["SUBMISSION_SUPERTEAM.template.md", "SUBMISSION_SUPERTEAM.md"],
];
for (const [from, to] of jobs) {
  const out = readFileSync(from, "utf8").replace(/\{\{([\w.]+)\}\}/g, (_, k) => { const v = get(k); return v === undefined || v === null ? "not measured yet" : String(v); });
  writeFileSync(to, out); console.log("wrote", to);
}
