"use client";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { useMemo } from "react";

/** Wallet Standard wallets (Phantom, Solflare, Backpack) register themselves, so no adapter list is needed. */
export function Providers({ children }: { children: React.ReactNode }) {
  const endpoint = useMemo(() => "https://api.mainnet-beta.solana.com", []);
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={[]} autoConnect>{children}</WalletProvider>
    </ConnectionProvider>
  );
}
