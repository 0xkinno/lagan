// Curls every public route of the deployed app. Usage: APP_URL=https://... npm run deploy:check
const APP = (process.env.APP_URL ?? "https://lagan-ten.vercel.app").replace(/\/$/, "");
const paths = (process.env.ROUTES ?? "/").split(",");
let bad = 0;
for (const p of paths) {
  const t = Date.now();
  try {
    const r = await fetch(APP + p, { redirect: "follow" });
    console.log(`${r.ok ? "PASS" : "FAIL"} ${r.status} ${p} ${Date.now() - t}ms`);
    if (!r.ok) bad++;
  } catch (e) {
    console.log(`FAIL ${p} ${(e as Error).message}`);
    bad++;
  }
}
console.log(`${paths.length - bad} of ${paths.length} reachable at ${APP}`);
process.exit(bad ? 1 : 0);
export {};
