"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Decimal from "decimal.js";
import { buildLedger, realisable, type Ledger, type TokenMeta } from "../ledger/build";
import type { WalletTrade } from "../ledger/trades";
import { fmtUnits } from "../tax/us/form8949";

export type Recorded = {
  wallet: string; recordedAt: string; end: string; windows: number; requests: { path: string; params: unknown }[];
  trades: WalletTrade[]; tokens: Record<string, TokenMeta>;
  quotes: Record<string, { routable: boolean; outUsdc?: string; priceImpactPct?: string; at: string; reason?: string }>;
  dead: Record<string, { events: { at: string; tx: string; usd: string | null }[]; at: string }>;
};

export type Phase = "idle" | "scanning" | "pricing" | "done" | "error";
export type Quote = Recorded["quotes"][string];

const MIN_WINDOWS = Math.ceil((Date.now() - Date.UTC(2026, 0, 1)) / (30 * 86400_000));
const MAX_WINDOWS = 24;

async function j<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const b = await r.json();
  if (!r.ok) throw new Error(b.error ?? `HTTP ${r.status}`);
  return b as T;
}

export function useScan(wallet: string, opts: { recorded?: Recorded; includeAnomalous?: boolean; tz?: string } = {}) {
  const { recorded, includeAnomalous = true, tz } = opts;
  const [phase, setPhase] = useState<Phase>("idle");
  const [windowsDone, setWindowsDone] = useState(0);
  const [trades, setTrades] = useState<WalletTrade[]>([]);
  const [tokens, setTokens] = useState<Record<string, TokenMeta>>({});
  const [quotes, setQuotes] = useState<Recorded["quotes"]>({});
  const [dead, setDead] = useState<Recorded["dead"]>({});
  const [error, setError] = useState<string | null>(null);
  const [retrievedAt, setRetrievedAt] = useState<string>("");
  const [anomalousAll, setAnomalousAll] = useState<WalletTrade[]>([]);
  const started = useRef(false);

  const run = useCallback(async () => {
    setPhase("scanning"); setError(null);
    try {
      const end = new Date().toISOString().slice(0, 16) + ":00Z";
      const all: WalletTrade[] = [];
      let toks: Record<string, TokenMeta> = {};
      const ensureTokens = async () => {
        const need = [...new Set(all.flatMap((t) => [t.attributes.from_token_address, t.attributes.to_token_address]))].filter((m) => !toks[m]);
        for (let i = 0; i < need.length; i += 30) {
          const r = await j<{ tokens: Record<string, TokenMeta> }>(`/api/tokens?mints=${need.slice(i, i + 30).join(",")}`);
          toks = { ...toks, ...r.tokens };
        }
        setTokens(toks);
      };
      for (let w = 0; w < MAX_WINDOWS; w++) {
        const r = await j<{ trades: WalletTrade[]; at: string }>(`/api/scan?wallet=${wallet}&w=${w}&end=${encodeURIComponent(end)}${includeAnomalous ? "" : "&anomalous=0"}`);
        all.push(...r.trades); setTrades([...all]); setWindowsDone(w + 1); setRetrievedAt(r.at);
        if (w + 1 >= MIN_WINDOWS && (w + 1 - MIN_WINDOWS) % 2 === 0) {
          setPhase("pricing"); await ensureTokens();
          const l = buildLedger(wallet, all, toks, { includeAnomalous, tz });
          setPhase("scanning");
          if (!l.reviews.some((x) => x.kind === "no_basis")) break;
        }
      }
      setPhase("pricing"); await ensureTokens();
      setAnomalousAll(all.filter((t) => t.attributes.is_anomalous));
      try { sessionStorage.setItem(`lagan:scan:${wallet}:${includeAnomalous}`, JSON.stringify({ t: Date.now(), trades: all, tokens: toks, at: new Date().toISOString(), windows: all.length ? MIN_WINDOWS : 0 })); } catch { /* too large */ }
      setPhase("done");
    } catch (e) { setError((e as Error).message); setPhase("error"); }
  }, [wallet, includeAnomalous, tz]);

  useEffect(() => {
    if (!recorded) {
      try {
        const c = JSON.parse(sessionStorage.getItem(`lagan:scan:${wallet}:${includeAnomalous}`) ?? "null");
        if (c && Date.now() - c.t < 600_000) { setTrades(c.trades); setTokens(c.tokens); setRetrievedAt(c.at); setWindowsDone(c.windows); setAnomalousAll(c.trades.filter((t: WalletTrade) => t.attributes.is_anomalous)); setPhase("done"); started.current = true; return; }
      } catch { /* no cache */ }
    }
    if (recorded) { setTrades(recorded.trades); setTokens(recorded.tokens); setQuotes(recorded.quotes); setDead(recorded.dead); setRetrievedAt(recorded.recordedAt); setWindowsDone(recorded.windows); setAnomalousAll(recorded.trades.filter((t) => t.attributes.is_anomalous)); setPhase("done"); return; }
    if (started.current) return; started.current = true; void run();
  }, [recorded, run]);

  const ledger: Ledger | null = phase === "done" || trades.length ? (Object.keys(tokens).length ? buildLedger(wallet, trades, tokens, { includeAnomalous, tz }) : null) : null;

  /** Live exit quotes and dead-pool evidence for the biggest marked losses. Skipped for recorded runs. */
  const quoteTop = useCallback(async () => {
    if (recorded || !ledger) return;
    const top = ledger.positions.filter((p) => p.markedLoss?.gt(0) && p.heldUnits > 0n).slice(0, 8);
    for (const p of top) {
      try {
        const q = await j<Quote>(`/api/quote?mint=${p.mint}&amount=${p.heldUnits}&taker=${wallet}`);
        setQuotes((s) => ({ ...s, [p.mint]: q }));
        if (p.topPool) { const d = await j<Recorded["dead"][string]>(`/api/dead?pool=${p.topPool}`).catch(() => null); if (d) setDead((s) => ({ ...s, [p.mint]: d })); }
      } catch { /* leave unquoted */ }
    }
  }, [recorded, ledger, wallet]);
  useEffect(() => { if (phase === "done") void quoteTop(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [phase]);

  return { phase, windowsDone, minWindows: MIN_WINDOWS, maxWindows: MAX_WINDOWS, trades, tokens, ledger, quotes, dead, error, retrievedAt, anomalousAll, rescan: run };
}

export function lossSplit(basis: Decimal, q?: Quote) {
  if (!q?.routable || !q.outUsdc) return null;
  return realisable(basis, q.outUsdc);
}
export const unitsText = (u: bigint, d: number) => fmtUnits(u, d);
