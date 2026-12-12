export type Source = "OBSERVED" | "REVIEW" | "NOT OBSERVED";
const cls = { OBSERVED: "tag-observed", REVIEW: "tag-review", "NOT OBSERVED": "tag-none" } as const;

export function SourceTag({ state, at, by = "CoinGecko" }: { state: Source; at?: string; by?: string }) {
  const time = at ? new Date(at).toISOString().slice(11, 16) + " UTC" : "";
  return <span className={`tag ${cls[state]}`}>{state}{state === "OBSERVED" ? ` · ${by}${time ? ` · ${time}` : ""}` : state === "REVIEW" && at ? ` · ${time}` : ""}</span>;
}

/** A big mono numeral with a hairline underline and its source tag beside it. */
export function Figure({ label, value, tone = "ink", state, at, note }: { label: string; value: string; tone?: "ink" | "rust" | "buoy"; state: Source; at?: string; note?: string }) {
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <div className={`mono mt-1 text-3xl md:text-4xl ${tone === "rust" ? "text-rust" : ""}`} style={{ borderBottom: "1px solid var(--rule)", paddingBottom: 4, ...(tone === "buoy" ? { background: "linear-gradient(transparent 62%, var(--buoy) 62%)", display: "inline-block" } : {}) }}>{value}</div>
      <div className="mt-2 flex flex-wrap items-center gap-2"><SourceTag state={state} at={at} />{note ? <span className="text-xs text-muted">{note}</span> : null}</div>
    </div>
  );
}
