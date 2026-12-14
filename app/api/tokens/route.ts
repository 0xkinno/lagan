import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko/client";
import { allowed, bad, cached, ipOf, isAddress } from "@/lib/server/guard";

type Multi = { data: { attributes: Record<string, unknown>; relationships?: { top_pools?: { data?: { id: string }[] } } }[] };

/** Names, decimals, listing status and top pool for up to 30 mints per call, cached on the server for ten minutes. */
export async function GET(req: Request) {
  const mints = (new URL(req.url).searchParams.get("mints") ?? "").split(",").filter(Boolean);
  if (!mints.length || mints.length > 30 || !mints.every((m) => isAddress(m))) return bad("1 to 30 valid mints required");
  if (!(await allowed(`tok:${ipOf(req)}`, 300))) return bad("Too many token lookups from this visitor.", 429);
  try {
    const r = await cached(`tokens:${[...mints].sort().join(",")}`, 600, () => cg<Multi>(`/onchain/networks/solana/tokens/multi/${mints.join(",")}`, { include: "top_pools" }));
    const tokens: Record<string, unknown> = {};
    for (const t of r.data.data) {
      const a = t.attributes as Record<string, string | number | null>;
      tokens[a.address as string] = {
        mint: a.address, symbol: a.symbol, name: a.name, decimals: a.decimals, priceUsd: a.price_usd,
        coingeckoCoinId: a.coingecko_coin_id ?? null, listed: !!a.coingecko_coin_id,
        reserveUsd: a.total_reserve_in_usd ?? null,
        topPool: t.relationships?.top_pools?.data?.[0]?.id?.replace(/^solana_/, "") ?? null,
      };
    }
    return NextResponse.json({ tokens, at: r.at, request: r.request });
  } catch (e) { return bad((e as Error).message, 502); }
}
