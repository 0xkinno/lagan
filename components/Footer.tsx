export function Footer() {
  return (
    <footer className="mt-24 bg-brine text-[#e9efe9]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-10 text-sm md:flex-row md:items-center md:justify-between">
        <p>
          <a className="underline underline-offset-4" href="https://www.coingecko.com/en/api?utm_source=lagan&utm_medium=referral" target="_blank" rel="noreferrer">Data by CoinGecko API</a>
          {" "}and GeckoTerminal. Lagan is not affiliated with or endorsed by CoinGecko.
        </p>
        <p className="text-[#b9c7bd]">Not tax advice. Numbers show their source and retrieval time.</p>
      </div>
    </footer>
  );
}
