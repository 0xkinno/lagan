"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createChart, CandlestickSeries, createSeriesMarkers, ColorType, type UTCTimestamp } from "lightweight-charts";
import { Plate } from "./Plate";
import { SourceTag } from "./Figure";
import { useScan, type Recorded } from "@/lib/client/useScan";
import { usd, short, qty } from "@/lib/client/format";

export function TokenView({ wallet, mint, recorded }: { wallet: string; mint: string; recorded?: Recorded }) {
  const s = useScan(wallet, { recorded });
  const pos = s.ledger?.positions.find((p) => p.mint === mint);
  const meta = s.tokens[mint];
  const pool = meta?.topPool ?? null;
  const [tf, setTf] = useState<"day" | "hour">("day");
  const [info, setInfo] = useState<{ at: string; n: number } | null>(null);
  const [err, setErr] = useState("");
  const el = useRef<HTMLDivElement>(null);
  const mine = s.trades.filter((t) => t.attributes.to_token_address === mint || t.attributes.from_token_address === mint);

  useEffect(() => {
    if (!el.current || !pool) return;
    let dead = false; const node = el.current;
    const chart = createChart(node, { height: 380, autoSize: true, layout: { background: { type: ColorType.Solid, color: "#F8F7F2" }, textColor: "#4a514d", fontFamily: "var(--font-jb), monospace" },
      grid: { vertLines: { color: "rgba(17,21,19,.06)" }, horzLines: { color: "rgba(17,21,19,.06)" } }, rightPriceScale: { borderColor: "rgba(17,21,19,.12)" }, timeScale: { borderColor: "rgba(17,21,19,.12)", timeVisible: tf === "hour" } });
    const series = chart.addSeries(CandlestickSeries, { upColor: "#0C3A33", downColor: "#111513", borderUpColor: "#0C3A33", borderDownColor: "#111513", wickUpColor: "#0C3A33", wickDownColor: "#111513" });
    fetch(`/api/ohlcv?pool=${pool}&tf=${tf}&token=${mint}`).then((r) => r.json()).then((j) => {
      if (dead) return; if (j.error) { setErr(j.error); return; }
      const candles = (j.candles as number[][]).map((c) => ({ time: c[0] as UTCTimestamp, open: c[1], high: c[2], low: c[3], close: c[4] })).sort((a, b) => a.time - b.time);
      series.setData(candles); setInfo({ at: j.at, n: candles.length });
      const step = tf === "day" ? 86400 : 3600; const first = candles[0]?.time ?? 0;
      const markers = mine.map((t) => { const ts = Math.floor(Date.parse(t.attributes.block_timestamp) / 1000); const bucket = (Math.floor(ts / step) * step) as UTCTimestamp; const buy = t.attributes.to_token_address === mint;
        return { time: bucket, position: buy ? ("belowBar" as const) : ("aboveBar" as const), shape: buy ? ("arrowUp" as const) : ("arrowDown" as const), color: buy ? "#8fb81a" : "#111513", text: buy ? "buy" : "sell" }; })
        .filter((m) => m.time >= first).sort((a, b) => a.time - b.time);
      createSeriesMarkers(series, markers); chart.timeScale().fitContent();
    }).catch((e) => setErr(String(e)));
    return () => { dead = true; chart.remove(); };
  }, [pool, tf, mint, mine.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="mx-auto max-w-6xl px-6 pb-8 pt-10">
      <p className="eyebrow"><Link className="underline" href={recorded ? "/judge" : `/w/${wallet}`}>Ledger</Link> · token</p>
      <h1 className="display mt-2 text-4xl md:text-6xl">{pos?.symbol ?? meta?.symbol ?? short(mint)} <span className="text-muted">{pos?.name}</span></h1>
      <p className="mono mt-1 break-all text-xs text-muted">{mint}</p>
      <Plate className="mt-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-3">
          <div className="eyebrow">Pool candles · your trades as markers (buy below, sell above)</div>
          <div className="flex gap-2">{(["day", "hour"] as const).map((x) => <button key={x} aria-pressed={tf === x} onClick={() => setTf(x)} className={`btn !min-h-11 !px-4 text-sm ${tf === x ? "btn-buoy" : "btn-ghost"}`}>{x}</button>)}</div>
        </div>
        {pool ? <div ref={el} className="w-full" role="img" aria-label="Candlestick chart of the token's top pool with the wallet's buys and sells marked" /> : <p className="p-6 text-muted">{s.phase === "done" ? "No pool is known for this token." : "Loading..."}</p>}
        {err && <p role="alert" className="p-2 text-rust">{err}</p>}
        <div className="mt-2 px-2 text-xs text-muted">{info ? <SourceTag state="OBSERVED" at={info.at} /> : null} Data by <a className="underline" href="https://www.coingecko.com/en/api?utm_source=lagan&utm_medium=referral" target="_blank" rel="noreferrer">CoinGecko API</a>{pool ? <> · pool {short(pool)}</> : null}</div>
      </Plate>
      {pos && (
        <section className="mt-8" aria-label="Lots">
          <h2 className="display text-3xl">Lots</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--rule)] bg-sheet">
            <table className="w-full min-w-[640px] text-sm"><thead className="eyebrow"><tr>{["Acquired", "Units", "Basis", "Valued by", ""].map((h) => <th key={h} className="px-4 py-3 text-left font-normal">{h}</th>)}</tr></thead>
              <tbody>{pos.lots.map((l) => (
                <tr key={l.id} className="hair"><td className="mono px-4 py-3">{new Date(l.acquiredAt * 1000).toISOString().slice(0, 16).replace("T", " ")}</td><td className="mono px-4 py-3">{qty(l.units, pos.decimals)}</td><td className="mono px-4 py-3">{usd(l.basisUsd)}</td><td className="px-4 py-3">{l.source.valuedBy ?? l.source.kind}</td>
                  <td className="px-4 py-3 text-right"><Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={`/trace/${encodeURIComponent(l.id)}?w=${wallet}${recorded ? "&judge=1" : ""}`}>See sources</Link></td></tr>))}
              </tbody></table>
          </div>
        </section>
      )}
    </main>
  );
}
