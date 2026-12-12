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
  const harvests = latest<{ harvests: { signature?: string; sym?: string; mint: string; method?: string; status: string; bytes?: number; computeUnits?: number; instructions?: number; code?: string }[]; refusals?: { sym: string; code: string; reason: string }[] }>("harvests-");
  const s = audit?.data.summary;
  const n = (k: string) => Number(s?.[k] ?? 0);
  const q1Hop = (audit?.data.misses ?? []).filter((m) => m.q === "Q1" && /^onchain delta 0 vs/.test(m.reason)).length;
  const rows: [string, string, string][] = s ? [
    ["Q1", "Token amount matches the wallet's own onchain balance change", `${n("q1Match")} of ${n("q1Checked")} exact. ${q1Hop} legs are route intermediates the wallet never held (net change 0). ${n("q1Checked") - n("q1Match") - q1Hop} real amount differences.`],
    ["Q2", "Trade price sits inside the pool's one-minute candle, widened by 3%", `${n("q2Inside")} of ${n("q2Checked")} (${pct(n("q2Inside"), n("q2Checked"))})`],
    ["Q3", "Our realized PnL per token vs CoinGecko Wallet PnL", `${n("q3Within1")} of ${n("q3Tokens")} within 1%, ${n("q3Within5")} within 5%`],
    ["Q4", "A pricer that knows only listed coins", `leaves $${s.lossUnrecordedUsd} of $${s.lossTotalUsd} in losses unrecorded`],
    ["Q5", "Dropping anomalous trades", `${n("anomalousTrades")} anomalous trades, $${s.realizedDeltaUsd} change in realized PnL`],
    ["Q6", "Error directions", `${n("q1Checked") - n("q1Match") - q1Hop + (n("q2Checked") - n("q2Inside"))} wrongly priced (Q1 differences plus Q2 outside the candle), ${n("wronglyRefused")} wrongly refused`],
  ] : [];
  return (
    <main className="mx-auto max-w-4xl px-6 pb-12 pt-12">
      <p className="eyebrow">Proof</p>
      <h1 className="h1 mt-2">Numbers we committed to <em>before</em> we ran them.</h1>
      <p className="mt-4 max-w-2xl text-muted">The questions, the wallet rule and the thresholds were written to <code>proof/plan.json</code> and committed first. The wallet set was then picked by that rule, not by hand. Every miss is listed by trade id below.</p>
      {audit && s ? (
        <>
          <p className="mono mt-6 break-all text-xs text-muted">Run {audit.name} · {n("wallets")} of {n("walletsAttempted")} wallets · {n("disposals2026")} disposals in 2026 · {n("tradesTotal")} trades · {n("cgCalls")} CoinGecko calls<br />Wallet set sha256 {audit.data.walletSetSha256}</p>
          <div className="tbl-wrap mt-6"><table className="tbl">
            <caption className="sr-only">Audit results by question</caption>
            <thead><tr><th>Q</th><th>What we checked</th><th>Result</th></tr></thead>
            <tbody>{rows.map(([q, w, r]) => <tr key={q}><td className="mono">{q}</td><td>{w}</td><td>{r}</td></tr>)}</tbody>
          </table></div>
          <h2 className="h3 mt-12">Misses ({audit.data.misses.length})</h2>
          {audit.data.misses.length === 0 ? <p className="mt-2 text-muted">None recorded in this run.</p> : (
            <ul className="mono mt-3 space-y-1 text-xs">{audit.data.misses.slice(0, 200).map((m) => <li key={m.q + m.id}>{m.q} · {m.wallet.slice(0, 6)} · {m.id.slice(0, 16)} · {m.reason}</li>)}</ul>
          )}
        </>
      ) : <p className="mt-8 rounded-xl border border-[var(--rule)] bg-sheet p-5">The audit has not been published yet.</p>}
      <h2 className="h3 mt-12">Mainnet harvests</h2>
      {harvests && harvests.data.harvests.some((h) => h.status === "confirmed") ? (
        <div className="tbl-wrap mt-4"><table className="tbl">
          <caption className="sr-only">Confirmed mainnet harvests</caption>
          <thead><tr><th>Token</th><th>Signature</th><th className="num" style={{ textAlign: "right" }}>Bytes of 1232</th><th className="num" style={{ textAlign: "right" }}>Instructions</th><th className="num" style={{ textAlign: "right" }}>Compute units</th></tr></thead>
          <tbody>{harvests.data.harvests.filter((h) => h.status === "confirmed").map((h) => <tr key={h.signature}><td>{h.sym}</td><td className="mono"><a className="underline" href={`https://solscan.io/tx/${h.signature}`} target="_blank" rel="noreferrer">{h.signature?.slice(0, 16)}...</a></td><td className="num">{h.bytes}</td><td className="num">{h.instructions}</td><td className="num">{h.computeUnits}</td></tr>)}</tbody>
        </table></div>
      ) : <p className="mt-2 text-muted">None confirmed yet. Live refusals by the simulation guard are on <Link className="underline" href="/break">the break page</Link>.</p>}
      {harvests?.data.refusals?.length ? (
        <>
          <h2 className="h3 mt-12">A deliberate refusal</h2>
          <ul className="mt-3 space-y-2 text-sm">{harvests.data.refusals.map((r) => <li key={r.code}><span className="tag tag-review">{r.code}</span> <span className="text-muted">{r.sym}: {r.reason}</span></li>)}</ul>
        </>
      ) : null}
      {harvests && harvests.data.harvests.some((h) => h.status === "refused") ? <p className="mt-6 max-w-2xl text-xs text-muted">Earlier attempts in the same run file marked refused were stopped by the guard before signing. Two defects were found that way and fixed: a wrong Token-2022 program id and a closed account read as still open. Nothing was sent for those.</p> : null}
    </main>
  );
}
