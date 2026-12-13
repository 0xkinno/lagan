"use client";
import Link from "next/link";
import Decimal from "decimal.js";
import { useMemo, useState } from "react";
import { VersionedTransaction } from "@solana/web3.js";
import { useWallet } from "@solana/wallet-adapter-react";
import { Plate } from "./Plate";
import { SourceTag } from "./Figure";
import { useScan, type Recorded } from "@/lib/client/useScan";
import { planSale, identificationRecord, type PlanMethod } from "@/lib/ledger/plan";
import { identificationHash, canonical } from "@/lib/solana/memo";
import { usd, short, qty, download } from "@/lib/client/format";

type Built = { ok: true; tx: string; bytes: number; ixCount: number; units: number; computeLimit: number; usdcOutQuote: string; minOut: string; usdcSimulated: string; priceImpactPct: string; route: string[]; sold: string; balance: string; closes: boolean; closeSkipReason?: string; rentReclaimedLamports: string; memo: string; programs: string[]; at: string }
  | { ok: false; refused: boolean; code?: string; reason?: string; error?: string; at: string };
type Confirm = { status: string; usdcReceivedRaw?: string; soldRaw?: string; feeLamports?: number; slot?: number; solDeltaLamports?: string | null; computeUnits?: number | null; err?: unknown };

const PROGRAM_NAMES: Record<string, string> = {
  ComputeBudget111111111111111111111111111111: "Compute Budget", MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr: "Memo", JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4: "Jupiter",
  ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL: "Associated Token", TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: "SPL Token", "11111111111111111111111111111111": "System",
};

