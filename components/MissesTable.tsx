"use client";
import { useMemo, useState } from "react";

export type Miss = { q: string; wallet: string; id: string; reason: string };
const short = (s: string, a = 6, b = 4) => (s.length > a + b + 3 ? `${s.slice(0, a)}...${s.slice(-b)}` : s);

/** Classify a miss so a reader sees why it is listed. */
function kind(m: Miss): string {
  if (m.q === "Q1" && /^onchain delta 0 vs/.test(m.reason)) return "Route intermediate";
  if (m.q === "Q1") return "Amount differs";
  if (m.q === "Q3") return "PnL gap";
  return "Outside candle";
}

export function MissesTable({ misses }: { misses: Miss[] }) {
  const [tab, setTab] = useState<string>("all");
  const [shown, setShown] = useState(20);
  const kinds = useMemo(() => {
    const c = new Map<string, number>();
    for (const m of misses) c.set(kind(m), (c.get(kind(m)) ?? 0) + 1);
    return [...c.entries()];
  }, [misses]);
  const list = tab === "all" ? misses : misses.filter((m) => kind(m) === tab);
  return (
    <div>
      <div role="tablist" aria-label="Filter misses" className="flex flex-wrap gap-2">
        {[["all", misses.length] as [string, number], ...kinds].map(([k, n]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setShown(20); }}
            className={`min-h-11 rounded-full border px-4 text-sm transition ${tab === k ? "border-ink bg-ink text-sheet" : "border-[var(--rule)] bg-sheet hover:border-ink/40"}`}>
            {k === "all" ? "All" : k} <span className="mono ml-1 text-xs opacity-70">{n}</span>
          </button>
        ))}
      </div>
      <div tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens" className="tbl-wrap mt-4">
        <table className="tbl">
          <caption className="sr-only">Every miss in the audit run</caption>
          <thead><tr><th>Check</th><th>Kind</th><th>Wallet</th><th>Id</th><th>What we saw</th></tr></thead>
          <tbody>
            {list.slice(0, shown).map((m, i) => (
              <tr key={m.q + m.id + i}>
                <td className="mono">{m.q}</td>
                <td><span className="tag tag-none">{kind(m)}</span></td>
                <td className="mono text-xs">{short(m.wallet, 6, 4)}</td>
                <td className="mono text-xs" title={m.id}>{short(m.id.replace(/^solana_/, ""), 12, 4)}</td>
                <td className="mono text-xs">{m.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm text-muted">
        <span>Showing {Math.min(shown, list.length)} of {list.length}</span>
        {shown < list.length ? <button className="btn btn-ghost" onClick={() => setShown((s) => s + 40)}>Show more</button> : null}
      </div>
    </div>
  );
}
