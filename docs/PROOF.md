# Proof

The questions, the wallet rule and the thresholds were written to `proof/plan.json` and committed before the audit ran. Q7 was added after the first run in `proof/plan-addendum.json` and committed before it ran. `plan.json` was never edited.

| Q | What was checked | Result |
|---|---|---|
| Q1 | Token amount against the wallet's own balance change | 375 of 567 exact. 177 route intermediates. 15 differences |
| Q2 | Trade price inside the pool's one-minute candle, widened by 3% | 570 of 570 |
| Q3 | Realized PnL per token against CoinGecko Wallet PnL | 3285 of 3383 within 1%, 3291 within 5% |
| Q4 | A listed-coins-only pricer | $557.16 of $667.73 unrecorded |
| Q5 | Dropping anomalous trades | 14 trades |
| Q6 | Wrongly refused | 0 |
| Q7 | Ledger held units against Wallet Balances | 92 of 201 exact, 109 differ |

## Every miss

All 284 misses are in `proof/runs/audit-2026-12-12.json`, each with its trade id or token and the numbers on both sides. The Q7 differences are in `proof/runs/audit-q7-2026-12-13.json` by wallet and mint. The page [/proof](https://lagan-ten.vercel.app/proof) filters them.

## Signatures

Run `npm run verify`. It reads every harvest signature from `proof/runs`, asks mainnet for its status, and checks that the SPECID memo equals the hash of the committed record.
