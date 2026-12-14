"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Decimal from "decimal.js";
import { buildLedger, realisable, type Ledger, type TokenMeta } from "../ledger/build";
import type { WalletTrade } from "../ledger/trades";
import type { Transfer } from "../ledger/transfers";
import { reconcile } from "../ledger/reconcile";
import { feeMap } from "../ledger/fees";
import type { TxFee } from "../solana/fees";
import { useAnswers } from "./answers";
import { fmtUnits } from "../tax/us/form8949";

export type Recorded = {
  wallet: string; recordedAt: string; end: string; windows: number; requests: { path: string; params: unknown }[];
  trades: WalletTrade[]; tokens: Record<string, TokenMeta>;
  transfers?: Transfer[]; fees?: Record<string, TxFee>; balances?: { source: string; balances: Record<string, string>; at: string };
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
  const ans = useAnswers(wallet);
  const [trades, setTrades] = useState<WalletTrade[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [balances, setBalances] = useState<{ source: string; balances: Record<string, string>; at: string } | null>(null);
  const [fees, setFees] = useState<Record<string, TxFee>>({});
  const [prices, setPrices] = useState<Record<string, { usd: Decimal; by: string } | null>>({});
  const [extra, setExtra] = useState<{ wallet: string; trades: WalletTrade[]; transfers: Transfer[] }[]>([]);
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
      const all: WalletTrade[] = []; const allX: Transfer[] = [];
      let toks: Record<string, TokenMeta> = {};
      const ensureTokens = async () => {
        const need = [...new Set([...all.flatMap((t) => [t.attributes.from_token_address, t.attributes.to_token_address]), ...allX.map((t) => t.attributes.token_address)])].filter((m) => !toks[m]);
        for (let i = 0; i < need.length; i += 30) {
          const r = await j<{ tokens: Record<string, TokenMeta> }>(`/api/tokens?mints=${need.slice(i, i + 30).join(",")}`);
          toks = { ...toks, ...r.tokens };
        }
        setTokens(toks);
      };
      const BATCH = 3;
      const fetchWindow = async (w: number) => {
        const [r, xr] = await Promise.all([
          j<{ trades: WalletTrade[]; at: string }>(`/api/scan?wallet=${wallet}&w=${w}&end=${encodeURIComponent(end)}${includeAnomalous ? "" : "&anomalous=0"}`),
          j<{ transfers: Transfer[] }>(`/api/transfers?wallet=${wallet}&w=${w}&end=${encodeURIComponent(end)}`).catch(() => ({ transfers: [] as Transfer[] })),
        ]);
        return { r, xr };
      };
      for (let w0 = 0; w0 < MAX_WINDOWS; w0 += BATCH) {
        const ws = Array.from({ length: Math.min(BATCH, MAX_WINDOWS - w0) }, (_, i) => w0 + i);
        // window 0 goes first on its own: it carries the per-visitor scan limit, and a refusal should stop the rest.
        const got = w0 === 0 ? [await fetchWindow(0), ...(await Promise.all(ws.slice(1).map(fetchWindow)))] : await Promise.all(ws.map(fetchWindow));
        for (const { r, xr } of got) {
          allX.push(...xr.transfers); all.push(...r.trades); setRetrievedAt(r.at);
        }
        setTransfers([...allX]); setTrades([...all]); setWindowsDone(w0 + ws.length);
        const done = w0 + ws.length;
        if (done >= MIN_WINDOWS) {
          setPhase("pricing"); await ensureTokens();
          const l = buildLedger(wallet, all, toks, { includeAnomalous, tz });
          setPhase("scanning");
          if (!l.reviews.some((x) => x.kind === "no_basis")) break;
        }
      }
      setPhase("pricing"); await ensureTokens();
      setAnomalousAll(all.filter((t) => t.attributes.is_anomalous));
      try { sessionStorage.setItem(`lagan:scan:${wallet}:${includeAnomalous}`, JSON.stringify({ t: Date.now(), trades: all, transfers: allX, tokens: toks, at: new Date().toISOString(), windows: all.length ? MIN_WINDOWS : 0 })); } catch { /* too large */ }
      setPhase("done");
    } catch (e) { setError((e as Error).message); setPhase("error"); }
  }, [wallet, includeAnomalous, tz]);

  useEffect(() => {
    if (!recorded) {
      try {
        const c = JSON.parse(sessionStorage.getItem(`lagan:scan:${wallet}:${includeAnomalous}`) ?? "null");
        if (c && Date.now() - c.t < 600_000) { setTrades(c.trades); setTransfers(c.transfers ?? []); setTokens(c.tokens); setRetrievedAt(c.at); setWindowsDone(c.windows); setAnomalousAll(c.trades.filter((t: WalletTrade) => t.attributes.is_anomalous)); setPhase("done"); started.current = true; return; }
      } catch { /* no cache */ }
    }
    if (recorded) { if (recorded.fees) setFees(recorded.fees); setTrades(recorded.trades); setTransfers(recorded.transfers ?? []); if (recorded.balances) setBalances(recorded.balances); setTokens(recorded.tokens); setQuotes(recorded.quotes); setDead(recorded.dead); setRetrievedAt(recorded.recordedAt); setWindowsDone(recorded.windows); setAnomalousAll(recorded.trades.filter((t) => t.attributes.is_anomalous)); setPhase("done"); return; }
    if (started.current) return; started.current = true; void run();
  }, [recorded, run]);

  const feeUsd = useMemo(() => feeMap(trades, fees), [trades, fees]);
  const declaredList = useMemo(() => ans.declared.map((d) => d.wallet).filter((w) => w !== wallet), [ans.declared, wallet]);
  const declaredAll = useMemo(() => [wallet, ...declaredList], [wallet, declaredList]);
  const priceAt = useCallback((mint: string, at: number) => prices[`${mint}:${at}`] ?? null, [prices]);
  const ledger: Ledger | null = useMemo(() => (phase === "done" || trades.length
    ? buildLedger(wallet, trades, tokens, { includeAnomalous, tz, transfers, answers: ans.answers, declared: declaredAll, priceAt, fees: feeUsd, extra: extra.filter((x) => declaredList.includes(x.wallet)) })
    : null), [phase, wallet, trades, tokens, includeAnomalous, tz, transfers, ans.answers, declaredAll, priceAt, feeUsd, extra, declaredList]);

  // Prices at the block for inflows the person called work or airdrop, and payments made. One candle each, never guessed.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (phase !== "done") return;
    const need = transfers.filter((t) => {
      const a = t.attributes;
      const v = a.direction === "in" ? ans.answers[`in:${a.from_address}`] : ans.answers[`out:${a.to_address}`];
      return a.direction === "in" ? v === "work" || v === "airdrop" : v === "payment";
    });
    for (const t of need) {
      const mint = t.attributes.token_address; const at = Math.floor(Date.parse(t.attributes.block_timestamp) / 1000); const k = `${mint}:${at}`;
      const pool = tokens[mint]?.topPool;
      if (asked.current.has(k)) continue; asked.current.add(k);
      if (!pool) { setPrices((p) => ({ ...p, [k]: null })); continue; }
      void j<{ status: string; priceUsd?: string; candle?: { t: number } }>(`/api/priceat?pool=${pool}&mint=${mint}&at=${at}`)
        .then((r) => setPrices((p) => ({ ...p, [k]: r.status === "OBSERVED" && r.priceUsd ? { usd: new Decimal(r.priceUsd), by: `minute candle ${r.candle?.t ?? ""}` } : null })))
        .catch(() => setPrices((p) => ({ ...p, [k]: null })));
    }
  }, [phase, transfers, ans.answers, tokens]);

  // Other declared wallets are scanned together so moves between them carry lots.
  const extraAsked = useRef(new Set<string>());
  useEffect(() => {
    if (phase !== "done" || recorded) return;
    for (const w of declaredList) {
      if (extraAsked.current.has(w)) continue; extraAsked.current.add(w);
      void (async () => {
        const end = new Date().toISOString().slice(0, 16) + ":00Z"; const t: WalletTrade[] = []; const x: Transfer[] = [];
        try {
          for (let i = 0; i < MIN_WINDOWS; i++) {
            const r = await j<{ trades: WalletTrade[] }>(`/api/scan?wallet=${w}&w=${i}&end=${encodeURIComponent(end)}`); t.push(...r.trades);
            const xr = await j<{ transfers: Transfer[] }>(`/api/transfers?wallet=${w}&w=${i}&end=${encodeURIComponent(end)}`).catch(() => ({ transfers: [] as Transfer[] })); x.push(...xr.transfers);
          }
          const need = [...new Set(t.flatMap((q) => [q.attributes.from_token_address, q.attributes.to_token_address]))].filter((m) => !tokens[m]);
          for (let i = 0; i < need.length; i += 30) { const r = await j<{ tokens: Record<string, TokenMeta> }>(`/api/tokens?mints=${need.slice(i, i + 30).join(",")}`); setTokens((s) => ({ ...s, ...r.tokens })); }
          setExtra((e) => [...e.filter((y) => y.wallet !== w), { wallet: w, trades: t, transfers: x }]);
        } catch (e) { extraAsked.current.delete(w); setError(`Could not scan ${w.slice(0, 4)}...: ${(e as Error).message}`); }
      })();
    }
  }, [phase, recorded, declaredList, tokens]);

  // Fees the wallet paid, read from transaction meta, 40 signatures per request. A failed read stays "not read".
  const feeAsked = useRef(new Set<string>());
  useEffect(() => {
    if (phase !== "done") return;
    const sigs = [...new Set(trades.map((t) => t.attributes.tx_hash))].filter((x) => !feeAsked.current.has(x) && !fees[x]).slice(0, 600);
    if (!sigs.length) return;
    sigs.forEach((x) => feeAsked.current.add(x));
    void (async () => {
      for (let i = 0; i < sigs.length; i += 40) {
        try { const r = await fetch("/api/fees", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet, sigs: sigs.slice(i, i + 40) }) }); const b = await r.json(); if (r.ok) setFees((f) => ({ ...f, ...b.fees })); } catch { /* stays not read */ }
      }
    })();
  }, [phase, trades, wallet]); // eslint-disable-line react-hooks/exhaustive-deps

  // Held units against the wallet's real balances (CoinGecko Wallet Balances, RPC fallback).
  useEffect(() => {
    if (phase !== "done" || recorded) return;
    void (async () => {
      try {
        const rs = await Promise.all(declaredAll.map((w) => j<{ source: string; balances: Record<string, string>; at: string }>(`/api/balances?wallet=${w}`)));
        const merged: Record<string, string> = {};
        for (const r of rs) for (const [m, v] of Object.entries(r.balances)) merged[m] = String(BigInt(merged[m] ?? "0") + BigInt(v));
        setBalances({ source: rs.some((r) => r.source !== "coingecko") ? "rpc-fallback" : "coingecko", balances: merged, at: rs[0].at });
      } catch { setBalances(null); }
    })();
  }, [phase, recorded, declaredAll.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const recon = useMemo(() => (ledger && balances ? reconcile(ledger.result.open, balances.balances, declaredAll) : null), [ledger, balances, declaredAll]);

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

  return { phase, windowsDone, minWindows: MIN_WINDOWS, maxWindows: MAX_WINDOWS, trades, transfers, fees, feeUsd, tokens, ledger, balances, recon, answers: ans, declaredAll, quotes, dead, error, retrievedAt, anomalousAll, rescan: run };
}

export function lossSplit(basis: Decimal, q?: Quote) {
  if (!q?.routable || !q.outUsdc) return null;
  return realisable(basis, q.outUsdc);
}
export const unitsText = (u: bigint, d: number) => fmtUnits(u, d);
