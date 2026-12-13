import { ReviewClient } from "@/components/ReviewQueue";
import { isAddr } from "@/lib/solana/addr";
import { notFound } from "next/navigation";

export const metadata = { title: "Review | Lagan" };

export default async function Page({ params, searchParams }: { params: Promise<{ address: string }>; searchParams: Promise<{ judge?: string }> }) {
  const { address } = await params; const sp = await searchParams;
  if (!isAddr(address)) notFound();
  return <ReviewClient wallet={address} judge={sp.judge === "1"} />;
}
