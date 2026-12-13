import { card, ogSize } from "@/lib/server/og";
import { readFacts, fact } from "@/lib/facts/read";
export const size = ogSize; export const contentType = "image/png"; export const alt = "Lagan proof";
export default function Image() {
  const f = readFacts();
  return card("Numbers we committed to before we ran them.", [["trades read", fact(f, "audit.tradesTotal")], ["Q3 within 1%", `${fact(f, "audit.q3Within1")} of ${fact(f, "audit.q3Tokens")}`], ["wallets audited", fact(f, "audit.wallets")]], "Every miss is listed by trade id.");
}
