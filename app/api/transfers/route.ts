import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko/client";
import { TransfersPage } from "@/lib/coingecko/schemas";
import { windowBounds } from "@/lib/coingecko/wallet";
import { allowed, bad, ipOf, isAddress } from "@/lib/server/guard";

export const maxDuration = 60;

/** Token transfers (Wallet Transfers on Solana) for one 30-day window. Inflows that are not trades become review questions. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const wallet = u.searchParams.get("wallet");
  const w = Number(u.searchParams.get("w") ?? 0);
  if (!isAddress(wallet) || !Number.isInteger(w) || w < 0 || w > 24) return bad("bad wallet or window");
  if (!(await allowed(`xfer:${ipOf(req)}`, 200))) return bad("Too many transfer requests from this visitor.", 429);
  const end = u.searchParams.get("end") ? new Date(u.searchParams.get("end")!) : new Date();
  if (Number.isNaN(end.getTime())) return bad("bad end");
  const { from, to } = windowBounds(end, w);
  const iso = (d: Date) => d.toISOString().slice(0, 16);
  const out: TransfersPage["data"] = [];
  let cursor: string | undefined; let at = "";
  try {
    for (let i = 0; i < 20; i++) {
      const r = await cg<unknown>(`/onchain/networks/solana/wallets/${wallet}/transfers`, { from: iso(from), to: iso(to), per_page: 300, cursor });
      at = r.at;
      const p = TransfersPage.parse(r.data);
      out.push(...p.data);
      cursor = p.meta?.next_cursor ?? undefined;
      if (!cursor) break;
    }
    return NextResponse.json({ wallet, w, transfers: out, at });
  } catch (e) { return bad((e as Error).message, 502); }
}
type TransfersPage = import("zod").infer<typeof TransfersPage>;
