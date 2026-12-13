import { NextResponse } from "next/server";
import { VersionedTransaction } from "@solana/web3.js";
import { rpcConn, TX_LIMIT } from "@/lib/solana/harvest";
import { bad, ipOf, scanAllowed } from "@/lib/server/guard";
import { ALLOWED_PROGRAMS, programIdsOf } from "@/lib/solana/guard";

/** Relays a transaction the user already signed. Lagan never signs. Only harvest-shaped transactions are relayed. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null) as { signed?: string } | null;
  if (!b?.signed) return bad("signed transaction required");
  if (!(await scanAllowed(`send:${ipOf(req)}`, 20))) return bad("Too many sends from this visitor.", 429);
  try {
    const raw = Buffer.from(b.signed, "base64");
    if (raw.length > TX_LIMIT) return bad("transaction too large");
    const tx = VersionedTransaction.deserialize(raw);
    const keys = tx.message.staticAccountKeys.map((k) => k.toBase58());
    const programs = programIdsOf(tx);
    if (!programs) return bad("a program id is not a static account key");
    const memoCi = tx.message.compiledInstructions.find((i) => keys[i.programIdIndex] === "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
    if (!memoCi || !Buffer.from(memoCi.data).toString("utf8").startsWith("lagan:1:")) return bad("not a Lagan harvest: memo instruction missing");
    if (programs.includes("11111111111111111111111111111111")) return bad("system program instructions are not part of a harvest");
    for (const p of programs) if (!ALLOWED_PROGRAMS.has(p)) return bad(`program ${p} is not allowed`);
    const signature = await rpcConn().sendRawTransaction(raw, { skipPreflight: false, maxRetries: 3 });
    return NextResponse.json({ signature });
  } catch (e) { return bad((e as Error).message.slice(0, 300), 502); }
}
