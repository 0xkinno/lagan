import { PublicKey } from "@solana/web3.js";
import type { Snap } from "./guard";

const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const SYSTEM = "11111111111111111111111111111111";

export type RpcAccount = { lamports: number | bigint; owner: string; data: [string, string] | string };

const u64 = (b: Buffer, o: number) => b.readBigUInt64LE(o);
const key = (b: Buffer, o: number) => new PublicKey(b.subarray(o, o + 32)).toBase58();

/** Decode the 165-byte SPL token account layout: mint 0, owner 32, amount 64, delegate 72/76, close authority 129/133. */
export function decode(address: string, a: RpcAccount | null): Snap | null {
  if (!a) return null;
  const owner = a.owner;
  const raw = Array.isArray(a.data) ? a.data[0] : a.data;
  const buf = Buffer.from(raw, "base64");
  if ((owner === TOKEN || owner === TOKEN22) && buf.length >= 165) {
    return {
      kind: "token", address, program: owner, mint: key(buf, 0), owner: key(buf, 32), amount: u64(buf, 64),
      delegate: buf.readUInt32LE(72) ? key(buf, 76) : null, closeAuthority: buf.readUInt32LE(129) ? key(buf, 133) : null, lamports: BigInt(a.lamports),
    };
  }
  return { kind: owner === SYSTEM ? "system" : "other", address, lamports: BigInt(a.lamports), owner };
}
