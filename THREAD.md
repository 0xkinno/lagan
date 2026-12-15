# Thread (draft, not posted)

1/ Tax apps price tokens from aggregator feeds. For a long-tail token with no listing they book $0.00, and a real loss never reaches Form 8949. Lagan fixes the pricing, not the opinion. Live: https://lagan-ten.vercel.app

2/ It reads a wallet with CoinGecko Wallet Trades and prices each swap at the block it happened. Across 40 wallets and 15988 trades, 570 of 570 prices sat inside the pool's own one-minute candle.

3/ We wrote the questions before we ran them. Seven questions, every miss listed by trade id. 92 of 201 held amounts equal the wallet balance, and the rest are published too.

4/ Tokens that arrive or leave outside a trade are a question only the person can answer. Lagan asks, signs nothing but a message, and keeps unanswered items off Form 8949.

5/ The harvest is one transaction your wallet signs: a memo that names the lot, the sale, the account close. Lagan simulates the exact bytes first and refuses anything unsafe. 6 are confirmed on mainnet.

6/ Try the sample in 30 seconds, no wallet: https://lagan-ten.vercel.app/judge. Break a check on purpose: https://lagan-ten.vercel.app/break. Demo: https://youtu.be/qbjpdur5sPk. Data by CoinGecko API.
