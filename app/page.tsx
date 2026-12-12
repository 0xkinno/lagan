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
    <main className="landing">
      <section className="relative overflow-hidden">
        <div className="hero-scene" aria-hidden><LaganSvg className="h-full" /></div>
        <div className="relative z-10 mx-auto max-w-6xl px-6 pb-24 pt-20 md:pb-32 md:pt-28">
          <div className="max-w-[34rem] reveal">
            <p className="eyebrow">Tax year 2026 · closes in <Countdown /></p>
            <h1 className="h1 mt-5">Throw the dead weight overboard. <em>Keep the loss on the record.</em></h1>
            <p className="lede mt-6">
              Lagan prices every long-tail Solana token you traded at the block it moved, using CoinGecko Wallet Trades. Your wallet then sells the losses you pick, with the lot named in the same transaction, and you take the Form 8949 lines to your preparer.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/demo" className="btn btn-buoy">Try the demo</Link>
              <Link href="/app" className="btn btn-ghost">Scan my wallet</Link>
              <Link href="/judges" className="btn btn-ghost">For judges: 30 seconds</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto -mt-10 max-w-6xl px-6" aria-label="Measured proof">
        <div className="relative z-10 grid gap-6 rounded-2xl border border-[var(--rule)] bg-sheet p-6 shadow-[var(--shadow-2)] md:grid-cols-3 md:divide-x md:divide-[var(--rule)]">
          {[["Wallets audited", fact(f, "audit.wallets")], ["Disposals reconciled", fact(f, "audit.disposals")], ["Mainnet harvests confirmed", fact(f, "harvests.confirmed")]].map(([l, v]) => (
            <div key={l} className="md:pl-6 first:md:pl-0"><div className="eyebrow">{l}</div><div className="mono mt-1 text-2xl md:text-3xl">{v}</div></div>
          ))}
        </div>
      </section>

      <section className="mx-auto section max-w-6xl px-6">
        <p className="eyebrow">The 31 December problem</p>
        <h2 className="h2 mt-3 max-w-3xl">Her tax app cannot price the tokens she actually traded.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {SOURCES.map(([t, s, u]) => (
            <Plate key={u} className="p-5">
              <p>{t}</p>
              <a className="mono mt-3 inline-block text-xs underline underline-offset-4" href={u} target="_blank" rel="noreferrer">{s}</a>
            </Plate>
          ))}
        </div>
      </section>

      <div className="waterline mx-6" aria-hidden />

      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-6 section">
        <p className="eyebrow">How Lagan works</p>
        <h2 className="h2 mt-3">Three things, in this order.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["1", "Priced at the block", "CoinGecko Wallet Trades records the executed price of your own swap at its block, for any of 51 million tokens, including the anomalous fills hidden by default. Each lot is valued by its SOL or USDC leg."],
            ["2", "Realisable, not marked", "A live exit quote tells you what you can actually book today. Dead pools are proven with CoinGecko liquidity events, and a dead token is never called sellable."],
            ["3", "Your wallet sells", "Lagan composes one atomic transaction: a memo with the SHA-256 of your lot identification, the Jupiter sale, and the account close. You sign. Lagan never holds keys."],
          ].map(([n, t, d]) => (
            <Plate key={n} className="p-6"><div className="mono text-sm text-muted">0{n}</div><h3 className="h3 mt-3">{t}</h3><p className="mt-3 text-muted">{d}</p></Plate>
          ))}
        </div>
      </section>

      <section className="mx-auto section max-w-6xl px-6">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_1.05fr]">
          <div>
            <p className="eyebrow">For your preparer</p>
            <h2 className="h2 mt-3">Form 8949 lines, a tax-app CSV and a PDF, tied to the onchain memo.</h2>
            <p className="lede mt-4">Short-term lines use box I and long-term lines use box L, the boxes the IRS instructions give for digital assets with no Form 1099-DA. If an export is edited, its hash no longer matches the memo.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link href="/demo" className="btn btn-buoy">Download a sample</Link><Link href="/proof" className="btn btn-ghost">See the proof</Link></div>
          </div>
          <Plate className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-[var(--rule)] bg-[#f1efe7] px-5 py-3"><span className="eyebrow">Form 8949 worksheet</span><span className="tag tag-observed">box I · box L</span></div>
            <ul className="divide-y divide-[var(--rule)] text-sm">
              {[["(a)", "Description", "Units and symbol, with the mint"], ["(b)", "Date acquired", "From the lot, in your time zone"], ["(c)", "Date sold", "From the block time"], ["(d)", "Proceeds", "SOL or USDC leg at the block"], ["(e)", "Cost basis", "The lot you named, never zero-filled"], ["(h)", "Gain or loss", "Rounded half-up to cents, on the form only"]].map(([k, t, d]) => (
                <li key={k} className="grid grid-cols-[3rem_9rem_1fr] items-center gap-3 px-5 py-3"><span className="mono text-xs text-muted">{k}</span><span className="font-medium">{t}</span><span className="text-muted">{d}</span></li>
              ))}
            </ul>
          </Plate>
        </div>
      </section>

      <div className="waterline mx-6" aria-hidden />

      <section className="mx-auto section max-w-6xl px-6" aria-label="Questions">
        <p className="eyebrow">Questions</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["Does Lagan tell me to sell?", "No. It shows numbers and rules. You decide, and you sign."],
            ["Does it hold my keys or funds?", "No. It builds a transaction, simulates it, refuses unsafe ones, and your wallet signs."],
            ["Is this tax advice?", "No. Take the forms to a preparer."],
          ].map(([q, a]) => <Plate key={q} className="p-6"><h3 className="h3">{q}</h3><p className="mt-3 text-muted">{a}</p></Plate>)}
        </div>
      </section>

      <section className="mt-6 bg-brine text-[#eef3ee]">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-16 md:flex-row md:items-center md:justify-between">
          <h2 className="display max-w-2xl text-4xl md:text-5xl">The window closes at midnight on the 31st. <em>Look at your ledger tonight.</em></h2>
          <Link href="/app" className="btn btn-buoy">Scan my wallet</Link>
        </div>
      </section>
    </main>
  );
}
