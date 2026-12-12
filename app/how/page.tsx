import Link from "next/link";
import { Plate } from "@/components/Plate";

export const metadata = { title: "How it works | Lagan" };

const STEPS: [string, string, string][] = [
  ["Read", "Wallet Trades, window by window", "The browser asks for one 30-day window at a time from CoinGecko Wallet Trades, with anomalous fills included. Each swap is valued by its SOL, wSOL, USDC or USDT leg. If neither leg is a base asset, the trade is reported, not guessed."],
  ["Match", "A lot ledger, per wallet", "Buys become lots. Sales consume them by FIFO, or by the specific lots you name. A sale with no matching buy is marked REVIEW. Lagan never fills a missing cost with zero."],
  ["Quote", "Realisable, not marked", "Marked loss uses today's pool price. Realisable loss uses a live Jupiter exit quote after price impact. A pool with a remove-liquidity event and no route is shown as no sale possible."],
  ["Name", "The lot, inside the transaction", "The harvest transaction carries a memo with the SHA-256 of your lot identification, written by your wallet before the swap, which is how a specific identification is made on the sale date."],
  ["Guard", "Simulate, then refuse if unsafe", "Lagan simulates the exact bytes. It refuses unknown programs, a worse minimum output than quoted, extra transfers, an overspend of SOL, or a missing memo. Your wallet signs. Lagan never holds keys."],
  ["Export", "Form 8949 lines for your preparer", "Short-term lines go in box I and long-term lines in box L, the boxes for digital assets with no Form 1099-DA. Holding periods are read in your time zone."],
];

export default function How() {
  return (
    <main className="mx-auto max-w-5xl px-6 pb-16 pt-14">
      <p className="eyebrow">How it works</p>
      <h1 className="h1 mt-3">Six steps, <em>each one checkable.</em></h1>
      <p className="lede mt-5">Every number Lagan shows carries its source and the time it was retrieved. Open any lot and you can recompute it from the trade that created it.</p>
      <ol className="mt-12 grid gap-5 md:grid-cols-2">
        {STEPS.map(([k, t, d], i) => (
          <li key={k}><Plate className="h-full p-7">
            <div className="flex items-center gap-3"><span className="mono flex h-8 w-8 items-center justify-center rounded-full bg-brine text-sm text-buoy">{i + 1}</span><span className="eyebrow">{k}</span></div>
            <h2 className="h3 mt-4">{t}</h2><p className="mt-3 text-muted">{d}</p>
          </Plate></li>
        ))}
      </ol>
      <div className="mt-12 flex flex-wrap gap-3"><Link href="/demo" className="btn btn-buoy">Try the demo</Link><Link href="/proof" className="btn btn-ghost">See the proof</Link><Link href="/break" className="btn btn-ghost">Try to break it</Link></div>
    </main>
  );
}
