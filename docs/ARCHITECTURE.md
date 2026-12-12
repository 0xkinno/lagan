# Architecture

The browser drives the scan. It asks `/api/scan` for one 30-day window of CoinGecko Wallet Trades at a time. The lot engine is pure TypeScript and runs in the browser, so a ledger can be recomputed from the saved trades.

Server routes proxy CoinGecko, Jupiter and Solana RPC so the keys stay on the server.

- `lib/ledger`: trade valuation, lot matching, the plan for FIFO or specific identification.
- `lib/tax/us`: holding period, Form 8949 rows, exports.
- `lib/solana`: memo, guard, token snapshot, harvest builder.
- `lib/pricing`: the receipt quality gate.
- `app/api`: scan, tokens, transfers, quote, dead, ohlcv, harvest build, send and confirm, status, stats.
