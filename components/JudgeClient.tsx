"use client";
import Link from "next/link";
import { LedgerView } from "./LedgerView";
import { useRecorded } from "@/lib/client/useRecorded";
import type { Summary } from "@/lib/server/recorded-summary";

export function JudgeClient({ summary }: { summary?: Summary | null }) {
  const { recorded, error } = useRecorded();
  if (!recorded) return <FirstPaint summary={summary} error={error} />;
  const when = new Date(recorded.recordedAt).toISOString().replace("T", " ").slice(0, 16) + " UTC";
  const top = Object.keys(recorded.quotes)[0] ?? Object.keys(recorded.tokens)[0];
  return (
    <LedgerView wallet={recorded.wallet} recorded={recorded} banner={
      <div className="mb-8 rounded-xl border border-[var(--rule)] bg-sheet p-5">
        <p className="eyebrow">Recorded run · real public wallet · retrieved {when}</p>
        <p className="mt-2 max-w-3xl text-muted">This is a replay of a live scan of a real, public mainnet wallet, saved so you can look without a wallet or a key. Quotes and dead-pool checks were taken at the same time. You can scan any address of your own in about a minute.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="btn btn-ghost" href={`/w/${recorded.wallet}/token/${top}?judge=1`}>See a lot&apos;s sources</Link>
          <Link className="btn btn-ghost" href={`/w/${recorded.wallet}/harvest?judge=1`}>Plan a harvest</Link>
          <Link className="btn btn-ghost" href="/break">Break it</Link>
          <Link className="btn btn-buoy" href="/app">Scan my own wallet</Link>
        </div>
      </div>} />
  );
}

function FirstPaint({ summary, error }: { summary?: Summary | null; error: string }) {
  if (!summary) return <main className="mx-auto max-w-3xl px-6 py-24"><p className="eyebrow">Sample ledger</p><p className="mt-3 text-muted">{error ? `Could not load the recorded run: ${error}` : "Loading the recorded run..."}</p></main>;
  const when = new Date(summary.recordedAt).toISOString().replace("T", ", ").slice(0, 17) + " UTC";
  return (
    <main className="mx-auto max-w-6xl px-6 pb-12 pt-10">
      <p className="eyebrow">Sample ledger · recorded live on {when}</p>
      <h1 className="h1 mt-3">{summary.wallet.slice(0, 4)}...{summary.wallet.slice(-4)}</h1>
      <p className="mono mt-1 break-all text-xs text-muted">{summary.wallet}</p>
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {[["Realized in 2026", summary.realized, `${summary.disposals} disposals`], ["Marked loss on holdings", summary.markedLoss, "at CoinGecko's onchain price"], ["Form 8949 lines", String(summary.rows), `${summary.questions} questions left for the person`]].map(([l, v, n]) => (
          <div key={l} className="plate p-5"><div className="eyebrow">{l}</div><div className="mono mt-1 text-3xl md:text-4xl">{v}</div><div className="mt-2 text-xs text-muted">{n}</div></div>
        ))}
      </div>
      <div tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens" className="tbl-wrap mt-8"><table className="tbl"><caption className="sr-only">Largest positions in the sample</caption>
        <thead><tr><th>Token</th><th className="num">Held</th><th className="num">Basis</th><th className="num">Marked</th></tr></thead>
        <tbody>{summary.top.map((p) => <tr key={p.symbol}><td className="font-medium">{p.symbol}</td><td className="num">{p.held}</td><td className="num">{p.basis}</td><td className="num">{p.marked ?? "n/a"}</td></tr>)}</tbody></table></div>
      <p className="mt-4 text-sm text-muted">Loading the interactive ledger. {summary.trades} trades and {summary.tokens} tokens were recorded from CoinGecko on the date above.</p>
    </main>
  );
}
