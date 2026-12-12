import { HarvestClient } from "@/components/HarvestClient";
import { isAddr } from "@/lib/solana/addr";
import { notFound } from "next/navigation";

export default async function Page({ params, searchParams }: { params: Promise<{ address: string }>; searchParams: Promise<{ judge?: string; mint?: string }> }) {
  const { address } = await params; const sp = await searchParams;
  if (!isAddr(address)) notFound();
  return <HarvestClient wallet={address} judge={sp.judge === "1"} mint={sp.mint} />;
}
