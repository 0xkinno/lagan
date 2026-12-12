import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lagan",
  description:
    "Lagan prices every long-tail Solana token you traded at the block it moved, using CoinGecko Wallet Trades, then lets your wallet sell the losses before 31 December.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
