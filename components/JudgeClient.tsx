"use client";
import Link from "next/link";
import { LedgerView } from "./LedgerView";
import { useRecorded } from "@/lib/client/useRecorded";

export function JudgeClient() {
  const { recorded, error } = useRecorded();
  if (!recorded) return <main className="mx-auto max-w-3xl px-6 py-24"><p className="eyebrow">Sample ledger</p><p className="mt-3 text-muted">{error ? `Could not load the recorded run: ${error}` : "Loading the recorded run..."}</p></main>;
  const when = new Date(recorded.recordedAt).toISOString().replace("T", " ").slice(0, 16) + " UTC";
  const top = Object.keys(recorded.quotes)[0] ?? Object.keys(recorded.tokens)[0];
  return (
    <LedgerView wallet={recorded.wallet} recorded={recorded} banner={
      <div className="mb-8 rounded-xl border border-[var(--rule)] bg-sheet p-5">
        <p className="eyebrow">Recorded run · real public wallet · retrieved {when}</p>
        <p className="mt-2 max-w-3xl text-muted">This is a replay of a live scan of a real, public mainnet wallet, saved so you can look without a wallet or a key. Quotes and dead-pool checks were taken at the same time. You can scan any address of your own in about a minute.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="btn btn-ghost" href={`/w/${recorded.wallet}/token/${top}?judge=1`}>See a lot&apos;s sources</Link>
          <Link className="btn btn-ghost" href={`/w/${recorded.wallet}/harvest?judge=1`}>Plan a harvest</Link>
          <Link className="btn btn-ghost" href="/break">Break it</Link>
          <Link className="btn btn-buoy" href="/app">Scan my own wallet</Link>
        </div>
      </div>} />
  );
}
