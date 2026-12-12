import { LedgerView } from "@/components/LedgerView";
import { isAddr } from "@/lib/solana/addr";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!isAddr(address)) notFound();
  return <LedgerView wallet={address} />;
}
