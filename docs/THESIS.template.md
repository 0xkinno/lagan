# Thesis

1. **Hook.** The year ends on 31 December. A loss your tax app cannot price is a loss it books at $0.00.
2. **X without Y.** Lagan turns long-tail Solana losses into Form 8949 lines without guessing a cost and without ever holding a key.
3. **Primary guarantee.** Every number shows its source and time. A missing basis is marked REVIEW, never zero. The wallet signs one transaction that names the lot in its memo.
4. **Hero primitive.** CoinGecko Wallet Trades, which prices each swap at the block it happened, including the anomalous fills that are hidden by default. Wallet Transfers, Wallet Balances, pool OHLCV, liquidity events and onchain token price back it up.
5. **Proof.** {{audit.wallets}} wallets picked by a written rule, {{audit.trades}} trades read, {{audit.q2Inside}} of {{audit.q2Checked}} prices inside the pool candle, {{q7.exact}} of {{q7.pairs}} held amounts equal to the wallet balance, {{harvests.confirmed}} confirmed mainnet harvests ({{harvests.browser}} signed in a browser wallet, {{harvests.script}} by the test script).

## Delete test

Remove Wallet Trades and there is no product: nothing else we found gives a per-wallet, block-priced trade list for tokens with no coin listing. Remove the harvest and there is still a ledger, which is why the harvest is the last step and the ledger is the first.

## Name

Lagan is the old word for cargo thrown overboard with a buoy tied on, so it can be found and claimed later. The name search of the gallery, X and GitHub was repeated on 14 December and found no other tax-loss harvest tool built on CoinGecko Wallet Trades. It is repeated once more before submission and recorded in [REDTEAM_LOG.md](REDTEAM_LOG.md).
