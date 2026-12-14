import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { MissesTable, type Miss } from "@/components/MissesTable";
import { Plate } from "@/components/Plate";

export const metadata = { title: "Proof | Lagan", description: "Seven questions written before the run, every miss listed by trade id, and the mainnet harvests with who signed them.", openGraph: { title: "Proof | Lagan", description: "Seven questions written before the run, every miss listed by trade id, and the mainnet harvests with who signed them." } };

type Summary = Record<string, number | string>;
function latest<T>(prefix: string): { name: string; data: T } | null {
  const dir = path.join(process.cwd(), "proof", "runs");
  if (!existsSync(dir)) return null;
  const f = readdirSync(dir).filter((x) => x.startsWith(prefix) && x.endsWith(".json")).sort().pop();
  return f ? { name: f, data: JSON.parse(readFileSync(path.join(dir, f), "utf8")) as T } : null;
}
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "n/a");
const ratio = (a: number, b: number) => (b ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
type H = { signer?: string; signature?: string; sym?: string; mint: string; method?: string; status: string; bytes?: number; computeUnits?: number; instructions?: number; memo?: string };

function Bar({ v }: { v: number }) {
  return <span aria-hidden className="block h-1.5 w-full overflow-hidden rounded-full bg-black/10"><span className="block h-full rounded-full" style={{ width: `${v}%`, background: "linear-gradient(90deg, var(--brine), var(--buoy))" }} /></span>;
}

type Spec = { signature: string; tamperTest: { memoReadFromMainnet: string; recordHash: string; editedField: string; editedHash: string } };
function specRecord(): Spec | null {
  try {
    const dir = path.join(process.cwd(), "proof/runs");
    const f = readdirSync(dir).filter((x) => x.startsWith("identification-")).sort().pop();
    const d = f ? JSON.parse(readFileSync(path.join(dir, f), "utf8")) : null;
    return d?.tamperTest ? d : null;
  } catch { return null; }
}

export default function Proof() {
  const spec = specRecord();
  const audit = latest<{ generatedAt: string; planRegistered: string; walletSetSha256: string; summary: Summary; misses: Miss[] }>("audit-20");
  const harvests = latest<{ generatedAt?: string; harvests: H[]; refusals?: { sym: string; code: string; reason: string }[] }>("harvests-");
  const q7 = latest<{ generatedAt: string; summary: Summary; diffs: { wallet: string; mint: string; symbol: string | null; ledger: string; chain: string }[] }>("audit-q7-");
  const s = audit?.data.summary;
  const n = (k: string) => Number(s?.[k] ?? 0);
  const q1Hop = (audit?.data.misses ?? []).filter((m) => m.q === "Q1" && /^onchain delta 0 vs/.test(m.reason)).length;
  const q1Real = n("q1Checked") - n("q1Match") - q1Hop;
  const confirmed = (harvests?.data.harvests ?? []).filter((h) => h.status === "confirmed");
  const cards: [string, string, string][] = s ? [
    [String(n("wallets")), "wallets audited", "picked by a written rule"],
    [n("tradesTotal").toLocaleString("en-US"), "trades read", `${n("cgCalls").toLocaleString("en-US")} CoinGecko calls`],
    [n("disposals2026").toLocaleString("en-US"), "disposals in 2026", `${n("longTailDisposals")} in long-tail tokens`],
    [String(confirmed.length), "mainnet harvests", "confirmed and read back"],
  ] : [];
  const rows: { q: string; what: string; big: string; of: string; bar: number | null; detail: string; tone: "ok" | "note" }[] = s ? [
    { q: "Q1", what: "Token amount matches the wallet's own onchain balance change", big: `${n("q1Match")}`, of: `of ${n("q1Checked")} exact`, bar: ratio(n("q1Match"), n("q1Checked")), detail: `${q1Hop} legs are route intermediates the wallet never held (net change 0). ${q1Real} real amount differences.`, tone: "note" },
    { q: "Q2", what: "Trade price sits inside the pool's one-minute candle, widened by 3%", big: pct(n("q2Inside"), n("q2Checked")), of: `${n("q2Inside")} of ${n("q2Checked")}`, bar: ratio(n("q2Inside"), n("q2Checked")), detail: `${n("q2NoCandle")} trades had no candle and are not counted.`, tone: "ok" },
    { q: "Q3", what: "Our realized PnL per token against CoinGecko Wallet PnL", big: pct(n("q3Within1"), n("q3Tokens")), of: `${n("q3Within1")} of ${n("q3Tokens")} within 1%`, bar: ratio(n("q3Within1"), n("q3Tokens")), detail: `${n("q3Within5")} within 5%. Every token outside is listed below.`, tone: "ok" },
    { q: "Q4", what: "A pricer that knows only listed coins", big: `$${s.lossUnrecordedUsd}`, of: `of $${s.lossTotalUsd} in losses`, bar: ratio(Number(s.lossUnrecordedUsd), Number(s.lossTotalUsd)), detail: "Losses a listed-coins-only pricer leaves unrecorded. Lagan prices them from pool trades.", tone: "note" },
    { q: "Q5", what: "Dropping anomalous trades", big: String(n("anomalousTrades")), of: "anomalous trades", bar: null, detail: `Dropping them moves realized PnL by $${s.realizedDeltaUsd}.`, tone: "note" },
    ...(q7 ? [{ q: "Q7", what: "Ledger held units against CoinGecko Wallet Balances", big: pct(Number(q7.data.summary.exact), Number(q7.data.summary.pairs)), of: `${q7.data.summary.exact} of ${q7.data.summary.pairs} token holdings exact`, bar: ratio(Number(q7.data.summary.exact), Number(q7.data.summary.pairs)), detail: `Added after the first run, committed before it ran (proof/plan-addendum.json). Where they differ, several tokens are off by about 1%, the size of a token transfer fee, and Wallet Transfers history starts only about two weeks back. Every difference is listed in the run file.`, tone: "note" as const }] : []),
    { q: "Q6", what: "Error directions", big: String(q1Real + (n("q2Checked") - n("q2Inside"))), of: "wrongly priced", bar: null, detail: `Q1 differences plus Q2 outside the candle. ${n("wronglyRefused")} trades wrongly refused.`, tone: "ok" },
  ] : [];
  return (
    <main className="mx-auto max-w-6xl px-6 pb-14 pt-12">
      <p className="eyebrow">Proof</p>
      <h1 className="h1 mt-3 max-w-4xl">Numbers we committed to <em>before</em> we ran them.</h1>
      <p className="lede mt-5">The questions, the wallet rule and the thresholds were written to <code>proof/plan.json</code> and committed first. The wallet set was then picked by that rule, not by hand. Every miss is listed by trade id.</p>
      {audit && s ? (
        <>
          <div className="mt-9 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {cards.map(([big, label, sub]) => (
              <Plate key={label} className="p-5"><div className="mono text-3xl md:text-4xl">{big}</div><div className="mt-1 font-semibold">{label}</div><div className="mt-0.5 text-sm text-muted">{sub}</div></Plate>
            ))}
          </div>
          <p className="mono mt-4 break-all text-xs text-muted">Run {audit.name} · generated {audit.data.generatedAt?.replace("T", ", ").slice(0, 17)} UTC · wallet set sha256 {audit.data.walletSetSha256}</p>

          <h2 className="h2 mt-14">{q7 ? "The seven questions" : "The six questions"}</h2>
          <div tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens" className="tbl-wrap mt-5">
            <table className="tbl proof-tbl">
              <caption className="sr-only">Audit results by question</caption>
              <thead><tr><th style={{ width: 56 }}>Q</th><th>What we checked</th><th style={{ width: 230 }}>Result</th><th>Reading</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.q}>
                  <td className="mono align-top">{r.q}</td>
                  <td className="align-top" style={{ maxWidth: 320 }}>{r.what}</td>
                  <td className="align-top"><div className="mono text-2xl leading-none">{r.big}</div><div className="mt-1 text-xs text-muted">{r.of}</div>{r.bar !== null ? <div className="mt-2"><Bar v={r.bar} /></div> : null}</td>
                  <td className="align-top text-muted">{r.detail}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>

          <h2 className="h2 mt-14">Misses <span className="mono text-base text-muted">({audit.data.misses.length})</span></h2>
          <p className="mt-3 max-w-2xl text-muted">We list what did not match instead of hiding it. Route intermediates are legs of a multi-hop swap where the wallet held nothing in between.</p>
          <div className="mt-5">{audit.data.misses.length === 0 ? <p className="text-muted">None recorded in this run.</p> : <MissesTable misses={audit.data.misses} />}</div>
        </>
      ) : <p className="mt-8 rounded-xl border border-[var(--rule)] bg-sheet p-5">The audit has not been published yet.</p>}

      <h2 className="h2 mt-14">Mainnet harvests</h2>
      <p className="mt-3 max-w-2xl text-muted">Each row is a real transaction. The memo was read back from the chain and carries the method and a hash of the record.</p>
      {confirmed.length ? (["browser", "script"] as const).map((g) => {
        const rows = confirmed.filter((h) => (h.signer ?? "script") === g);
        return (
          <div key={g} className="mt-6">
            <h3 className="h3">{g === "browser" ? "Signed in a browser wallet through the live site" : "Signed by the test script's key"}</h3>
            <p className="mt-1 text-sm text-muted">{g === "browser" ? "A person connected a wallet on the deployed site and signed in the wallet. This is the real flow." : "Staged buy, then sale, to prove the mechanics. Not real losses."}</p>
            {rows.length ? (
              <div tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens" className="tbl-wrap mt-3"><table className="tbl">
                <caption className="sr-only">{g === "browser" ? "Harvests signed in a browser wallet" : "Harvests signed by the test script"}</caption>
                <thead><tr><th>Token</th><th>Method</th><th>Signature</th><th className="num">Bytes of 1232</th><th className="num">Instructions</th><th className="num">Compute units</th></tr></thead>
                <tbody>{rows.map((h) => (
                  <tr key={h.signature}>
                    <td className="font-semibold">{h.sym}</td>
                    <td><span className="tag tag-observed">{h.method ?? "FIFO"}</span></td>
                    <td className="mono text-xs"><a className="underline" href={`https://solscan.io/tx/${h.signature}`} target="_blank" rel="noreferrer">{h.signature?.slice(0, 10)}...{h.signature?.slice(-6)}</a></td>
                    <td className="num">{h.bytes}</td><td className="num">{h.instructions}</td><td className="num">{h.computeUnits?.toLocaleString("en-US")}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <p className="mt-3 text-sm text-muted">None yet.</p>}
          </div>
        );
      }) : <p className="mt-4 text-muted">None confirmed yet. Live refusals by the simulation guard are on <Link className="underline" href="/break">the break page</Link>.</p>}

      {spec ? (
        <Plate className="mt-8 p-6">
          <p className="eyebrow">Specific identification, tamper test</p>
          <h3 className="h3 mt-2">An edited record no longer matches the memo on mainnet</h3>
          <p className="mt-2 max-w-3xl text-sm text-muted">The sale chose its lots by highest cost first and wrote a hash of that record into the memo. The memo below was read back from the chain. Changing one field of the record changes the hash.</p>
          <dl className="mt-4 grid gap-3 text-sm md:grid-cols-[10rem_1fr]">
            <dt className="text-muted">Memo on mainnet</dt><dd className="mono break-all text-xs">{spec.tamperTest.memoReadFromMainnet}</dd>
            <dt className="text-muted">Record as exported</dt><dd className="mono break-all text-xs">{spec.tamperTest.recordHash} <span className="tag tag-observed ml-2">matches</span></dd>
            <dt className="text-muted">Record with {spec.tamperTest.editedField}</dt><dd className="mono break-all text-xs">{spec.tamperTest.editedHash} <span className="tag tag-review ml-2">does not match</span></dd>
          </dl>
          <p className="mt-4 text-sm"><a className="underline" href={`https://solscan.io/tx/${spec.signature}`} target="_blank" rel="noreferrer">Transaction on Solscan</a> <span className="text-muted">and the record is in proof/runs/identification-{spec.signature.slice(0, 8)}.json</span></p>
        </Plate>
      ) : null}

      {harvests?.data.refusals?.length ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Plate className="p-6">
            <p className="eyebrow">A deliberate refusal</p>
            <ul className="mt-3 space-y-3 text-sm">{harvests.data.refusals.map((r) => <li key={r.code}><span className="tag tag-review">{r.code}</span><p className="mt-2 text-muted">{r.sym}: {r.reason}</p></li>)}</ul>
          </Plate>
          {harvests.data.harvests.some((h) => h.status === "refused") ? (
            <Plate className="p-6"><p className="eyebrow">Stopped before signing</p><p className="mt-3 text-sm text-muted">Earlier attempts in the same run file marked refused were stopped by the guard before anything was sent. Two defects were found that way and fixed: a wrong Token-2022 program id and a closed account read as still open.</p></Plate>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
