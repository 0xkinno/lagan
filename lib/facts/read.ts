import fs from "node:fs";
import path from "node:path";

export type Facts = Record<string, unknown> & { generatedAt?: string };

/** The only source of numbers shown in the UI and README. Missing keys render as "not measured yet", never a typed value. */
export function readFacts(): Facts {
  try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/FACTS.json"), "utf8")); } catch { return {}; }
}
export const fact = (f: Facts, key: string): string => {
  const v = key.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Record<string, unknown>)[k] : undefined), f);
  return v === undefined || v === null ? "not measured yet" : String(v);
};
