# Findings

Read from the committed audit run in `proof/runs`. Numbers are in `docs/FACTS.json`.

1. **Multi-hop routes show up as extra trades.** When a swap routes A to B to C, Wallet Trades lists the hop through B as a trade for the wallet even though the wallet never holds B. The onchain balance change for B is zero. Most Q1 differences are this. The lot engine orders acquisitions before disposals within the same second, so a hop nets to nothing.
2. **A few real amount differences.** A small group of trades differ from the onchain change by a fraction of a percent. The cause is not established. They are listed by trade id on the proof page.
3. **Prices sit inside the candle.** Every checked price was inside the pool's one-minute candle widened by 3%.
4. **Anomalous fills are rare but real.** They are included by default in Lagan and counted in the audit.
5. **Average-cost agreement.** Realized PnL per token agrees with CoinGecko Wallet PnL within 1% for most tokens. The tokens that differ are published as Q3 misses.
