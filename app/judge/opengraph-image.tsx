import { card, ogSize } from "@/lib/server/og";
import { recordedSummary } from "@/lib/server/recorded-summary";
export const size = ogSize; export const contentType = "image/png"; export const alt = "Lagan sample ledger";
export default function Image() {
  const s = recordedSummary();
  return card("A real wallet, priced at every block.", s ? [["realized in 2026", s.realized], ["marked loss", s.markedLoss], ["disposals", String(s.disposals)]] : [], s ? `Recorded live on ${s.recordedAt.slice(0, 10)}. Data by CoinGecko API.` : "Data by CoinGecko API.");
}
