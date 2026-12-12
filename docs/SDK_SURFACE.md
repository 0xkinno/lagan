# CoinGecko surface used

| Endpoint | Where |
|---|---|
| `/onchain/networks/solana/wallets/{addr}/trades` | `lib/coingecko/wallet.ts:11` |
| `/onchain/networks/solana/tokens/multi/{mints}` | `app/api/tokens/route.ts:12` |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{tf}` | `app/api/ohlcv/route.ts:11` |
| `/onchain/networks/solana/pools/{pool}/liquidity_events` | `app/api/dead/route.ts:11` |
| `/onchain/networks/solana/wallets/{addr}/transfers` | `app/api/transfers/route.ts:22` |
| `/onchain/simple/networks/solana/token_price/{mint}` | `lib/solana/harvest.ts` (independent price floor) |
| `/onchain/wallets/{addr}/pnl` | `scripts/audit.ts` (cross-check) |

All calls go through `lib/coingecko/client.ts`, which counts them in Redis and honours a kill switch.
