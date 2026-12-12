"use client";
import { HarvestView } from "./HarvestView";
import { useRecorded } from "@/lib/client/useRecorded";

export function HarvestClient({ wallet, judge, mint }: { wallet: string; judge: boolean; mint?: string }) {
  const { recorded, error } = useRecorded();
  if (judge) return recorded ? <HarvestView wallet={recorded.wallet} recorded={recorded} mint={mint} /> : <main className="mx-auto max-w-3xl px-6 py-20">{error || "Loading the recorded run..."}</main>;
  return <HarvestView wallet={wallet} mint={mint} />;
}
