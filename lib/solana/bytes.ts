import { createHash } from "node:crypto";

export const sha256Bytes = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

/** The transaction returned to the wallet must be byte for byte one that the guard simulated. */
export function assertSimulated(simulated: ReadonlySet<string>, finalBytes: Uint8Array): string {
  const h = sha256Bytes(finalBytes);
  if (!simulated.has(h)) throw new Error("The transaction to be signed was not the one that was simulated.");
  return h;
}