export function HarvestView({ wallet, recorded, mint: initialMint }: { wallet: string; recorded?: Recorded; mint?: string }) {
  const s = useScan(wallet, { recorded });
  const { publicKey, signTransaction } = useWallet();
  const L = s.ledger;
  const losers = useMemo(() => L?.positions.filter((p) => p.heldUnits > 0n && p.markedLoss?.gt(0)) ?? [], [L]);
  const [mint, setMint] = useState(initialMint ?? "");
  const [method, setMethod] = useState<PlanMethod>("FIFO");
  const [built, setBuilt] = useState<Built | null>(null);
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState(""); const [conf, setConf] = useState<Confirm | null>(null); const [stage, setStage] = useState<"idle" | "waiting" | "sending" | "confirming" | "confirmed" | "failed">("idle");
  const pos = losers.find((p) => p.mint === (mint || losers[0]?.mint));
  const q = pos ? s.quotes[pos.mint] : undefined;
  const nowSec = Math.floor(Date.now() / 1000);
  const proceeds = q?.routable && q.outUsdc ? new Decimal(q.outUsdc).div(1e6) : null;
  const plans = useMemo(() => (pos && proceeds ? (["FIFO", "HIFO"] as const).map((m) => planSale(pos.lots, wallet, pos.mint, pos.heldUnits, proceeds, nowSec, m)) : null), [pos, proceeds, wallet, nowSec]);
  const plan = plans?.find((p) => p.method === method);
  const rc = pos ? s.recon?.[pos.mint] : undefined;
  const specidBlocked = plan?.legalMethod === "SPECID" && !!rc && !rc.match;
  const isOwner = !!publicKey && publicKey.toBase58() === wallet && !recorded;

  const [rh, setRh] = useState<{ sym: string; signature: string; bytes: number; instructions: number; computeUnits: number; memo: string; closesAccount: boolean; usdcQuote: string; minOut: string; at: string } | null>(null);
  async function compose(tamper = "none") {
    if (!pos || !plan) return;
    if (recorded) { setBusy(true); setRh(await fetch("/recorded/harvest.json").then((x) => x.json())); setBusy(false); return; }
    setBusy(true); setBuilt(null); setStage("idle");
    const rec = identificationRecord(plan, wallet, pos.mint, pos.lots, new Date());
    const idHash = await identificationHash(rec);
    const r = await fetch("/api/harvest/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner: wallet, mint: pos.mint, method: plan.legalMethod, idHash, tamper }) });
    const b = (await r.json()) as Built; setBuilt(b); setBusy(false);
    (window as unknown as { __rec?: unknown }).__rec = { rec, idHash };
  }
  function exportRecord() {
    if (!plan || !pos) return; const rec = identificationRecord(plan, wallet, pos.mint, pos.lots, new Date());
    void identificationHash(rec).then((h) => download(`lagan-identification-${pos.symbol}.json`, canonical({ record: rec, sha256: h, note: "Recompute the SHA-256 of the canonical record. It must equal the hash in the onchain memo." }), "application/json"));
  }
  async function signAndSend() {
    if (!built || !built.ok || !signTransaction) return;
    try {
      setStage("waiting");
      const tx = VersionedTransaction.deserialize(Buffer.from(built.tx, "base64"));
      const signed = await signTransaction(tx);
      setStage("sending");
      const r = await fetch("/api/harvest/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ signed: Buffer.from(signed.serialize()).toString("base64") }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      setSig(j.signature); setStage("confirming");
      for (let i = 0; i < 45; i++) {
        await new Promise((x) => setTimeout(x, 2000));
        const c = (await (await fetch(`/api/harvest/confirm?sig=${j.signature}&owner=${wallet}&mint=${pos!.mint}`)).json()) as Confirm;
        setConf(c);
        if (c.status === "failed") { setStage("failed"); return; }
        if (c.status === "confirmed" || c.status === "finalized") { setStage("confirmed"); return; }
      }
      setStage("failed");
    } catch (e) { setStage("failed"); setBuilt({ ok: false, refused: false, error: (e as Error).message, at: new Date().toISOString() }); }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 pb-8 pt-10">
      <p className="eyebrow">Harvest planner · {recorded ? "simulation only, sample wallet" : "you sign, Lagan never does"}</p>
      <h1 className="h1 mt-2">Pick the loss. <em>Name the lot.</em></h1>
      <p className="mt-3 max-w-3xl text-muted">One atomic transaction: an identification memo with your wallet as signer, the Jupiter sale into USDC, and the account close. The memo cannot be later than the sale, because it is the sale. Every transaction is simulated and balance checked before your wallet sees it.</p>
      {!L && <p className="mt-8 text-muted">Loading the ledger...</p>}
      {L && losers.length === 0 && <Plate className="mt-8 p-6">No open lots with a marked loss in the scanned history. <Link className="underline" href={`/w/${wallet}`}>Back to the ledger</Link></Plate>}
      {L && losers.length > 0 && pos && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <Plate className="p-6">
            <label htmlFor="tok" className="eyebrow">Token to sell (full balance)</label>
            <select id="tok" className="mt-2 min-h-12 w-full rounded-lg border border-[var(--rule)] bg-paper px-3" value={pos.mint} onChange={(e) => { setMint(e.target.value); setBuilt(null); }}>
              {losers.map((p) => <option key={p.mint} value={p.mint}>{p.symbol} · basis {usd(p.heldBasis)} · marked loss {usd(p.markedLoss)}</option>)}
            </select>
            <div className="mono mt-3 text-sm text-muted">{qty(pos.heldUnits, pos.decimals)} {pos.symbol} · {pos.lots.length} {pos.lots.length === 1 ? "lot" : "lots"}</div>
            <fieldset className="mt-5">
              <legend className="eyebrow">Lot method</legend>
              <div className="mt-2 flex gap-2">
                {(["FIFO", "HIFO"] as const).map((m) => <button key={m} aria-pressed={method === m} onClick={() => { setMethod(m); setBuilt(null); }} className={`btn !min-h-11 ${method === m ? "btn-buoy" : "btn-ghost"}`}>{m === "FIFO" ? "FIFO (default)" : "HIFO (specific ID)"}</button>)}
              </div>
            </fieldset>
            <div className="mt-5">
              <div className="eyebrow">Exit quote</div>
              {proceeds ? <div className="mono mt-1 text-2xl">{usd(proceeds)} <span className="text-xs text-muted">USDC after price impact</span></div> : <div className="mt-1 text-rust">{q && !q.routable ? "No route today. This token cannot be sold." : "Waiting for a live quote..."}</div>}
              {q && <div className="mt-1"><SourceTag state="OBSERVED" at={q.at} by="Jupiter" /></div>}
            </div>
            {plans && (
              <table className="mt-5 w-full text-sm">
                <thead className="eyebrow"><tr><th className="py-2 text-left font-normal">Method</th><th className="text-right font-normal">Basis</th><th className="text-right font-normal">Gain or loss</th></tr></thead>
                <tbody>{plans.map((p) => <tr key={p.method} className="hair"><td className="py-2">{p.method}</td><td className="mono text-right">{usd(p.basis)}</td><td className={`mono text-right ${p.gainLoss.isNegative() ? "text-rust" : ""}`}>{usd(p.gainLoss, true)}</td></tr>)}</tbody>
              </table>
            )}
            {plans && <p className="mt-3 text-sm">Difference between the two: <span className="mono font-semibold">{usd(plans[1].gainLoss.sub(plans[0].gainLoss).abs())}</span> of reported {plans[1].gainLoss.lt(plans[0].gainLoss) ? "loss, in favour of HIFO" : "loss, in favour of FIFO"}. Lagan shows numbers, not advice.</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              {specidBlocked && <p role="alert" className="basis-full rounded-xl border border-rust p-3 text-sm text-rust">A specific identification names exact lots, so the ledger must match the wallet first. This token differs by {rc ? (rc.diff < 0n ? -rc.diff : rc.diff).toString() : ""} smallest units. Open the position to see why, or use FIFO.</p>}
              <button className="btn btn-buoy" disabled={!plan || busy || specidBlocked} onClick={() => compose()}>{busy ? "Composing and simulating..." : "Compose and simulate"}</button>
              <button className="btn btn-ghost" disabled={!plan} onClick={exportRecord}>Export identification record</button>
            </div>
          </Plate>

          <Plate className="p-6" as="section">
            <h2 className="h3 ">The composed transaction</h2>
            {rh && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-2"><span className="tag tag-observed">Recorded mainnet harvest</span><span className="tag tag-none">Guard passed</span></div>
                <p className="mt-3 text-sm text-muted">The sample wallet holds none of this token today, so this card replays our own confirmed harvest of {rh.sym}, built by the same code.</p>
                <table className="mono mt-4 w-full text-sm"><tbody>
                  {[["Instructions", String(rh.instructions)], ["Size", `${rh.bytes} of 1,232 bytes`], ["Compute units", rh.computeUnits.toLocaleString()], ["Account close", rh.closesAccount ? "yes" : "no"], ["Minimum accepted", usd(new Decimal(rh.minOut).div(1e6))]].map(([k, v]) => <tr key={k} className="hair"><td className="py-2 text-muted">{k}</td><td className="text-right">{v}</td></tr>)}
                </tbody></table>
                <div className="mt-3 break-all rounded-lg bg-paper p-3 text-xs"><div className="eyebrow">Memo (identification hash)</div><span className="mono">{rh.memo}</span></div>
                <a className="btn btn-ghost mt-4" href={`https://solscan.io/tx/${rh.signature}`} target="_blank" rel="noreferrer">Open the transaction on Solscan</a>
              </div>
            )}
            {!built && !rh && <p className="mt-3 text-muted">Nothing composed yet. Pick a token and a method, then compose.</p>}
            {built && !built.ok && (
              <div role="alert" className="mt-4 rounded-lg border border-rust p-4">
                <div className="tag tag-review">{built.refused ? "Refused by the guard" : "Could not build"}</div>
                <p className="mt-2 font-medium text-rust">{built.refused ? built.code : "Error"}</p>
                <p className="mt-1 text-sm">{built.reason ?? built.error}</p>
                <p className="mt-2 text-xs text-muted">No transaction was returned, so your wallet never saw it.</p>
              </div>
            )}
            {built && built.ok && (
              <>
                <div className="mt-3 flex flex-wrap gap-2"><span className="tag tag-observed">Simulated on mainnet</span><span className="tag tag-none">Guard passed</span></div>
                <table className="mono mt-4 w-full text-sm"><tbody>
                  {[["Instructions", String(built.ixCount)], ["Size", `${built.bytes} of 1,232 bytes`], ["Compute units", `${built.units.toLocaleString()} used, limit ${built.computeLimit.toLocaleString()}`],
                    ["Route", built.route.join(" > ")], ["Sells", `${built.sold} of ${built.balance} raw units`], ["USDC simulated", usd(new Decimal(built.usdcSimulated).div(1e6))], ["Minimum accepted", usd(new Decimal(built.minOut).div(1e6))],
                    ["Price impact", `${new Decimal(built.priceImpactPct || 0).mul(100).toFixed(3)}%`], ["Account close", built.closes ? `yes, reclaims about ${(Number(built.rentReclaimedLamports) / 1e9).toFixed(5)} SOL` : "no"]].map(([k, v]) => <tr key={k} className="hair"><td className="py-2 text-muted">{k}</td><td className="py-2 text-right">{v}</td></tr>)}
                </tbody></table>
                {built.closeSkipReason && <p className="mt-2 text-sm text-rust">{built.closeSkipReason}</p>}
                <div className="mt-3 break-all rounded-lg bg-paper p-3 text-xs"><div className="eyebrow">Memo (identification hash)</div><span className="mono">{built.memo}</span></div>
                <div className="mt-3 text-xs text-muted">Programs: {built.programs.map((p) => PROGRAM_NAMES[p] ?? short(p)).join(", ")}</div>
                <div className="mt-5">
                  {recorded && <p className="text-sm text-muted">Sample wallet: simulation only. Connect your own wallet and scan it to sign a real harvest.</p>}
                  {!recorded && !isOwner && <p className="text-sm text-muted">Connect the wallet {short(wallet)} to sign. Lagan never signs for you.</p>}
                  {isOwner && stage === "idle" && <button className="btn btn-buoy" onClick={signAndSend}>Sign with my wallet</button>}
                  {stage === "waiting" && <p className="text-sm" role="status">Waiting for your signature in the wallet...</p>}
                  {stage === "sending" && <p className="text-sm" role="status">Sending the signed transaction...</p>}
                  {stage === "confirming" && <p className="text-sm" role="status">Confirming on mainnet {sig && <span className="mono">{short(sig)}</span>}</p>}
                  {stage === "failed" && <p className="text-sm text-rust" role="alert">The transaction did not confirm. Nothing was sold.</p>}
                </div>
              </>
            )}
            {stage === "confirmed" && conf && (
              <div className="mt-4 rounded-lg border border-brine bg-buoy/20 p-4" role="status">
                <div className="tag tag-observed">Confirmed</div>
                <p className="mono mt-2 text-sm">Signature <a className="underline" target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${sig}`}>{short(sig)}</a></p>
                <p className="mt-1 text-sm">USDC actually received: <b className="mono">{usd(new Decimal(conf.usdcReceivedRaw ?? "0").div(1e6))}</b> (read back from the chain, not the quote). Fee {conf.feeLamports} lamports.</p>
              </div>
            )}
          </Plate>
        </div>
      )}
    </main>
  );
}
