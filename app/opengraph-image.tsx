import { card, ogSize } from "@/lib/server/og";
import { readFacts, fact } from "@/lib/facts/read";
export const size = ogSize; export const contentType = "image/png"; export const alt = "Lagan";
export default function Image() {
  const f = readFacts();
  return card("Throw the dead weight overboard. Keep the loss on the record.", [["wallets audited", fact(f, "audit.wallets")], ["disposals reconciled", fact(f, "audit.disposals2026")], ["mainnet harvests", fact(f, "harvests.confirmed")]], "Tax-loss harvesting for long-tail Solana tokens. Data by CoinGecko API.");
}
