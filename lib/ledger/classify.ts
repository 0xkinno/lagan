export type Outflow = "own_transfer" | "disposal_to_classify";

/** A transfer between the user's own declared wallets is not a sale. Declared by signed message, never guessed. */
export function classifyOutflow(counterparty: string, declared: ReadonlySet<string>): Outflow {
  return declared.has(counterparty) ? "own_transfer" : "disposal_to_classify";
}

export type InflowQuestion = { counterparty: string; transfers: number; totalUsd: number; defaultAnswer: "spam" | null };

/** One question per distinct counterparty, dust grouped under spam. Never asks about what the data already proves. */
export function inflowQuestions(inflows: { from: string; usd: number | null }[], declared: ReadonlySet<string>, dustUsd = 0.1): InflowQuestion[] {
  const by = new Map<string, { n: number; usd: number }>();
  for (const i of inflows) { if (declared.has(i.from)) continue; const s = by.get(i.from) ?? { n: 0, usd: 0 }; s.n++; s.usd += i.usd ?? 0; by.set(i.from, s); }
  return [...by.entries()].map(([counterparty, s]) => ({ counterparty, transfers: s.n, totalUsd: s.usd, defaultAnswer: s.usd < dustUsd ? "spam" as const : null })).sort((a, b) => b.totalUsd - a.totalUsd);
}
