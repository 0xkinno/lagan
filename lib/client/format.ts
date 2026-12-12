import Decimal from "decimal.js";
export const usd = (d: Decimal | number | null | undefined, signed = false) => {
  if (d === null || d === undefined) return "n/a";
  const n = new Decimal(d); const s = n.abs().toDecimalPlaces(2).toNumber().toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n.isNegative() ? "-" : signed && n.gt(0) ? "+" : ""}$${s}`;
};
export const short = (a: string) => `${a.slice(0, 4)}...${a.slice(-4)}`;
export const qty = (u: bigint, dec: number) => {
  const s = u.toString().padStart(dec + 1, "0"); const w = s.slice(0, s.length - dec); const f = dec ? s.slice(-dec).replace(/0+$/, "").slice(0, 4) : "";
  const whole = Number(w).toLocaleString("en-US");
  return f ? `${whole}.${f}` : whole;
};
export function download(name: string, text: BlobPart, type = "text/csv") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
