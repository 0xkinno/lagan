"use client";
import Link from "next/link";
import Decimal from "decimal.js";
import { useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { Plate } from "./Plate";
import { SourceTag } from "./Figure";
import { useScan, type Recorded } from "@/lib/client/useScan";
import { useRecorded } from "@/lib/client/useRecorded";
import { usd, short, download } from "@/lib/client/format";
import { fmtUnits } from "@/lib/tax/us/form8949";
import { walletsMessage, verifyWallets, canonicalAnswers, answersMessage, verifyAnswers, type AnswersFile } from "@/lib/solana/auth";
import { isAddr } from "@/lib/solana/addr";

type Q = { dir: "in" | "out"; counterparty: string; n: number; usd: number; priced: boolean; first: number; last: number; mints: string[]; ref: string };
const IN_CHOICES: [string, string][] = [["own", "My own wallet"], ["work", "Payment for work"], ["gift", "A gift"], ["airdrop", "An airdrop"], ["spam", "Spam"], ["unknown", "I do not know"]];
const OUT_CHOICES: [string, string][] = [["own", "My own wallet"], ["gift", "A gift I gave"], ["payment", "A payment I made"], ["unknown", "I do not know"]];
const day = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);

export function ReviewClient({ wallet, judge }: { wallet: string; judge: boolean }) {
  const { recorded, error } = useRecorded();
  if (judge) return recorded ? <ReviewQueue wallet={recorded.wallet} recorded={recorded} /> : <main className="mx-auto max-w-3xl px-6 py-20">{error || "Loading the recorded run..."}</main>;
  return <ReviewQueue wallet={wallet} />;
}

