import nacl from "tweetnacl";
import bs58 from "bs58";

/** Wallet declaration by signed message. The message binds the wallet, the purpose and a nonce, so it cannot be replayed elsewhere. */
export const declarationMessage = (wallet: string, nonce: string, issuedAt: string) =>
  `Lagan wallet declaration\nI declare that ${wallet} is one of my own wallets for tax year 2026.\nNonce: ${nonce}\nIssued: ${issuedAt}\nThis signs no transaction and moves no funds.`;

export function verifyDeclaration(wallet: string, nonce: string, issuedAt: string, signatureB58: string): boolean {
  try { return nacl.sign.detached.verify(new TextEncoder().encode(declarationMessage(wallet, nonce, issuedAt)), bs58.decode(signatureB58), bs58.decode(wallet)); } catch { return false; }
}
