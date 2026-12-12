import "server-only";
import { z } from "zod";
import { TransactionInstruction, PublicKey } from "@solana/web3.js";

const Ix = z.object({ programId: z.string(), accounts: z.array(z.object({ pubkey: z.string(), isSigner: z.boolean(), isWritable: z.boolean() })), data: z.string() });
export const BuildResponse = z.object({
  inputMint: z.string(), outputMint: z.string(), inAmount: z.string(), outAmount: z.string(), otherAmountThreshold: z.string(),
  slippageBps: z.number(), priceImpactPct: z.union([z.string(), z.number()]).optional(),
  routePlan: z.array(z.object({ swapInfo: z.object({ label: z.string().optional(), ammKey: z.string().optional() }).passthrough() }).passthrough()).optional(),
  computeBudgetInstructions: z.array(Ix), setupInstructions: z.array(Ix), swapInstruction: Ix,
  cleanupInstruction: Ix.nullable().optional(), otherInstructions: z.array(Ix).optional(),
  addressesByLookupTableAddress: z.record(z.string(), z.array(z.string())).nullable().optional(),
  blockhashWithMetadata: z.object({ blockhash: z.array(z.number()), lastValidBlockHeight: z.number().optional() }).passthrough(),
});
export type Build = z.infer<typeof BuildResponse>;

export async function jupBuild(a: { inputMint: string; outputMint: string; amount: string; taker: string; slippageBps: number }): Promise<Build> {
  const u = new URL("https://api.jup.ag/swap/v2/build");
  for (const [k, v] of Object.entries(a)) u.searchParams.set(k, String(v));
  for (let i = 0; i < 3; i++) {
    const r = await fetch(u, { headers: process.env.JUPITER_API_KEY ? { "x-api-key": process.env.JUPITER_API_KEY } : {}, cache: "no-store" });
    if (r.ok) return BuildResponse.parse(await r.json());
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 500 * 2 ** i)); continue; }
    throw new Error(`Jupiter ${r.status}: ${(await r.text()).slice(0, 200)}`);
  }
  throw new Error("Jupiter unavailable");
}

export const toIx = (i: z.infer<typeof Ix>) =>
  new TransactionInstruction({ programId: new PublicKey(i.programId), keys: i.accounts.map((k) => ({ pubkey: new PublicKey(k.pubkey), isSigner: k.isSigner, isWritable: k.isWritable })), data: Buffer.from(i.data, "base64") });
