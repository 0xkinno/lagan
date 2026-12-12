"use client";
import { TokenView } from "./TokenView";
import { TraceView } from "./TraceView";
import { useRecorded } from "@/lib/client/useRecorded";

export function TokenClient({ wallet, mint, judge }: { wallet: string; mint: string; judge: boolean }) {
  const { recorded, error } = useRecorded();
  if (judge) return recorded ? <TokenView wallet={recorded.wallet} mint={mint} recorded={recorded} /> : <main className="mx-auto max-w-3xl px-6 py-20">{error || "Loading the recorded run..."}</main>;
  return <TokenView wallet={wallet} mint={mint} />;
}
export function TraceClient({ wallet, lotId, judge }: { wallet: string; lotId: string; judge: boolean }) {
  const { recorded, error } = useRecorded();
  if (judge) return recorded ? <TraceView wallet={recorded.wallet} lotId={lotId} recorded={recorded} /> : <main className="mx-auto max-w-3xl px-6 py-20">{error || "Loading the recorded run..."}</main>;
  return <TraceView wallet={wallet} lotId={lotId} />;
}
