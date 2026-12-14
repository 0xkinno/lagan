"use client";
import Link from "next/link";
import Decimal from "decimal.js";
import { useMemo } from "react";
import { motion } from "framer-motion";
import { Plate } from "./Plate";
import { Figure, SourceTag } from "./Figure";
import { useScan, lossSplit, type Recorded } from "@/lib/client/useScan";
import { usd, short, qty, download } from "@/lib/client/format";
import { toKoinlyCsv, toPdf, sha256Hex } from "@/lib/tax/us/exports";
import { toCsv } from "@/lib/tax/us/form8949";

function Gauge({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = Math.min(100, Math.round((done / total) * 100));
  return (
    <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="rounded-xl border border-[var(--rule)] bg-sheet p-4">
      <div className="eyebrow flex justify-between"><span>{label}</span><span>{done} of {total} windows</span></div>
      <div className="relative mt-3 h-6 overflow-hidden rounded-md border border-[var(--rule)]" style={{ background: "repeating-linear-gradient(90deg, transparent 0 11px, rgba(17,21,19,.10) 11px 12px)" }}>
        <motion.div className="absolute inset-y-0 left-0 bg-brine/85" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 80, damping: 18 }} />
        <div className="absolute inset-y-0 w-1 bg-buoy shadow-[0_0_14px_rgba(201,245,66,.9)]" style={{ left: `calc(${pct}% - 2px)` }} />
      </div>
    </div>
  );
}

export function ReconBadge({ r, dec }: { r?: { ledger: bigint; chain: bigint; diff: bigint; match: boolean }; dec: number }) {
  if (!r) return null;
  if (r.match) return <span className="tag tag-observed mt-1">Ledger matches wallet</span>;
  const d = r.diff < 0n ? -r.diff : r.diff;
  return <span className="tag tag-review mt-1" title="The ledger and the wallet differ. CoinGecko trade amounts can include a token transfer fee that never reached the wallet, and transfers before CoinGecko's index began are not visible.">Differs by {qty(d, dec)} units {r.diff > 0n ? "(ledger higher)" : "(wallet higher)"}</span>;
}

