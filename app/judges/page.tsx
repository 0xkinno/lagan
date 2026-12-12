import Link from "next/link";
import { Plate } from "@/components/Plate";

export const metadata = { title: "For judges | Lagan" };

const PATH30: [string, string, string][] = [
  ["0:00", "Open the sample ledger", "/judge"],
  ["0:10", "Read the three figures: realized, marked loss, realisable today", "/judge"],
  ["0:20", "Click Open on any position, then See sources on a lot", "/judge"],
];
const PATH60: [string, string, string][] = [
  ["0:30", "Plan a harvest: pick a lot, see the memo and the simulation", "/judge"],
  ["0:40", "Break it: flip a fault and watch a check turn red", "/break"],
  ["0:50", "Proof: the pre-registered audit and every miss by id", "/proof"],
];

function Track({ title, sub, steps }: { title: string; sub: string; steps: [string, string, string][] }) {
  return (
    <Plate className="p-7">
      <p className="eyebrow">{sub}</p><h2 className="h3 mt-2">{title}</h2>
      <ol className="mt-5 space-y-3">{steps.map(([t, d, h]) => (
        <li key={t + d}><Link href={h} className="group flex min-h-11 items-start gap-4 rounded-xl px-3 py-2 hover:bg-black/5"><span className="mono mt-0.5 text-xs text-muted">{t}</span><span>{d}<span className="ml-1 transition group-hover:translate-x-0.5 inline-block">→</span></span></Link></li>
      ))}</ol>
    </Plate>
  );
}

export default function Judges() {
  return (
    <main className="mx-auto max-w-5xl px-6 pb-16 pt-14">
      <p className="eyebrow">For judges</p>
      <h1 className="h1 mt-3">Thirty seconds to see it. <em>Sixty to check it.</em></h1>
      <p className="lede mt-5">No wallet and no key are needed. The sample is a dated replay of a real public wallet. You can also scan any address of your own.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <Track sub="30 seconds" title="See the product" steps={PATH30} />
        <Track sub="60 seconds" title="Check the claims" steps={[...PATH30, ...PATH60]} />
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {[["Where CoinGecko is used", "Wallet Trades is the hero. Token multi, pool OHLCV, liquidity events and onchain price back it up. See the proof page for call counts."], ["What is measured", "Six questions and the wallet rule were committed before the run. Results and misses are on the proof page."], ["What is not claimed", "Lagan gives no tax advice and holds no keys. Missing data is marked REVIEW, never guessed."]].map(([t, d]) => (
          <Plate key={t} className="p-6"><h3 className="h3">{t}</h3><p className="mt-3 text-sm text-muted">{d}</p></Plate>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3"><Link href="/demo" className="btn btn-buoy">Open the demo</Link><Link href="/app" className="btn btn-ghost">Scan a wallet</Link></div>
    </main>
  );
}
