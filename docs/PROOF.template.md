# Proof

The questions, the wallet rule and the thresholds were written to `proof/plan.json` and committed before the audit ran. Q7 was added after the first run in `proof/plan-addendum.json` and committed before it ran. `plan.json` was never edited.

| Q | What was checked | Result |
|---|---|---|
| Q1 | Token amount against the wallet's own balance change | {{audit.q1Match}} of {{audit.q1Checked}} exact. {{audit.q1Intermediate}} route intermediates. {{audit.q1Mismatch}} differences |
| Q2 | Trade price inside the pool's one-minute candle, widened by 3% | {{audit.q2Inside}} of {{audit.q2Checked}} |
| Q3 | Realized PnL per token against CoinGecko Wallet PnL | {{audit.q3Within1}} of {{audit.q3Tokens}} within 1%, {{audit.q3Within5}} within 5% |
| Q4 | A listed-coins-only pricer | ${{audit.lossUnrecordedUsd}} of ${{audit.lossTotalUsd}} unrecorded |
| Q5 | Dropping anomalous trades | {{audit.anomalousTrades}} trades |
| Q6 | Wrongly refused | {{audit.wronglyRefused}} |
| Q7 | Ledger held units against Wallet Balances | {{q7.exact}} of {{q7.pairs}} exact, {{q7.differing}} differ |

## Every miss

All {{audit.misses}} misses are in `proof/runs/{{audit.run}}`, each with its trade id or token and the numbers on both sides. The Q7 differences are in `proof/runs/{{q7.run}}` by wallet and mint. The page [/proof](https://lagan-ten.vercel.app/proof) filters them.

## Signatures

Run `npm run verify`. It reads every harvest signature from `proof/runs`, asks mainnet for its status, and checks that the SPECID memo equals the hash of the committed record.
