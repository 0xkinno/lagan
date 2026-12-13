import nacl from "tweetnacl";
import bs58 from "bs58";

/** Wallet declaration by signed message. The message binds the wallet, the purpose and a nonce, so it cannot be replayed elsewhere. */
export const declarationMessage = (wallet: string, nonce: string, issuedAt: string) =>
  `Lagan wallet declaration\nI declare that ${wallet} is one of my own wallets for tax year 2026.\nNonce: ${nonce}\nIssued: ${issuedAt}\nThis signs no transaction and moves no funds.`;

export function verifyDeclaration(wallet: string, nonce: string, issuedAt: string, signatureB58: string): boolean {
  try { return nacl.sign.detached.verify(new TextEncoder().encode(declarationMessage(wallet, nonce, issuedAt)), bs58.decode(signatureB58), bs58.decode(wallet)); } catch { return false; }
}

/** One plain message from each wallet the person declares as theirs. Never a transaction. */
export const walletsMessage = (addresses: string[], nonce: string, issuedAt: string) =>
  `Lagan: these wallets are mine. ${[...addresses].sort().join(",")} ${nonce} ${issuedAt}`;

export function verifyWallets(wallet: string, addresses: string[], nonce: string, issuedAt: string, signatureB58: string): boolean {
  try { return nacl.sign.detached.verify(new TextEncoder().encode(walletsMessage(addresses, nonce, issuedAt)), bs58.decode(signatureB58), bs58.decode(wallet)); } catch { return false; }
}

/** The answers file: canonical JSON (sorted keys), signed by the primary wallet. Anyone can recompute and verify it. */
export type AnswersFile = {
  v: 1; primary: string; declared: { wallet: string; sig: string }[]; nonce: string; issuedAt: string;
  answers: Record<string, string>; savedAt: string;
};
export function canonicalAnswers(f: Omit<AnswersFile, "savedAt"> | AnswersFile): string {
  const sortObj = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  return JSON.stringify({ v: f.v, primary: f.primary, declared: [...f.declared].sort((a, b) => (a.wallet < b.wallet ? -1 : 1)), nonce: f.nonce, issuedAt: f.issuedAt, answers: sortObj(f.answers) });
}
export const answersMessage = (canonical: string) => `Lagan answers for tax year 2026\n${canonical}`;
export function verifyAnswers(file: AnswersFile & { sig: string }): boolean {
  try { return nacl.sign.detached.verify(new TextEncoder().encode(answersMessage(canonicalAnswers(file))), bs58.decode(file.sig), bs58.decode(file.primary)); } catch { return false; }
}
