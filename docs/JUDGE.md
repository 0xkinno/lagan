# Judge map

| Question | Where to look |
|---|---|
| Does it use CoinGecko in a real way? | Wallet Trades drives every figure. `lib/coingecko/wallet.ts`, README endpoint table |
| Does it work end to end? | `/judge`, `/demo`, `/app` |
| Can I check the numbers? | `/proof`, `/trace/<lot>` on any lot |
| What happens when it is wrong or attacked? | `/break` |
| Is it safe? | `lib/solana/guard.ts`, `tests/guard.test.ts`, `SECURITY.md` |
