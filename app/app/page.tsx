"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { Plate } from "@/components/Plate";
import { isAddr } from "@/lib/solana/addr";

export default function ScanPage() {
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const r = useRouter();
  const { publicKey } = useWallet();
  const go = (a: string) => { if (!isAddr(a.trim())) { setErr("That is not a Solana address."); return; } r.push(`/w/${a.trim()}`); };
  return (
    <main className="mx-auto max-w-3xl px-6 pb-8 pt-14">
      <p className="eyebrow">Read-only scan</p>
      <h1 className="display mt-3 text-5xl md:text-6xl">Paste any Solana address. <em>The scan streams in.</em></h1>
      <p className="mt-4 text-muted">Lagan reads public data only. Nothing is signed and nothing is stored on a server.</p>
      <Plate className="mt-8 p-6">
        <form onSubmit={(e) => { e.preventDefault(); go(v); }}>
          <label htmlFor="addr" className="eyebrow">Wallet address</label>
          <input id="addr" value={v} onChange={(e) => { setV(e.target.value); setErr(""); }} placeholder="Solana address" autoComplete="off" spellCheck={false}
            className="mono mt-2 min-h-12 w-full rounded-lg border border-[var(--rule)] bg-paper px-4 text-sm" aria-invalid={!!err} aria-describedby="err" />
          <p id="err" role="alert" className="mt-2 min-h-5 text-sm text-rust">{err}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button type="submit" className="btn btn-buoy">Scan this wallet</button>
            {publicKey && <button type="button" className="btn btn-ghost" onClick={() => go(publicKey.toBase58())}>Use my connected wallet</button>}
          </div>
        </form>
      </Plate>
      <Plate className="mt-6 p-6">
        <h2 className="display text-2xl">Public caps, in plain words</h2>
        <p className="mt-2 text-muted">Each visitor can start 6 wallet scans per 10 minutes, and the site has a daily CoinGecko call budget with a kill switch. This keeps the shared API key alive for everyone who tries it.</p>
      </Plate>
    </main>
  );
}
