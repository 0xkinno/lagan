// End to end: answer questions on the sample wallet and watch the Form 8949 figure change. Usage: BASE=http://localhost:3112 node e2e/human-loop.cjs
const { chromium } = require("playwright"); const assert = require("assert");
const BASE = process.env.BASE || "http://localhost:3112"; const W = "27Uxj4LHnB8j5rBkXqbFG1FCnqeZj367MZUzMta8G299";
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(`${BASE}/judge`, { waitUntil: "networkidle" }); await p.waitForSelector("text=/questions? left/");
  const left0 = Number((await p.locator("text=/\\d+ questions? left/").first().innerText()).match(/\d+/)[0]);
  assert(left0 > 0, "the sample ships with open questions");
  await p.click("text=Answer them"); await p.waitForURL(/review\?judge=1/); await p.waitForSelector("[role=group]");
  const f = async () => (await p.locator("text=/Form 8949 now/").first().innerText());
  const before = await f();
  for (let i = 0; i < 12; i++) { await p.locator("[role=group]").first().locator("button", { hasText: /An airdrop|A gift I gave/ }).first().click(); await p.waitForTimeout(350); }
  await p.waitForTimeout(1500); const after = await f();
  console.log("before:", before, "| after:", after);
  assert.notStrictEqual(before, after, "answering changes the Form 8949 figure");
  const left1 = Number((await p.locator("text=/\\d+ questions? left/").first().innerText()).match(/\d+/)[0]);
  assert(left1 < left0, "questions left goes down");
  await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(1500);
  assert.strictEqual(after.replace(/[-$\d.,]+/g, "#"), (await f()).replace(/[-$\d.,]+/g, "#"), "answers survive a reload");
  assert.deepStrictEqual(errs.filter((e) => !/Failed to load resource/.test(e)), [], "no console errors");
  console.log(`ok: ${left0} -> ${left1} questions left`); await b.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
