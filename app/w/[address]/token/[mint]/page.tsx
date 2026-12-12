import { TokenClient } from "@/components/TokenClient";
import { isAddr } from "@/lib/solana/addr";
import { notFound } from "next/navigation";

export default async function Page({ params, searchParams }: { params: Promise<{ address: string; mint: string }>; searchParams: Promise<{ judge?: string }> }) {
  const { address, mint } = await params; const sp = await searchParams;
  if (!isAddr(address) || !isAddr(mint)) notFound();
  return <TokenClient wallet={address} mint={mint} judge={sp.judge === "1"} />;
}
