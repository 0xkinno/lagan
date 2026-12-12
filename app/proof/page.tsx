import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";

export const metadata = { title: "Proof | Lagan" };

type Summary = Record<string, number | string>;
function latest<T>(prefix: string): { name: string; data: T } | null {
  const dir = path.join(process.cwd(), "proof", "runs");
  if (!existsSync(dir)) return null;
  const f = readdirSync(dir).filter((x) => x.startsWith(prefix) && x.endsWith(".json")).sort().pop();
  return f ? { name: f, data: JSON.parse(readFileSync(path.join(dir, f), "utf8")) as T } : null;
}
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "n/a");

export default function Proof() {
  const audit = latest<{ generatedAt: string; planRegistered: string; walletSetSha256: string; summary: Summary; misses: { q: string; wallet: string; id: string; reason: string }[] }>("audit-");
  const harvests = latest<{ harvests: { signature: string; mint: string; method: string; status: string }[] }>("harvests-");
  const s = audit?.data.summary;
  const n = (k: string) => Number(s?.[k] ?? 0);
  const rows: [string, string, string][] = s ? [
    ["Q1", "Token amount matches the wallet's own onchain balance change", `${n("q1Match")} of ${n("q1Checked")} checked (${n("q1Unavailable")} transactions unavailable)`],
    ["Q2", "Trade price sits inside the pool's one-minute candle, widened by 3%", `${n("q2Inside")} of ${n("q2Checked")} (${pct(n("q2Inside"), n("q2Checked"))})`],
    ["Q3", "Our realized PnL per token vs CoinGecko Wallet PnL", `${n("q3Within1")} of ${n("q3Tokens")} within 1%, ${n("q3Within5")} within 5%`],
    ["Q4", "A pricer that knows only listed coins", `leaves $${s.lossUnrecordedUsd} of $${s.lossTotalUsd} in losses unrecorded`],
    ["Q5", "Dropping anomalous trades", `${n("anomalousTrades")} anomalous trades, $${s.realizedDeltaUsd} change in realized PnL`],
    ["Q6", "Error directions", `${n("wronglyPriced")} wrongly priced, ${n("wronglyRefused")} wrongly refused`],
  ] : [];
  return (
    <main className="mx-auto max-w-4xl px-6 pb-12 pt-12">
      <p className="eyebrow">Proof</p>
      <h1 className="display mt-2 text-5xl md:text-6xl">Numbers we committed to <em>before</em> we ran them.</h1>
      <p className="mt-4 max-w-2xl text-muted">The questions, the wallet rule and the thresholds were written to <code>proof/plan.json</code> and committed first. The wallet set was then picked by that rule, not by hand. Every miss is listed by trade id below.</p>
      {audit && s ? (
        <>
          <p className="mono mt-6 text-xs text-muted">Run {audit.name} · {n("wallets")} of {n("walletsAttempted")} wallets · {n("disposals2026")} disposals in 2026 · {n("tradesTotal")} trades · {n("cgCalls")} CoinGecko calls<br />Wallet set sha256 {audit.data.walletSetSha256}</p>
          <table className="mt-6 w-full border-collapse text-left text-sm">
            <caption className="sr-only">Audit results by question</caption>
            <thead><tr className="border-b border-[var(--rule)] text-muted"><th className="py-2 pr-4">Q</th><th className="py-2 pr-4">What we checked</th><th className="py-2">Result</th></tr></thead>
            <tbody>{rows.map(([q, w, r]) => <tr key={q} className="border-b border-[var(--rule)] align-top"><td className="mono py-3 pr-4">{q}</td><td className="py-3 pr-4">{w}</td><td className="py-3">{r}</td></tr>)}</tbody>
          </table>
          <h2 className="display mt-12 text-3xl">Misses ({audit.data.misses.length})</h2>
          {audit.data.misses.length === 0 ? <p className="mt-2 text-muted">None recorded in this run.</p> : (
            <ul className="mono mt-3 space-y-1 text-xs">{audit.data.misses.slice(0, 200).map((m) => <li key={m.q + m.id}>{m.q} · {m.wallet.slice(0, 6)} · {m.id.slice(0, 16)} · {m.reason}</li>)}</ul>
          )}
        </>
      ) : <p className="mt-8 rounded-xl border border-[var(--rule)] bg-sheet p-5">The audit has not been published yet.</p>}
      <h2 className="display mt-12 text-3xl">Mainnet harvests</h2>
      {harvests && harvests.data.harvests.length ? (
        <ul className="mono mt-3 space-y-1 text-xs">{harvests.data.harvests.map((h) => <li key={h.signature}><a className="underline" href={`https://solscan.io/tx/${h.signature}`}>{h.signature.slice(0, 20)}...</a> · {h.method} · {h.status}</li>)}</ul>
      ) : <p className="mt-2 text-muted">None confirmed yet. Live refusals by the simulation guard are on <Link className="underline" href="/break">the break page</Link>.</p>}
    </main>
  );
}
