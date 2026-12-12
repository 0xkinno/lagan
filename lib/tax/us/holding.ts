/** Long-term when held more than one year: acquired date + 1 year < sale date, both read in the filer's time zone. */
export const DEFAULT_TZ = "America/New_York";

export function ymdInZone(unix: number, tz: string): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date(unix * 1000));
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { y: g("year"), m: g("month"), d: g("day") };
}

const key = (x: { y: number; m: number; d: number }) => x.y * 10000 + x.m * 100 + x.d;

export function isLongTerm(acquiredAt: number, soldAt: number, tz = DEFAULT_TZ): boolean {
  const a = ymdInZone(acquiredAt, tz);
  const anniversary = { y: a.y + 1, m: a.m, d: a.d };
  // 29 Feb acquisitions anniversary on 1 Mar of the next year (conservative: later date).
  if (a.m === 2 && a.d === 29) { anniversary.m = 3; anniversary.d = 1; }
  return key(ymdInZone(soldAt, tz)) > key(anniversary);
}

export function isoDate(unix: number, tz = DEFAULT_TZ): string {
  const { y, m, d } = ymdInZone(unix, tz);
  return `${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}/${y}`;
}
