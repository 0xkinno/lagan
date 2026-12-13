import Link from "next/link";
import { Plate } from "@/components/Plate";

export const metadata = { title: "For judges | Lagan", description: "A 30 second and a 60 second path through the product, the proof and the break page.", openGraph: { title: "For judges | Lagan", description: "A 30 second and a 60 second path through the product, the proof and the break page." } };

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

function Step({ t, d, h }: { t: string; d: string; h: string }) {
  return (
    <li className="relative">
      <span aria-hidden className="absolute -left-[26px] top-4 h-2 w-2 rounded-full bg-buoy ring-2 ring-sheet" />
      <Link href={h} className="group flex min-h-11 items-baseline gap-4 rounded-xl px-3 py-2.5 transition hover:bg-black/5"><span className="mono w-9 shrink-0 text-xs text-muted">{t}</span><span className="flex-1">{d}</span><span className="inline-block transition group-hover:translate-x-1">→</span></Link>
    </li>
  );
}
function Mark({ label, sub }: { label: string; sub: string }) {
  return (
    <li className="relative my-4 list-none">
      <span aria-hidden className="absolute -left-[30px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-ink bg-buoy" />
      <div className="flex items-center gap-3 rounded-xl bg-brine px-4 py-3 text-sheet"><span className="mono text-xs uppercase tracking-widest text-buoy">{label}</span><span className="text-sm opacity-90">{sub}</span></div>
    </li>
  );
}

export default function Judges() {
  return (
    <main className="mx-auto max-w-6xl px-6 pb-14 pt-12">
      <div className="grid items-end gap-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="eyebrow">For judges</p>
          <h1 className="h1 mt-3">Thirty seconds to see it. <em>Sixty to check it.</em></h1>
        </div>
        <p className="lede md:pb-3">No wallet and no key are needed. The sample is a dated replay of a real public wallet. You can also scan any address of your own.</p>
      </div>
      <div className="mt-9 grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Plate className="p-7">
          <p className="eyebrow">One path, two stopping points</p>
          <h2 className="h3 mt-2">Follow it top to bottom</h2>
          <ol className="relative mt-6 space-y-1 border-l border-[var(--rule)] pl-5">
            {PATH30.map(([t, d, h]) => <Step key={t} t={t} d={d} h={h} />)}
            <Mark label="30 s" sub="You have seen the product. Stop here or keep going." />
            {PATH60.map(([t, d, h]) => <Step key={t} t={t} d={d} h={h} />)}
            <Mark label="60 s" sub="You have checked the claims." />
          </ol>
          <div className="mt-6 flex flex-wrap gap-3"><Link href="/judge" className="btn btn-buoy">Start at 0:00</Link><Link href="/demo" className="btn btn-ghost">Open the demo</Link><Link href="/app" className="btn btn-ghost">Scan a wallet</Link></div>
        </Plate>
        <div className="grid gap-5">
          {[["Where CoinGecko is used", "Wallet Trades is the hero. Token multi, pool OHLCV, liquidity events and onchain price back it up.", "/proof", "Call counts on the proof page"], ["What is measured", "Six questions and the wallet rule were committed before the run. Results and misses are public.", "/proof", "Read the audit"], ["What is not claimed", "Lagan gives no tax advice and holds no keys. Missing data is marked REVIEW, never guessed.", "/how", "How it works"]].map(([t, d, h, l]) => (
            <Plate key={t} className="flex flex-col p-6"><h3 className="h3">{t}</h3><p className="mt-3 flex-1 text-sm text-muted">{d}</p><Link href={h} className="mt-4 text-sm font-semibold underline underline-offset-4">{l} →</Link></Plate>
          ))}
        </div>
      </div>
    </main>
  );
}
