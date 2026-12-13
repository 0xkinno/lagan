"use client";
import { useEffect, useState } from "react";
import Decimal from "decimal.js";
import Link from "next/link";
import { Plate } from "./Plate";
import { SourceTag } from "./Figure";
import { useScan, type Recorded } from "@/lib/client/useScan";
import { usd, qty, short } from "@/lib/client/format";
import { valueTrade } from "@/lib/ledger/trades";

/** Recomputes one lot's number from its sources: the CoinGecko trade, the valuation leg, and the pool minute candle. */
export function TraceView({ wallet, lotId, recorded }: { wallet: string; lotId: string; recorded?: Recorded }) {
  const s = useScan(wallet, { recorded });
  const tradeId = lotId.replace(/:l$/, "");
  const trade = s.trades.find((t) => t.id === tradeId);
  const lot = s.ledger?.positions.flatMap((p) => p.lots).find((l) => l.id === lotId) ?? s.ledger?.result.matched.find((m) => m.lotId === lotId);
  const [candle, setCandle] = useState<number[] | null | "none">(null);
  useEffect(() => {
    if (!trade) return;
    const a = trade.attributes; const ts = Math.floor(Date.parse(a.block_timestamp) / 1000); const minute = Math.floor(ts / 60) * 60;
    fetch(`/api/ohlcv?pool=${a.pool_address}&tf=minute&token=${a.to_token_address}&before=${minute + 60}`).then((r) => r.json()).then((j) => setCandle((j.candles as number[][] | undefined)?.find((c) => c[0] === minute) ?? "none")).catch(() => setCandle("none"));
  }, [trade]);
  const a = trade?.attributes; const v = a ? valueTrade(a) : null;
  return (
    <main className="mx-auto max-w-4xl px-6 pb-8 pt-10">
      <p className="eyebrow"><Link className="underline" href={recorded ? "/judge" : `/w/${wallet}`}>Ledger</Link> · trace</p>
      <h1 className="h1 mt-2">Where this number comes from.</h1>
      <p className="mono mt-1 break-all text-xs text-muted">{lotId}</p>
      {!trade && <p className="mt-8 text-muted">{s.phase === "done" ? "This lot is not in the scanned history." : "Loading the ledger..."}</p>}
      {trade && a && (
        <div className="mt-8 grid gap-4">
          <Plate className="p-5"><div className="eyebrow">1 · The CoinGecko trade</div>
            <p className="mono mt-2 text-sm">GET /onchain/networks/solana/wallets/{short(wallet)}/trades?include_anomalous=true</p>
            <p className="mt-2 text-sm">Block time <span className="mono">{a.block_timestamp}</span> · block <span className="mono">{a.block_number}</span> · pool <span className="mono">{short(a.pool_address)}</span> · anomalous <span className="mono">{String(a.is_anomalous)}</span></p>
            <p className="mt-2 text-sm">Transaction <a className="mono underline" target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${a.tx_hash}`}>{short(a.tx_hash)}</a></p>
            <div className="mt-3"><SourceTag state="OBSERVED" at={s.retrievedAt} /></div></Plate>
          <Plate className="p-5"><div className="eyebrow">2 · The valuation</div>
            <p className="mt-2 text-sm">Sent <span className="mono">{a.from_token_amount}</span> {short(a.from_token_address)}, received <span className="mono">{a.to_token_amount}</span> {short(a.to_token_address)}.</p>
            {v ? <p className="mono mt-2 text-sm">Valued by <b>{({ from_leg: "the sold leg", to_leg: "the received leg", volume_in_usd: "trade volume" } as Record<string, string>)[v.by] ?? v.by}</b>: {usd(v.usd)}. The lot's basis is {lot && "basisUsd" in lot ? usd(lot.basisUsd) : "n/a"}.</p> : <p className="mt-2 text-rust">No valuation leg. This would be REVIEW.</p>}
            <p className="mt-2 text-xs text-muted">Rule: when either side is SOL, USDC or USDT, the trade is valued by that side's amount times its USD price at the block. The long-tail leg's own price field is never used when a base leg exists.</p></Plate>
          <Plate className="p-5"><div className="eyebrow">3 · The pool's own minute candle</div>
            {candle === null && <p className="mt-2 text-muted">Reading the candle...</p>}
            {candle === "none" && <p className="mt-2 text-muted">No candle with trades at that minute.</p>}
            {Array.isArray(candle) && (() => { const px = new Decimal((a.to_token_address === a.to_token_address && !["So11111111111111111111111111111111111111112", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"].includes(a.to_token_address) ? a.price_to_in_usd : a.price_from_in_usd) ?? "0"); const inside = px.gte(candle[3] * 0.97) && px.lte(candle[2] * 1.03);
              return <p className="mono mt-2 text-sm">Candle low {new Decimal(candle[3]).toSignificantDigits(6).toString()} · high {new Decimal(candle[2]).toSignificantDigits(6).toString()} · trade price {px.toSignificantDigits(6).toString()} · <b className={inside ? "" : "text-rust"}>{inside ? "inside the range (3% widened)" : "outside the range"}</b></p>; })()}
            {lot && "units" in lot && <p className="mt-2 text-sm">Units in this lot: <span className="mono">{String(lot.units)}</span> in the token\u2019s smallest unit.</p>}</Plate>
        </div>
      )}
      <FeeRow trade={trade} s={s} />
      <RecomputeLive wallet={recorded ? recorded.wallet : wallet} lotId={lotId} />
      <p className="mt-6 text-xs text-muted">Data by <a className="underline" href="https://www.coingecko.com/en/api?utm_source=lagan&utm_medium=referral" target="_blank" rel="noreferrer">CoinGecko API</a>. No API key appears on this page or in any request shown.</p>
      <span className="hidden">{qty(0n, 0)}</span>
    </main>
  );
}

type Live = { found: boolean; reason?: string; valuation?: { usd: string; by: string } | null; candle?: { t: number; open: number; high: number; low: number; close: number } | null; inputs?: { path: string; at: string }[]; trade?: { at: string } };
function RecomputeLive({ wallet, lotId }: { wallet: string; lotId: string }) {
  const [r, setR] = useState<Live | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    try { const x = await fetch(`/api/trace?wallet=${wallet}&lot=${encodeURIComponent(lotId)}`); const b = await x.json(); if (!x.ok) throw new Error(b.error); setR(b); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Plate className="mt-6 p-6">
      <p className="eyebrow">Check it yourself</p>
      <h2 className="h3 mt-2">Recompute live</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">Fetches this trade and its pool candle from CoinGecko again, right now, and shows every request. No key appears here.</p>
      <button className="btn btn-ghost mt-4" disabled={busy} onClick={go}>{busy ? "Recomputing..." : "Recompute live"}</button>
      {err && <p role="alert" className="mt-3 text-sm text-rust">{err}</p>}
      {r && (
        <div className="mt-4 text-sm">
          {r.found ? (
            <>
              <p>Valuation: <span className="mono">{r.valuation ? `${usd(new Decimal(r.valuation.usd))} by ${r.valuation.by.replace("_", " ")}` : "no priced leg"}</span>{r.candle ? <> · candle low <span className="mono">{String(r.candle.low)}</span>, high <span className="mono">{String(r.candle.high)}</span></> : " · no minute candle"}</p>
              <ul className="mono mt-3 space-y-1 text-xs text-muted">{r.inputs?.map((i) => <li key={i.path}>GET {i.path} · {i.at.replace("T", " ").slice(0, 19)} UTC</li>)}</ul>
            </>
          ) : <p>{r.reason}</p>}
        </div>
      )}
    </Plate>
  );
}

function FeeRow({ trade, s }: { trade?: { attributes: { tx_hash: string } }; s: ReturnType<typeof useScan> }) {
  if (!trade) return null;
  const f = s.feeUsd[trade.attributes.tx_hash]; const raw = s.fees[trade.attributes.tx_hash];
  return (
    <Plate className="mt-6 p-5">
      <p className="eyebrow">Fees included</p>
      {f ? <p className="mt-2 text-sm"><span className="mono">{usd(f.usd)}</span> {f.lamports === 0n ? "(paid by a relayer or nothing: not your cost)" : `from ${(Number(f.lamports) / 1e9).toFixed(6)} SOL of base, priority and tip fees you paid, at the SOL price near the block`}. Source: transaction meta over RPC.</p>
        : <p className="mt-2 text-sm text-muted">{raw && !raw.ok ? `Fee not read: ${raw.reason}.` : "Fee not read."} Nothing is assumed, so no fee is added to this basis.</p>}
    </Plate>
  );
}
