"use client";
import Link from "next/link";
import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";

const links = [["Demo", "/demo"], ["Scan", "/app"], ["How it works", "/how"], ["Proof", "/proof"], ["For judges", "/judges"]] as const;

function Power() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.8 0" /></svg>;
}

export function Nav() {
  const { wallets, select, connect, disconnect, publicKey, connected, wallet } = useWallet();
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const short = publicKey ? `${publicKey.toBase58().slice(0, 4)}...${publicKey.toBase58().slice(-4)}` : "";
  const installed = wallets.filter((w) => w.readyState === "Installed");
  return (
    <header className="sticky top-3 z-50 mx-auto w-[calc(100%-1.5rem)] max-w-5xl">
      <nav aria-label="Main" className="flex items-center justify-between rounded-[14px] bg-brine/95 px-4 py-2 text-[#eef3ee] shadow-lg backdrop-blur" style={{ boxShadow: "inset 0 0 0 1px rgba(255,255,255,.08), 0 10px 30px rgba(12,58,51,.25)" }}>
        <Link href="/" className="display flex min-h-11 items-center text-2xl">Lagan<span className="ml-1 inline-block h-2 w-2 rounded-full bg-buoy" aria-hidden /></Link>
        <ul className="hidden items-center gap-6 text-sm md:flex">
          {links.map(([l, h]) => <li key={h}><Link className="inline-flex min-h-11 items-center hover:text-buoy" href={h}>{l}</Link></li>)}
        </ul>
        <div className="flex items-center gap-2">
          {connected ? (
            <>
              <Link href={`/w/${publicKey!.toBase58()}`} className="mono hidden min-h-11 items-center rounded-full border border-white/20 px-3 text-xs md:inline-flex">{short}</Link>
              <button aria-label="Disconnect wallet" title="Disconnect" onClick={() => disconnect()} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><Power /></button>
            </>
          ) : (
            <button onClick={() => setPicker(true)} className="btn btn-buoy !min-h-11 text-sm">Connect wallet</button>
          )}
          <button className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 md:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </div>
      </nav>
      {open && (
        <div className="mt-2 rounded-[14px] bg-brine p-3 text-[#eef3ee] md:hidden">
          {links.map(([l, h]) => <Link key={h} onClick={() => setOpen(false)} className="flex min-h-11 items-center px-2" href={h}>{l}</Link>)}
        </div>
      )}
      {picker && !connected && (
        <div role="dialog" aria-label="Choose a wallet" className="mt-2 rounded-[14px] bg-sheet p-4 text-ink shadow-xl">
          <div className="eyebrow mb-2">Choose a wallet</div>
          {installed.length ? installed.map((w) => (
            <button key={w.adapter.name} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-black/5"
              onClick={async () => { select(w.adapter.name); setPicker(false); setTimeout(() => connect().catch(() => {}), 0); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.adapter.icon} alt="" width={24} height={24} />{w.adapter.name}
            </button>
          )) : <p className="text-sm text-muted">No Solana wallet found in this browser. Install Phantom, Solflare or Backpack. You can still paste any address on the scan page.</p>}
          <button className="mt-2 min-h-11 text-sm underline" onClick={() => setPicker(false)}>Close</button>
        </div>
      )}
      <span className="sr-only">{wallet?.adapter.name}</span>
    </header>
  );
}
