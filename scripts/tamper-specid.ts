// Reads the memo of a SPECID harvest back from mainnet, then shows that an edited identification record no longer matches.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Connection } from "@solana/web3.js";
import { canonical } from "../lib/solana/memo";

const f = readdirSync("proof/runs").filter((x) => x.startsWith("identification-")).sort().pop()!;
const doc = JSON.parse(readFileSync(`proof/runs/${f}`, "utf8"));
const conn = new Connection(process.env.SOLANA_RPC_URL!, "confirmed");
const tx = await conn.getTransaction(doc.signature, { maxSupportedTransactionVersion: 255, commitment: "confirmed" });
const memo = (tx?.meta?.logMessages ?? []).map((l) => l.match(/lagan:1:SPECID:[0-9a-f]{64}/)?.[0]).find(Boolean);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const onchain = memo?.split(":")[3];
const honest = sha(canonical(doc.record));
const edited = structuredClone(doc.record); edited.lots[0].basisUsd = String(Number(edited.lots[0].basisUsd) + 0.000001);
const tampered = sha(canonical(edited));
doc.tamperTest = { memoReadFromMainnet: memo, recordHash: honest, recordMatches: honest === onchain, editedField: "lots[0].basisUsd +0.000001", editedHash: tampered, editedMatches: tampered === onchain, ranAt: new Date().toISOString() };
writeFileSync(`proof/runs/${f}`, JSON.stringify(doc, null, 2));
console.log(JSON.stringify(doc.tamperTest, null, 2));
