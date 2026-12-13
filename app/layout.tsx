import type { Metadata } from "next";
import { Instrument_Serif, Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { Tour } from "@/components/Tour";

const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument" });
const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jb" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://lagan-ten.vercel.app"),
  title: "Lagan: keep the loss on the record",
  description: "Lagan prices every long-tail Solana token you traded at the block it moved, using CoinGecko Wallet Trades, then lets your wallet sell the losses before 31 December and hands you the IRS Form 8949 lines.",
  openGraph: { title: "Lagan", description: "Claim the losses your tax app can't price, without guessing a single cost.", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <Nav />
          {children}
          <Footer />
          <Tour />
        </Providers>
      </body>
    </html>
  );
}
