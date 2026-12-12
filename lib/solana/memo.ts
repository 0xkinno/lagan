import { PublicKey, TransactionInstruction } from "@solana/web3.js";

export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export type IdentificationRecord = {
  v: 1;
  wallet: string;
  mint: string;
  method: "FIFO" | "SPECID";
  lots: { id: string; acquiredAt: string; units: string; basisUsd: string }[];
  createdAt: string;
};

/** Canonical JSON: keys sorted at every depth, bigint as string. Anyone can recompute the hash from an export. */
export function canonical(o: unknown): string {
  const norm = (v: unknown): unknown =>
    typeof v === "bigint" ? v.toString()
    : Array.isArray(v) ? v.map(norm)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])]))
    : v;
  return JSON.stringify(norm(o));
}

/** SHA-256 over canonical JSON via WebCrypto, so the browser, the server and a verifier script agree. */
export async function identificationHash(rec: IdentificationRecord): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(rec)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const memoText = (method: string, hash: string) => `lagan:1:${method}:${hash}`;

/** The wallet is a signer on the memo, so the identification is bound to its key inside the sale transaction. */
export function memoIx(signer: PublicKey, method: string, hash: string): TransactionInstruction {
  return new TransactionInstruction({
    programId: MEMO_PROGRAM,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    data: Buffer.from(memoText(method, hash), "utf8"),
  });
}
