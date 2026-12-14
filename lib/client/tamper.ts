import type { Recorded } from "./useScan";

export type TamperResult = { code: string; reason: string; ran: boolean };

/** Asks the live builder to compose a deliberately altered harvest for the recorded wallet and returns the guard's verdict.
 *  It tries tokens the wallet holds in its recorded balances, so a wallet that has since sold one does not turn a refusal into a no-balance error. */
export async function tamperLive(r: Recorded, tamper: string): Promise<TamperResult> {
  const held = Object.entries(r.balances?.balances ?? {}).filter(([m, v]) => v !== "0" && r.tokens[m] && r.tokens[m].topPool).map(([m]) => m);
  const order = [...new Set([...held, ...Object.keys(r.quotes), ...Object.keys(r.tokens)])].slice(0, 6);
  let last: TamperResult = { code: "could_not_run", reason: "No token in this wallet could be composed right now.", ran: false };
  for (const mint of order) {
    const x = await fetch("/api/harvest/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner: r.wallet, mint, method: "FIFO", idHash: "ab".repeat(32), tamper }) });
    const j = await x.json().catch(() => ({}));
    if (j.refused || j.code) return { code: j.code ?? "refused", reason: j.reason ?? "", ran: true };
    if (j.ok) return { code: "passed", reason: "The unmodified transaction passed the guard.", ran: true };
    last = { code: "could_not_run", reason: `${j.error ?? "The builder returned no result."} The refusals the guard has produced on mainnet are listed on the proof page.`, ran: false };
  }
  return last;
}
