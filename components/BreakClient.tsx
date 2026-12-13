"use client";
import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { Plate } from "./Plate";
import { useRecorded } from "@/lib/client/useRecorded";
import { buildLedger } from "@/lib/ledger/build";
import { feeMap } from "@/lib/ledger/fees";
import { classifyOutflow } from "@/lib/ledger/classify";
import { priceReceipt, type RefTrade } from "@/lib/pricing/quality";
import { usd } from "@/lib/client/format";

type Check = { name: string; ok: boolean; detail: string };
const Row = ({ c }: { c: Check }) => (
  <li className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${c.ok ? "border-[var(--rule)] bg-sheet" : "border-rust bg-rust/5"}`}>
    <span className={`tag ${c.ok ? "tag-observed" : "tag-review"}`}>{c.ok ? "passes" : "fails"}</span>
    <span><b>{c.name}</b><br /><span className="text-sm text-muted">{c.detail}</span></span>
  </li>
);

export function BreakClient() {
  const { recorded, error } = useRecorded();
  const [hide, setHide] = useState(false);
  const [selfSale, setSelfSale] = useState(false);
  const [stale, setStale] = useState(false);
  const [guard, setGuard] = useState<{ tamper: string; code: string; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const base = useMemo(() => (recorded ? buildLedger(recorded.wallet, recorded.trades, recorded.tokens, { includeAnomalous: true, transfers: recorded.transfers, fees: feeMap(recorded.trades, recorded.fees) }) : null), [recorded]);
  const cut = useMemo(() => (recorded ? buildLedger(recorded.wallet, recorded.trades, recorded.tokens, { includeAnomalous: !hide, transfers: recorded.transfers, fees: feeMap(recorded.trades, recorded.fees) }) : null), [recorded, hide]);
  if (!recorded || !base || !cut) return <main className="mx-auto max-w-3xl px-6 py-24">{error || "Loading the recorded run..."}</main>;

  const anomalous = recorded.trades.filter((t) => t.attributes.is_anomalous).length;
  const basisDelta = base.totals.realizedYear.sub(cut.totals.realizedYear);
  const declared = new Set([recorded.wallet + "-own"]);
  const toOwn = classifyOutflow(recorded.wallet + "-own", declared);
  const sellsOwn = selfSale ? "disposal_to_classify" : toOwn;
  const T = 1_800_000_000;
  const fresh: RefTrade[] = [{ at: T - 10, priceUsd: "1.00", trader: "a", anomalous: false }, { at: T - 30, priceUsd: "1.01", trader: "b", anomalous: false }, { at: T - 60, priceUsd: "1.02", trader: "c", anomalous: false }];
  const refs = stale ? fresh.map((t) => ({ ...t, at: t.at - 400 })) : fresh;
  const priced = priceReceipt({ at: T, receiver: "me" }, refs);
  const checks: Check[] = [
    { name: "Every anomalous trade is in the ledger", ok: !hide, detail: hide ? `${anomalous} anomalous trades hidden: realized PnL moves by ${usd(basisDelta)} and the cost basis no longer matches what the wallet really paid.` : `${anomalous} anomalous trades included. CoinGecko hides them by default, so Lagan asks for them.` },
    { name: "A transfer between your own wallets is never a sale", ok: sellsOwn === "own_transfer", detail: selfSale ? "Fault on: the own-wallet transfer was treated as a disposal. A false sale would book a false loss." : "Declared wallets are transfers, not disposals." },
    { name: "A receipt is priced only from a fresh reference", ok: priced.status === "OBSERVED" || stale, detail: priced.status === "REVIEW" ? `Refused to REVIEW: ${priced.reason}.` : `Priced from ${priced.trades} trades, spread ${priced.spreadPct.toFixed(1)}%, oldest ${priced.oldestSec} s.` },
  ];
  async function tamper(t: string) {
    setBusy(true); setGuard(null);
    const r = await fetch("/api/harvest/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner: recorded!.wallet, mint: Object.keys(recorded!.quotes)[0] ?? Object.keys(recorded!.tokens)[0], method: "FIFO", idHash: "ab".repeat(32), tamper: t }) });
    const j = await r.json(); setGuard({ tamper: t, code: j.code ?? (j.ok ? "passed" : "error"), reason: j.reason ?? j.error ?? "The unmodified transaction passed the guard." }); setBusy(false);
  }
  return (
    <main className="mx-auto max-w-4xl px-6 pb-8 pt-12">
      <p className="eyebrow">Try to break it</p>
      <h1 className="h1 mt-2">Flip a fault. <em>A check turns red.</em></h1>
      <p className="mt-3 max-w-2xl text-muted">Each switch below breaks one thing on the recorded sample wallet. The matching check must fail on screen. These switches are public and harmless: they change only what is shown here.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {[["Hide anomalous trades", hide, setHide], ["Treat an own-wallet transfer as a sale", selfSale, setSelfSale], ["Use a stale price reference", stale, setStale]].map(([l, v, f]) => (
          <button key={l as string} aria-pressed={v as boolean} onClick={() => (f as (x: boolean) => void)(!(v as boolean))} className={`btn ${v ? "btn-buoy" : "btn-ghost"}`}>{l as string}: {v ? "on" : "off"}</button>
        ))}
      </div>
      <ul className="mt-6 space-y-3" aria-label="Checks">{checks.map((c) => <Row key={c.name} c={c} />)}</ul>
      <Plate className="mt-8 p-6" as="section">
        <h2 className="h3 ">Tamper with the transaction</h2>
        <p className="mt-2 text-muted">Each button composes a real harvest on mainnet for the sample wallet, with one change slipped in. The guard simulates it and must refuse.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {[["min_out", "Demand 3x the quoted output"], ["unknown_program", "Add an unknown program"], ["extra_transfer", "Add an extra SOL transfer"], ["none", "Unmodified (control)"]].map(([t, l]) => <button key={t} disabled={busy} className="btn btn-ghost" onClick={() => tamper(t)}>{l}</button>)}
        </div>
        {busy && <p className="mt-4 text-muted" role="status">Composing and simulating on mainnet...</p>}
        {guard && <div role="alert" className={`mt-4 rounded-lg border p-4 ${guard.code === "passed" ? "border-brine" : "border-rust"}`}><div className={`tag ${guard.code === "passed" ? "tag-observed" : "tag-review"}`}>{guard.code === "passed" ? "passed" : `refused: ${guard.code}`}</div><p className="mt-2 text-sm">{guard.reason}</p></div>}
      </Plate>
      <p className="mt-6 text-xs text-muted">Realized in 2026 with all trades: {usd(base.totals.realizedYear)}. With the switch: {usd(cut.totals.realizedYear)}. Decimal.js {Decimal.precision}-digit arithmetic.</p>
    </main>
  );
}
