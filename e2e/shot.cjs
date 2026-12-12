// Usage: node e2e/shot.cjs <url> <out.png> [waitMs] [width] [height]
const { chromium } = require("playwright");
(async () => {
  const [url, out, wait = "3000", w = "1440", h = "900"] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const errs = []; p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); }); p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 200)));
  await p.goto(url, { waitUntil: "load", timeout: 60000 }); await p.waitForTimeout(+wait);
  await p.screenshot({ path: out, fullPage: true });
  console.log("title:", await p.title(), "| hscroll:", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), "| errors:", JSON.stringify(errs));
  console.log((await p.locator("main").innerText()).slice(0, +(process.env.TEXT ?? 600)).replace(/\n+/g, " | "));
  await b.close();
})();
