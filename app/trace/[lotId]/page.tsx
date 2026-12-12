import { TraceClient } from "@/components/TokenClient";
import { isAddr } from "@/lib/solana/addr";
import { notFound } from "next/navigation";

export default async function Page({ params, searchParams }: { params: Promise<{ lotId: string }>; searchParams: Promise<{ w?: string; judge?: string }> }) {
  const { lotId } = await params; const sp = await searchParams;
  const w = sp.w ?? "";
  if (sp.judge !== "1" && !isAddr(w)) notFound();
  return <TraceClient wallet={w} lotId={decodeURIComponent(lotId)} judge={sp.judge === "1"} />;
}
