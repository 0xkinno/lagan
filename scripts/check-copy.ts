// House copy rules, enforced in CI: no emoji, no em or en dashes, no hype words, never "fictional".
// Scope: README, docs, root markdown, app and component strings, scripts, tests, workflows.
import { execSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const BANNED_WORDS = [
  "revolutionary", "revolutionize", "seamless", "seamlessly", "cutting-edge", "world-class",
  "game-changing", "game-changer", "effortless", "effortlessly", "military-grade", "proven compliant",
  "fictional", "fiction", "delve", "synergy", "supercharge", "unleash", "blazing", "groundbreaking",
];
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}\u{FE0F}]/u;
const DASHES = /[–—]/;

const SELF = "scripts/check-copy.ts";
const EXEMPT = new Set(["TASK.md"]); // quotes the banned words as rules
const files = execSync("git ls-files -z", { encoding: "utf8" })
  .split("\0")
  .filter(Boolean)
  .filter((f) => /\.(md|ts|tsx|js|mjs|css|json|yml|yaml|txt|html|csv|svg)$/i.test(f))
  .filter((f) => !/(lock\.json|lock\.yaml)$/.test(f))
  .filter((f) => !f.startsWith("tests/fixtures/") && !f.startsWith("proof/runs/") && !f.startsWith("reference/"))
  .filter((f) => f !== SELF && !EXEMPT.has(f));

const problems: string[] = [];
for (const f of files) {
  if (!existsSync(f)) continue;
  readFileSync(f, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (DASHES.test(line)) problems.push(`${f}:${i + 1} em or en dash`);
      if (EMOJI.test(line)) problems.push(`${f}:${i + 1} emoji`);
      const lower = line.toLowerCase();
      for (const w of BANNED_WORDS) {
        if (new RegExp(`(^|[^a-z-])${w}([^a-z-]|$)`).test(lower)) problems.push(`${f}:${i + 1} banned word "${w}"`);
      }
    });
}
if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`FAIL check-copy: ${problems.length} problems`);
  process.exit(1);
}
console.log(`PASS check-copy: ${files.length} files clean`);
