// Fills README.template.md from docs/FACTS.json. A missing fact renders as "not measured yet", never a typed value.
import { readFileSync, writeFileSync } from "node:fs";
const facts = JSON.parse(readFileSync("docs/FACTS.json", "utf8"));
const get = (k: string) => k.split(".").reduce<unknown>((a, p) => (a && typeof a === "object" ? (a as Record<string, unknown>)[p] : undefined), facts);
const out = readFileSync("README.template.md", "utf8").replace(/\{\{([\w.]+)\}\}/g, (_, k) => { const v = get(k); return v === undefined || v === null ? "not measured yet" : String(v); });
writeFileSync("README.md", out);
console.log("wrote README.md");
