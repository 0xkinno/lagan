import { JudgeClient } from "@/components/JudgeClient";
import { recordedSummary } from "@/lib/server/recorded-summary";
export const metadata = { title: "Sample ledger | Lagan", description: "A dated replay of a real public wallet: realized, marked and realisable losses with every source.", openGraph: { title: "Sample ledger | Lagan", description: "A dated replay of a real public wallet with every source." } };
export default function Page() { return <JudgeClient summary={recordedSummary()} />; }