export function ReviewQueue({ wallet, recorded }: { wallet: string; recorded?: Recorded }) {
  const s = useScan(wallet, { recorded });
  const L = s.ledger; const A = s.answers;
  const w = useWallet();
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false); const [addr, setAddr] = useState(""); const [showAll, setShowAll] = useState(false);
  const sample = !!recorded;

  const questions = useMemo<Q[]>(() => {
    if (!L) return [];
    const by = new Map<string, Q>();
    for (const r of L.reviews) {
      if ((r.kind !== "inflow" && r.kind !== "outflow") || !r.counterparty) continue;
      const k = `${r.kind}:${r.counterparty}`; const t = s.tokens[r.mint];
      const price = t?.priceUsd ? new Decimal(t.priceUsd) : null;
      const value = price && t ? price.mul(new Decimal(fmtUnits(r.units ?? 0n, t.decimals))).toNumber() : 0;
      const q = by.get(k) ?? { dir: r.kind === "inflow" ? "in" as const : "out" as const, counterparty: r.counterparty, n: 0, usd: 0, priced: false, first: r.at ?? 0, last: r.at ?? 0, mints: [], ref: r.ref };
      q.n++; q.usd += value; q.priced ||= !!price; q.first = Math.min(q.first, r.at ?? q.first); q.last = Math.max(q.last, r.at ?? q.last); if (!q.mints.includes(r.mint)) q.mints.push(r.mint);
      by.set(k, q);
    }
    return [...by.values()].sort((a, b) => b.usd - a.usd || b.n - a.n);
  }, [L, s.tokens]);
  const dust = questions.filter((q) => q.dir === "in" && (!q.priced || q.usd < 0.1));
  const real = questions.filter((q) => !dust.includes(q));
  const shown = showAll ? real : real.slice(0, 8);
  const answered = Object.entries(A.answers);
  const left = questions.length;

  async function declare() {
    setMsg("");
    if (!isAddr(addr)) return setMsg("That is not a Solana address.");
    if (A.declared.length >= 4) return setMsg("Up to 5 wallets in total, including this one.");
    if (!w.publicKey || !w.signMessage) return setMsg("Connect a wallet that can sign a message. Connect the wallet you are declaring, then press Sign.");
    if (w.publicKey.toBase58() !== addr) return setMsg(`The connected wallet is ${short(w.publicKey.toBase58())}. Switch to ${short(addr)} in your wallet and press Sign again. A wallet can only vouch for itself.`);
    setBusy(true);
    try {
      const list = [wallet, ...A.declared.map((d) => d.wallet), addr].filter((x, i, a) => a.indexOf(x) === i);
      const nonce = crypto.randomUUID(); const issuedAt = new Date().toISOString();
      const sig = bs58.encode(await w.signMessage(new TextEncoder().encode(walletsMessage(list, nonce, issuedAt))));
      if (!verifyWallets(addr, list, nonce, issuedAt, sig)) throw new Error("The signature did not verify.");
      A.update((st) => ({ ...st, declared: [...st.declared.filter((d) => d.wallet !== addr), { wallet: addr, sig, list, nonce, issuedAt }] }));
      setAddr(""); setMsg(`Declared ${short(addr)}. It will be scanned together with this wallet.`);
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }

  const build = (): Omit<AnswersFile, "savedAt"> => ({ v: 1, primary: wallet, declared: A.declared.map((d) => ({ wallet: d.wallet, sig: d.sig })), nonce: A.nonce || crypto.randomUUID(), issuedAt: A.issuedAt || new Date().toISOString(), answers: A.answers as Record<string, string> });
  async function signAnswers(remote: boolean) {
    setMsg("");
    if (!w.publicKey || !w.signMessage) return setMsg("Connect this wallet to sign your answers. It signs a message, never a transaction.");
    if (w.publicKey.toBase58() !== wallet) return setMsg(`Connect ${short(wallet)} to sign. The connected wallet is ${short(w.publicKey.toBase58())}.`);
    setBusy(true);
    try {
      const f = build(); const sig = bs58.encode(await w.signMessage(new TextEncoder().encode(answersMessage(canonicalAnswers(f)))));
      const file = { ...f, savedAt: new Date().toISOString(), sig };
      if (!verifyAnswers(file)) throw new Error("The signature did not verify.");
      A.replace({ answers: A.answers, declared: A.declared, nonce: f.nonce, issuedAt: f.issuedAt, sig, savedAt: file.savedAt });
      if (remote) { const r = await fetch("/api/answers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(file) }); const b = await r.json(); if (!r.ok) throw new Error(b.error); setMsg("Saved to this device and to your wallet address, signed."); }
      else setMsg("Signed and saved on this device.");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  const signed = !!A.sig;

  return (
    <main className="mx-auto max-w-6xl px-6 pb-12 pt-10">
      <p className="eyebrow">Review queue · only you can answer</p>
      <h1 className="h1 mt-3">Who sent these tokens?</h1>
      <p className="lede mt-4">Lagan can see that tokens arrived or left. It cannot see why. Your answers decide what goes on Form 8949. Nothing is guessed, and no answer is written by a model.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link className="btn btn-ghost" href={sample ? "/judge" : `/w/${wallet}`}>Back to the ledger</Link>
        <span className="tag tag-review">{left} {left === 1 ? "question" : "questions"} left</span>
        <span className="tag tag-none">{answered.length} answered</span>
        <span className="tag tag-observed" aria-live="polite">Form 8949 now: {L ? `${L.rows.length} lines, ${usd(L.totals.realizedYear, true)}` : "..."}</span>
        {sample ? <span className="tag tag-none">sample wallet: answers stay in this browser, unsigned</span> : null}
      </div>

      {!L && <p className="mt-8 text-muted">Reading the wallet...</p>}
      {msg && <div role="status" className="mt-6 rounded-xl border border-[var(--rule)] bg-sheet p-4 text-sm">{msg}</div>}

      {L && (
        <>
          {!sample && (
            <Plate className="mt-8 p-6">
              <p className="eyebrow">Your wallets</p>
              <h2 className="h3 mt-2">Declare the wallets that are yours</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted">Up to 5. Each one signs one plain message that lists them all. Moves between your own wallets carry the lot and its basis and are never sales.</p>
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-3"><span className="tag tag-observed">primary</span><span className="mono">{wallet}</span></li>
                {A.declared.map((d) => <li key={d.wallet} className="flex flex-wrap items-center gap-3"><span className="tag tag-observed">signed</span><span className="mono">{d.wallet}</span><button className="underline underline-offset-4" onClick={() => A.update((st) => ({ ...st, declared: st.declared.filter((x) => x.wallet !== d.wallet) }))}>Remove</button></li>)}
              </ul>
              <div className="mt-4 flex flex-wrap gap-3">
                <input aria-label="Another wallet address" value={addr} onChange={(e) => setAddr(e.target.value.trim())} placeholder="Another wallet you own" className="mono min-h-11 min-w-[18rem] flex-1 rounded-xl border border-[var(--rule)] bg-white px-4 text-sm" />
                <button className="btn btn-ghost" disabled={busy || !addr} onClick={declare}>Sign from that wallet</button>
              </div>
            </Plate>
          )}

          <h2 className="h2 mt-12">Questions <span className="mono text-base text-muted">({real.length}{dust.length ? `, plus ${dust.length} small senders below` : ""})</span></h2>
          {real.length === 0 && dust.length === 0 && <p className="mt-3 text-muted">Nothing is waiting for you. Every transfer is a trade, a move between your wallets, or answered.</p>}
          <div className="mt-5 grid gap-4">
            {shown.map((q) => <QCard key={q.dir + q.counterparty} q={q} tokens={s.tokens} onAnswer={(v) => { A.setAnswer(`${q.dir}:${q.counterparty}`, v); if (v === "own" && !sample) { setAddr(q.counterparty); setMsg("Now connect that wallet and press Sign from that wallet, so it vouches for itself."); } }} />)}
          </div>
          {real.length > shown.length && <button className="btn btn-ghost mt-4" onClick={() => setShowAll(true)}>Show the other {real.length - shown.length}</button>}

          {dust.length > 0 && (
            <Plate className="mt-6 p-6">
              <p className="eyebrow">Dust and unpriced tokens</p>
              <h3 className="h3 mt-2">{dust.length} senders, each under $0.10 or with no price</h3>
              <p className="mt-2 max-w-2xl text-sm text-muted">These are almost always unsolicited tokens. One confirm marks all of them as spam. Spam is left out of the ledger and listed on the export.</p>
              <button className="btn btn-buoy mt-4" onClick={() => A.setMany(dust.map((q) => `in:${q.counterparty}`), "spam")}>Mark all {dust.length} as spam</button>
            </Plate>
          )}

          {answered.length > 0 && (
            <>
              <h2 className="h2 mt-12">Answered <span className="mono text-base text-muted">({answered.length})</span></h2>
              <div tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens" className="tbl-wrap mt-5"><table className="tbl">
                <thead><tr><th>Direction</th><th>Counterparty</th><th>Your answer</th><th /></tr></thead>
                <tbody>{answered.slice(0, 50).map(([k, v]) => <tr key={k}><td>{k.startsWith("in:") ? "Arrived from" : "Left to"}</td><td className="mono text-xs">{k.slice(k.indexOf(":") + 1)}</td><td><span className="tag tag-none">{v}</span></td><td className="text-right"><button className="underline underline-offset-4" onClick={() => A.setAnswer(k, null)}>Change</button></td></tr>)}</tbody>
              </table></div>
            </>
          )}

          <Plate className="mt-12 p-6">
            <p className="eyebrow">Your signed answers</p>
            <h2 className="h3 mt-2">{signed ? "Signed" : "Not signed yet"}</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted">The answers are saved as one JSON file, signed by this wallet with a plain message. A preparer can verify it. The file goes in your export. Your Form 8949 lines exclude anything unanswered.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              {!sample && <button className="btn btn-buoy" disabled={busy} onClick={() => signAnswers(false)}>Sign and save on this device</button>}
              {!sample && <button className="btn btn-ghost" disabled={busy} onClick={() => signAnswers(true)}>Save to this device and my wallet</button>}
              <button className="btn btn-ghost" onClick={() => download(`lagan-answers-${wallet.slice(0, 6)}.json`, JSON.stringify({ ...build(), sig: A.sig ?? null, savedAt: A.savedAt ?? null }, null, 2), "application/json")}>Download answers file</button>
            </div>
          </Plate>
          <p className="mt-6 text-xs text-muted">Value is today&apos;s price from CoinGecko token data, <SourceTag state="OBSERVED" at={s.retrievedAt} />. The block-time price is fetched only for the answers that need it.</p>
        </>
      )}
    </main>
  );
}

function QCard({ q, tokens, onAnswer }: { q: Q; tokens: Record<string, { symbol: string | null }>; onAnswer: (v: string) => void }) {
  const choices = q.dir === "in" ? IN_CHOICES : OUT_CHOICES;
  return (
    <Plate className="p-5">
      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="eyebrow">{q.dir === "in" ? "Tokens arrived from" : "Tokens left to"}</p>
          <p className="mono mt-1 break-all text-sm">{q.counterparty}</p>
          <p className="mt-3 text-sm text-muted">{q.n} {q.n === 1 ? "transfer" : "transfers"} · {q.priced ? `${usd(q.usd)} at today's price` : "no price"} · {day(q.first)}{q.last !== q.first ? ` to ${day(q.last)}` : ""} · {q.mints.slice(0, 4).map((m) => tokens[m]?.symbol ?? short(m)).join(", ")}</p>
          <p className="mt-2 text-sm"><a className="underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://solscan.io/account/${q.counterparty}`}>Address on Solscan</a> · <a className="underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${q.ref}`}>A transaction</a></p>
        </div>
        <div className="flex flex-wrap content-start gap-2" role="group" aria-label={`Answer for ${q.counterparty}`}>
          {choices.map(([v, label]) => <button key={v} onClick={() => onAnswer(v)} className="min-h-11 rounded-full border border-[var(--rule)] bg-white px-4 text-sm transition hover:border-ink hover:bg-buoy/30">{label}</button>)}
        </div>
      </div>
    </Plate>
  );
}
