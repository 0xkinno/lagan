import { NextResponse } from "next/server";
import { isAddress } from "@/lib/server/guard";

/** A small, honest Solana Action: it shows the 2026 losses of a wallet. It returns a link to a page, never a transaction. */
const HEADERS = {
  "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding",
  "X-Action-Version": "2.1.3", "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", "Content-Type": "application/json",
};
const origin = (req: Request) => process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;

export const OPTIONS = () => new NextResponse(null, { headers: HEADERS });

export function GET(req: Request) {
  const o = origin(req);
  return NextResponse.json({
    type: "action", icon: `${o}/opengraph-image`, title: "See the 2026 losses in your wallet",
    description: "Lagan prices every long-tail token you traded at the block it moved, using CoinGecko Wallet Trades. This opens a page. It signs nothing and moves no funds.",
    label: "See my losses", links: { actions: [{ type: "external-link", label: "See my losses", href: `${o}/api/actions/check` }] },
  }, { headers: HEADERS });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as { account?: string } | null;
  if (!isAddress(b?.account ?? null)) return NextResponse.json({ type: "action", error: { message: "account must be a Solana address" } }, { status: 400, headers: HEADERS });
  return NextResponse.json({ type: "external-link", externalLink: `${origin(req)}/w/${b!.account}`, message: "Opening your ledger. Nothing was signed." }, { headers: HEADERS });
}