export function LedgerView({ wallet, recorded, includeAnomalous = true, banner }: { wallet: string; recorded?: Recorded; includeAnomalous?: boolean; banner?: React.ReactNode }) {
  const s = useScan(wallet, { recorded, includeAnomalous });
  const L = s.ledger;
  const at = s.retrievedAt;
  const losers = useMemo(() => L?.positions.filter((p) => p.heldUnits > 0n && p.markedLoss?.gt(0)) ?? [], [L]);
  const realisableTotal = useMemo(() => {
    let sum = new Decimal(0); let n = 0;
    for (const p of losers) { const r = lossSplit(p.heldBasis, s.quotes[p.mint]); if (r && r.loss.gt(0)) { sum = sum.add(r.loss); n++; } }
    return { sum, n };
  }, [losers, s.quotes]);

  const scanning = s.phase === "scanning" || s.phase === "pricing" || s.phase === "idle";
  return (
    <main className="mx-auto max-w-6xl px-6 pb-8 pt-10">
      {banner}
      <p className="eyebrow">Year ledger · tax year {L?.year ?? 2026} · {L?.tz ?? "America/New_York"}</p>
      <h1 className="h1 mt-3">{short(wallet)}</h1>
      <p className="mono mt-1 break-all text-xs text-muted">{wallet}</p>

      {scanning && <div className="mt-6"><Gauge done={s.windowsDone} total={Math.max(s.minWindows, s.windowsDone)} label={s.phase === "pricing" ? "Reading token details" : "Scanning 30-day windows"} /></div>}
      {s.error && <div role="alert" className="mt-6 rounded-xl border border-rust p-4 text-rust">{s.error}</div>}

      {L && s.phase === "done" && L.totals.tradesUsed === 0 && (
        <Plate className="mt-8 p-6">
          <p className="eyebrow">Nothing to harvest yet</p>
          <h2 className="h3 mt-2">No swaps found for this wallet in {L.year}</h2>
          <p className="mt-3 max-w-2xl text-muted">Lagan builds cost basis from swaps that CoinGecko Wallet Trades has recorded. This wallet has none in the last {s.windowsDone} 30-day windows, so there are no lots to sell and no loss to measure. Tokens that only arrived as transfers have no cost basis until you answer where they came from.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link className="btn btn-buoy" href={`/w/${wallet}/review`}>Open the review queue</Link>
            <Link className="btn btn-ghost" href="/judge">See a wallet with swaps</Link>
          </div>
          {s.balances && <p className="mt-4 text-sm text-muted">Balances were read from {s.balances.source === "coingecko" ? "CoinGecko Wallet Balances" : "the RPC"} at {s.balances.at.slice(0, 16).replace("T", " ")} UTC.</p>}
        </Plate>
      )}

      {L && L.totals.tradesUsed > 0 && (
        <>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <Plate className="p-5"><Figure label="Realized in 2026" value={usd(L.totals.realizedYear, true)} tone={L.totals.realizedYear.isNegative() ? "rust" : "ink"} state="OBSERVED" at={at} note={`${L.totals.disposalsYear} disposals`} /></Plate>
            <Plate className="p-5"><Figure label="Marked loss on holdings" value={usd(L.totals.markedLoss)} tone="rust" state="OBSERVED" at={at} note="at CoinGecko's current onchain price" /></Plate>
            <Plate className="p-5">
              <Figure label="Realisable today" value={s.quotes && Object.keys(s.quotes).length ? usd(realisableTotal.sum) : "quoting..."} tone="buoy" state={Object.keys(s.quotes).length ? "OBSERVED" : "NOT OBSERVED"} at={at} note={Object.keys(s.quotes).length ? `${realisableTotal.n} exit quotes, after price impact` : "live exit quotes pending"} />
            </Plate>
          </div>
          <p className="mt-4 max-w-3xl text-muted">{Object.keys(s.quotes).length ? (realisableTotal.sum.sub(L.totals.markedLoss).abs().lt(0.01) ? `Your portfolio app shows ${usd(L.totals.markedLoss)} down, and live exit quotes say all of it can be realised today.` : `Your portfolio app shows ${usd(L.totals.markedLoss)} down. ${usd(realisableTotal.sum)} of that can be realised today.`) : `Your portfolio app shows ${usd(L.totals.markedLoss)} down. Lagan is asking for live exit quotes to show how much of that can be realised today.`}</p>

          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            <span className="tag tag-none">{L.totals.tradesUsed} trades used</span>
            <span className="tag tag-none">{s.anomalousAll.length} anomalous {includeAnomalous ? "included" : "hidden"}</span>
            <span className="tag tag-none">{L.totals.longTailDisposals} long-tail disposals priced</span>
            {L.reviews.length > 0 && <span className="tag tag-review">{L.reviews.length} to review</span>}
            {s.balances && <span className="tag tag-none">balances: {s.balances.source === "coingecko" ? "CoinGecko Wallet Balances" : "RPC fallback"}</span>}
          </div>
          {L.reviews.length > 0 && <p className="mt-3 max-w-3xl text-sm text-muted">The realized figure covers the {L.totals.disposalsYear} disposals that have a cost basis. The {L.reviews.length} review items are left out of it until they are answered, so the figure can still move.</p>}
          {(() => {
            const qn = new Set(L.reviews.filter((r) => (r.kind === "inflow" || r.kind === "outflow") && r.counterparty).map((r) => `${r.kind}:${r.counterparty}`)).size;
            const answered = Object.keys(s.answers.answers).length;
            return (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--rule)] bg-sheet px-5 py-4">
                <p className="text-sm"><span className="font-semibold">{qn} {qn === 1 ? "question" : "questions"} left.</span> <span className="text-muted">Your Form 8949 lines exclude anything unanswered.{answered ? ` ${answered} answered.` : ""}</span></p>
                <Link className="btn btn-ghost" href={`/w/${wallet}/review${recorded ? "?judge=1" : ""}`}>{qn ? "Answer them" : "Review answers"}</Link>
              </div>
            );
          })()}

          <section className="mt-10" aria-label="Positions">
            <h2 className="h3">Positions</h2>
            <div tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens" className="tbl-wrap mt-4">
              <table className="tbl min-w-[760px]">
                <thead><tr>{["Token", "Held", "Basis", "Marked", "Realisable loss", "State", "Details"].map((h, i) => <th key={h + i} className={i >= 1 && i <= 4 ? "num" : ""} style={i >= 1 && i <= 4 ? { textAlign: "right" } : undefined}>{h}</th>)}</tr></thead>
                <tbody>
                  {L.positions.filter((p) => p.heldUnits > 0n).map((p) => {
                    const q = s.quotes[p.mint]; const r = lossSplit(p.heldBasis, q); const d = s.dead[p.mint];
                    const dead = d && d.events.length > 0 && (q ? !q.routable : false);
                    return (
                      <tr key={p.mint}>
                        <td><div className="font-medium">{p.symbol}</div>{s.recon ? <ReconBadge r={s.recon[p.mint]} dec={p.decimals} /> : null}<div className="mono text-xs text-muted">{short(p.mint)} · {p.listed ? "listed" : "unlisted"}</div></td>
                        <td className="num">{qty(p.heldUnits, p.decimals)}</td>
                        <td className="num">{usd(p.heldBasis)}</td>
                        <td className="num">{p.markedValue ? usd(p.markedValue) : "n/a"}</td>
                        <td className="num">{dead ? <span className="text-rust">No sale possible</span> : r ? usd(r.loss.neg(), true).replace("+", "") : q ? <span className="text-rust">No route</span> : <span className="text-muted">Not quoted</span>}</td>
                        <td>{dead ? <SourceTag state="REVIEW" at={d.at} /> : <SourceTag state="OBSERVED" at={at} />}</td>
                        <td className="text-right"><Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={`/w/${wallet}/token/${p.mint}${recorded ? "?judge=1" : ""}`}>Open</Link></td>
                      </tr>
                    );
                  })}
                  {L.positions.every((p) => p.heldUnits === 0n) && <tr><td className="text-muted" colSpan={7}>No open lots found in the scanned history.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {L.reviews.length > 0 && (
            <section className="mt-10" aria-label="Review queue">
              <h2 className="h3">Needs your answer</h2>
              <p className="mt-2 max-w-2xl text-muted">Lagan never zero-fills a missing basis. Each item below stays marked REVIEW until it has a source.</p>
              <ul className="mt-4 space-y-2">
                {L.reviews.slice(0, 12).map((r, i) => <li key={i} className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--rule)] bg-sheet px-4 py-3 text-sm"><SourceTag state="REVIEW" at={at} /><span>{r.note}</span><span className="mono text-xs text-muted">{r.mint ? short(r.mint) : ""} {short(r.ref)}</span></li>)}
              </ul>
            </section>
          )}

          <section className="mt-10 flex flex-wrap gap-3" aria-label="Actions">
            <Link className="btn btn-buoy" href={`/w/${wallet}/harvest${recorded ? "?judge=1" : ""}`}>Plan a harvest</Link>
            <button className="btn btn-ghost" onClick={() => download(`lagan-form8949-${wallet.slice(0, 6)}.csv`, toCsv(L.rows, { wallet, generatedAt: new Date().toISOString().slice(0, 19) }))}>Download Form 8949 CSV</button>
            <button className="btn btn-ghost" onClick={() => download(`lagan-koinly-${wallet.slice(0, 6)}.csv`, toKoinlyCsv(L.result.matched.filter((m) => new Date(m.soldAt * 1000).getUTCFullYear() === L.year), (m) => ({ symbol: s.tokens[m]?.symbol ?? "?", decimals: s.tokens[m]?.decimals ?? 0 })))}>Tax-app CSV</button>
            <button className="btn btn-ghost" onClick={async () => { const csv = toCsv(L.rows, { wallet, generatedAt: new Date().toISOString().slice(0, 19) }); const bytes = await toPdf(L.rows, { wallet, generatedAt: new Date().toISOString().slice(0, 19), csvHash: await sha256Hex(csv) }); download(`lagan-form8949-${wallet.slice(0, 6)}.pdf`, bytes as BlobPart, "application/pdf"); }}>PDF</button>
            <Link className="btn btn-ghost" href="/proof">How the numbers were checked</Link>
          </section>
        </>
      )}
      <p className="mt-10 text-xs text-muted">
        <a className="underline" href="https://www.coingecko.com/en/api?utm_source=lagan&utm_medium=referral" target="_blank" rel="noreferrer">Data by CoinGecko API</a>. Retrieved {at ? new Date(at).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "..."}. Not tax advice.
      </p>
    </main>
  );
}
