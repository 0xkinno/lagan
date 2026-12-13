/** Fee read from a transaction's meta. Pure: the route fetches, this decodes. */
export const JITO_TIP_ACCOUNTS = [
  "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5", "HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe", "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY", "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49",
  "DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh", "ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt", "DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL", "3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT",
] as const;

export type TxFee = { ok: true; payer: string; payerIsWallet: boolean; feeLamports: string; tipLamports: string } | { ok: false; reason: string };

type ParsedTx = {
  meta: { fee: number; err: unknown } | null;
  transaction: { message: { accountKeys: { pubkey: string; signer?: boolean }[]; instructions: { program?: string; parsed?: { type?: string; info?: { source?: string; destination?: string; lamports?: number } } }[] } };
} | null;

/** Base fee plus priority fee is `meta.fee`. Tips are System transfers to one of the eight Jito tip accounts, counted only when the wallet sent them.
 *  A transaction whose fee payer is not the wallet (a relayer) costs the wallet nothing and carries no fee here. */
export function readFee(tx: ParsedTx, wallet: string): TxFee {
  if (!tx || !tx.meta) return { ok: false, reason: "transaction not found" };
  const payer = tx.transaction.message.accountKeys[0]?.pubkey;
  if (!payer) return { ok: false, reason: "no fee payer" };
  const payerIsWallet = payer === wallet;
  let tip = 0n;
  for (const i of tx.transaction.message.instructions) {
    const p = i.parsed;
    if (i.program === "system" && p?.type === "transfer" && p.info?.source === wallet && p.info.destination && (JITO_TIP_ACCOUNTS as readonly string[]).includes(p.info.destination)) tip += BigInt(p.info.lamports ?? 0);
  }
  return { ok: true, payer, payerIsWallet, feeLamports: payerIsWallet ? String(tx.meta.fee) : "0", tipLamports: tip.toString() };
}
