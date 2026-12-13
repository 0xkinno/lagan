"use client";
import Link from "next/link";
import { useState } from "react";
import { Plate } from "./Plate";
import { useRecorded } from "@/lib/client/useRecorded";
import { buildLedger } from "@/lib/ledger/build";
import { feeMap } from "@/lib/ledger/fees";
import { toCsv } from "@/lib/tax/us/form8949";
import { download, short, usd } from "@/lib/client/format";

const STEPS = ["Scan", "Realisable", "Guard", "Export"] as const;

export function DemoClient() {
  const { recorded: r, error } = useRecorded();
  const [step, setStep] = useState(0);
  const [guard, setGuard] = useState<{ code: string; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!r) return <main className="mx-auto max-w-4xl px-6 py-24 text-muted">{error || "Loading the recorded run..."}</main>;
  const L = buildLedger(r.wallet, r.trades, r.tokens, { includeAnomalous: true, transfers: r.transfers, fees: feeMap(r.trades, r.fees) });
  const mint = Object.keys(r.quotes)[0] ?? Object.keys(r.tokens)[0];
  const quoted = Object.values(r.quotes).filter((q) => q.routable && q.outUsdc).length;
  async function tamper() {
    setBusy(true);
    const x = await fetch("/api/harvest/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner: r!.wallet, mint, method: "FIFO", idHash: "ab".repeat(32), tamper: "min_out" }) });
    const j = await x.json(); setGuard({ code: j.code ?? "error", reason: j.reason ?? j.error ?? "Refused." }); setBusy(false);
  }
  return (
    <main className="mx-auto max-w-5xl px-6 pb-16 pt-14">
      <p className="eyebrow">Demo · recorded run of a real public wallet</p>
      <h1 className="h1 mt-3">Four steps. <em>No wallet needed.</em></h1>
      <ol className="mt-8 flex flex-wrap gap-2" aria-label="Steps">
        {STEPS.map((s, i) => <li key={s}><button onClick={() => setStep(i)} aria-current={step === i} className={`btn !min-h-11 ${step === i ? "btn-buoy" : "btn-ghost"}`}><span className="mono text-xs">{i + 1}</span>{s}</button></li>)}
      </ol>
      <Plate className="mt-6 p-8" as="section">
        {step === 0 && <>
          <h2 className="h2">Every swap, priced at its block.</h2>
          <p className="lede mt-3">The wallet <span className="mono text-sm">{short(r.wallet)}</span> was read in {r.windows} windows of 30 days, anomalous fills included.</p>
          <dl className="mt-6 grid gap-6 sm:grid-cols-3">
            {[["Trades read", String(r.trades.length)], ["Disposals in 2026", String(L.totals.disposalsYear)], ["Realized in 2026", usd(L.totals.realizedYear, true)]].map(([k, v]) => <div key={k}><dt className="eyebrow">{k}</dt><dd className="mono mt-1 text-3xl">{v}</dd></div>)}
          </dl></>}
        {step === 1 && <>
          <h2 className="h2">Marked is not the same as realisable.</h2>
          <p className="lede mt-3">Your portfolio app shows the marked loss. A live exit quote shows what a sale can actually book after price impact.</p>
          <dl className="mt-6 grid gap-6 sm:grid-cols-3">
            {[["Marked loss", usd(L.totals.markedLoss)], ["Exit quotes taken", String(quoted)], ["Open positions", String(L.positions.filter((p) => p.heldUnits > 0n).length)]].map(([k, v]) => <div key={k}><dt className="eyebrow">{k}</dt><dd className="mono mt-1 text-3xl">{v}</dd></div>)}
          </dl>
          <Link className="btn btn-ghost mt-6" href="/judge">Open the full ledger</Link></>}
        {step === 2 && <>
          <h2 className="h2">The guard refuses a bad transaction.</h2>
          <p className="lede mt-3">This button builds a real mainnet sale for the sample wallet and then demands three times the quoted output. The simulation must refuse it.</p>
          <button className="btn btn-buoy mt-6" disabled={busy} onClick={tamper}>{busy ? "Simulating on mainnet..." : "Tamper and simulate"}</button>
          {guard && <div role="alert" className="mt-5 rounded-xl border border-rust p-4"><span className="tag tag-review">refused: {guard.code}</span><p className="mt-2 text-sm">{guard.reason}</p></div>}</>}
        {step === 3 && <>
          <h2 className="h2">Take the lines to your preparer.</h2>
          <p className="lede mt-3">Form 8949 rows, box I for short-term and box L for long-term, with a hash tied to the onchain memo.</p>
          <button className="btn btn-buoy mt-6" onClick={() => download(`lagan-form8949-${r.wallet.slice(0, 6)}.csv`, toCsv(L.rows, { wallet: r.wallet, generatedAt: r.recordedAt.slice(0, 19) }))}>Download Form 8949 CSV</button></>}
      </Plate>
      <div className="mt-6 flex justify-between"><button className="btn btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button><button className="btn btn-ghost" disabled={step === 3} onClick={() => setStep(step + 1)}>Next</button></div>
    </main>
  );
}
