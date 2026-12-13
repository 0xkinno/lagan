// Layout suite: 7 devices x every route. No horizontal scroll, no overlaps, 44 px targets, axe clean, zero console errors.
// Usage: BASE=http://localhost:3112 node e2e/layout.cjs
const { chromium, devices } = require("playwright");
const fs = require("fs");
const BASE = process.env.BASE || "http://localhost:3112";
const W = "27Uxj4LHnB8j5rBkXqbFG1FCnqeZj367MZUzMta8G299";
const MINT = process.env.MINT || Object.keys(JSON.parse(fs.readFileSync("public/recorded/judge.json", "utf8")).quotes)[0];
const ROUTES = ["/", "/app", "/demo", "/how", "/judges", "/proof", "/judge", "/break", `/w/${W}/review?judge=1`, `/w/${W}/token/${MINT}?judge=1`, `/w/${W}/harvest?judge=1`];
const DEVICES = [
  ["iphone", devices["iPhone 15"]], ["pixel", devices["Pixel 7"]], ["ipad-mini", devices["iPad Mini"]], ["ipad-pro", devices["iPad Pro 11"]],
  ["laptop", { viewport: { width: 1280, height: 800 } }], ["desktop", { viewport: { width: 1440, height: 900 } }], ["wide", { viewport: { width: 1920, height: 1080 } }],
];
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
(async () => {
  const browser = await chromium.launch(); const rows = []; let bad = 0;
  for (const [name, d] of DEVICES) {
    const ctx = await browser.newContext({ ...d }); const page = await ctx.newPage();
    for (const route of ROUTES) {
      const errs = []; page.removeAllListeners("console"); page.removeAllListeners("pageerror");
      page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 140)); }); page.on("pageerror", (e) => errs.push(String(e).slice(0, 140)));
      await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 90000 }); await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const out = { hscroll: document.documentElement.scrollWidth - window.innerWidth, small: [], overlaps: [] };
        const vis = (e) => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return s.visibility !== "hidden" && s.display !== "none" && b.width > 0 && b.height > 0; };
        document.querySelectorAll("button, a.btn, nav a, [role=tab], input, select").forEach((e) => { if (!vis(e)) return; const b = e.getBoundingClientRect(); if (b.height < 43.5) out.small.push((e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30) + ` ${Math.round(b.height)}px`); });
        const els = [...document.querySelectorAll("main h1, main h2, main h3, main .btn, main .tag")].filter(vis);
        const boxes = els.map((e) => ({ e, b: e.getBoundingClientRect() }));
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], c = boxes[j]; if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
          const w = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), h = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top);
          if (w > 3 && h > 3) out.overlaps.push(`${(a.e.textContent || "").trim().slice(0, 18)} x ${(c.e.textContent || "").trim().slice(0, 18)}`);
        }
        return out;
      });
      await page.evaluate(axeSrc);
      const ax = await page.evaluate(async () => (await axe.run(document, { resultTypes: ["violations"] })).violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}(${v.nodes.length})`));
      const issues = [];
      if (r.hscroll > 1) issues.push(`hscroll +${r.hscroll}px`);
      if (r.small.length) issues.push(`targets<44: ${[...new Set(r.small)].slice(0, 4).join("; ")}`);
      if (r.overlaps.length) issues.push(`overlap: ${[...new Set(r.overlaps)].slice(0, 3).join("; ")}`);
      if (ax.length) issues.push(`axe: ${ax.join(",")}`);
      if (errs.length) issues.push(`console: ${errs[0]}`);
      if (issues.length) bad++;
      rows.push({ device: name, route: route.replace(W, "W").replace(MINT, "M"), ok: !issues.length, issues });
      if (issues.length) console.log(name.padEnd(10), route.slice(0, 40).padEnd(42), issues.join(" | "));
    }
    await ctx.close();
  }
  fs.writeFileSync("proof/runs/layout-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify({ generatedAt: new Date().toISOString(), devices: DEVICES.map((x) => x[0]), routes: ROUTES.length, checks: rows.length, failing: bad, rows }, null, 1));
  console.log(`checked ${rows.length} route-device pairs, ${bad} with issues`);
  await browser.close(); process.exit(bad ? 1 : 0);
})();
