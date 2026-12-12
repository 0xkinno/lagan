import Link from "next/link";
import { LaganSvg } from "@/components/hero/Lagan.svg";
import { Countdown } from "@/components/Countdown";
import { Plate } from "@/components/Plate";
import { readFacts, fact } from "@/lib/facts/read";

const SOURCES: [string, string, string][] = [
  ["Tax apps price tokens from aggregator feeds. Tokens they do not track need a price set by hand, and if it is not set the app assumes $0.00.", "Koinly help center, 31 Dec 2025", "https://support.koinly.io/en/articles/9490067-market-prices-for-xyz-are-missing"],
  ["From 1 January 2025 basis is tracked wallet by wallet.", "IRS Rev. Proc. 2024-28", "https://www.irs.gov/pub/irs-drop/rp-24-28.pdf"],
  ["For an unhosted wallet, a specific identification must be made no later than the date and time of the sale.", "Treas. Reg. 1.1012-1(j); Notice 2026-20", "https://www.irs.gov/pub/irs-drop/n-26-20.pdf"],
  ["Net capital losses offset up to $3,000 of ordinary income a year. The rest carries forward.", "IRS Topic 409", "https://www.irs.gov/taxtopics/tc409"],
];

export default function Home() {
  const f = readFacts();
  return (
    <main>
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-6 pb-12 pt-14 md:grid-cols-[1.05fr_1fr] md:pt-20">
        <div className="relative z-10">
          <p className="eyebrow">Tax year 2026 · closes in <Countdown /></p>
          <h1 className="display mt-4 text-5xl md:text-7xl">Throw the dead weight overboard. <em>Keep the loss on the record.</em></h1>
          <p className="mt-6 max-w-xl text-lg text-muted">
            Lagan prices every long-tail Solana token you traded at the block it moved, using CoinGecko Wallet Trades. Your wallet then sells the losses you pick, with the lot named in the same transaction, and you take the Form 8949 lines to your preparer.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/judge" className="btn btn-buoy">Open the sample ledger</Link>
            <Link href="/app" className="btn btn-ghost">Scan my wallet</Link>
          </div>
        </div>
        <div className="pointer-events-none relative -z-0 order-first opacity-60 md:order-none md:opacity-100">
          <LaganSvg className="mx-auto h-auto w-full max-w-[520px]" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6" aria-label="Measured proof">
        <div className="grid gap-4 rounded-xl border border-[var(--rule)] bg-sheet/70 p-5 md:grid-cols-3">
          {[["Wallets audited", fact(f, "audit.wallets")], ["Disposals reconciled", fact(f, "audit.disposals")], ["Mainnet harvests confirmed", fact(f, "harvests.confirmed")]].map(([l, v]) => (
            <div key={l}><div className="eyebrow">{l}</div><div className="mono text-2xl">{v}</div></div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-6">
        <p className="eyebrow">The 31 December problem</p>
        <h2 className="display mt-3 max-w-3xl text-4xl md:text-5xl">Her tax app cannot price the tokens she actually traded.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {SOURCES.map(([t, s, u]) => (
            <Plate key={u} className="p-5">
              <p>{t}</p>
              <a className="mono mt-3 inline-block text-xs underline underline-offset-4" href={u} target="_blank" rel="noreferrer">{s}</a>
            </Plate>
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto mt-24 max-w-6xl scroll-mt-24 px-6">
        <p className="eyebrow">How Lagan works</p>
        <h2 className="display mt-3 text-4xl md:text-5xl">Three things, in this order.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["1", "Priced at the block", "CoinGecko Wallet Trades records the executed price of your own swap at its block, for any of 51 million tokens, including the anomalous fills hidden by default. Each lot is valued by its SOL or USDC leg."],
            ["2", "Realisable, not marked", "A live exit quote tells you what you can actually book today. Dead pools are proven with CoinGecko liquidity events, and a dead token is never called sellable."],
            ["3", "Your wallet sells", "Lagan composes one atomic transaction: a memo with the SHA-256 of your lot identification, the Jupiter sale, and the account close. You sign. Lagan never holds keys."],
          ].map(([n, t, d]) => (
            <Plate key={n} className="p-6"><div className="mono text-sm text-muted">0{n}</div><h3 className="display mt-2 text-3xl">{t}</h3><p className="mt-3 text-muted">{d}</p></Plate>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-6">
        <p className="eyebrow">For your preparer</p>
        <h2 className="display mt-3 text-4xl md:text-5xl">Form 8949 lines, a tax-app CSV and a PDF, all tied to the onchain memo.</h2>
        <p className="mt-4 max-w-2xl text-muted">Short-term lines use box I and long-term lines use box L, the boxes the IRS instructions give for digital assets with no Form 1099-DA. If an export is edited, its hash no longer matches the memo.</p>
        <div className="mt-6 flex gap-3"><Link href="/proof" className="btn btn-ghost">See the proof</Link><Link href="/break" className="btn btn-ghost">Try to break it</Link></div>
      </section>

      <section className="mx-auto mt-24 max-w-3xl px-6" aria-label="Questions">
        <p className="eyebrow">Questions</p>
        {[
          ["Does Lagan tell me to sell?", "No. It shows numbers and rules. You decide, and you sign."],
          ["Does it hold my keys or funds?", "No. It builds a transaction, simulates it, refuses unsafe ones, and your wallet signs."],
          ["Is this tax advice?", "No. Take the forms to a preparer."],
        ].map(([q, a]) => <details key={q} className="hair py-4"><summary className="min-h-11 cursor-pointer font-medium">{q}</summary><p className="mt-2 text-muted">{a}</p></details>)}
      </section>

      <section className="mt-24 bg-brine text-[#eef3ee]">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-16 md:flex-row md:items-center md:justify-between">
          <h2 className="display max-w-2xl text-4xl md:text-5xl">The window closes at midnight on the 31st. <em>Look at your ledger tonight.</em></h2>
          <Link href="/app" className="btn btn-buoy">Scan my wallet</Link>
        </div>
      </section>
    </main>
  );
}
