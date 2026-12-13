# Discovery

What we found by calling the real API, with the saved responses in `proof/probe`.

## include_anomalous

Wallet Trades hides anomalous fills by default. Across the {{audit.wallets}} wallets {{audit.anomalousTrades}} trades were anomalous in 2026, and dropping them would change realized PnL by ${{audit.realizedDeltaUsd}}. Lagan includes them and shows the switch. Request pair: `proof/probe/wallet-trades-default.json` and `proof/probe/wallet-trades-anomalous.json`.

## Window limit

A range over 30 days returns 400 (`wallet-trades-31d.json`), a range with one bound returns 400 (`wallet-trades-one-bound.json`), and an expired cursor returns 400 (`wallet-trades-bad-cursor.json`). The browser walks 30-day windows and restarts a window when a cursor expires.

## Wallet Transfers

Solana wallet transfers arrived on 1 December 2026. For the active wallets we probed, a window before about 30 November returned nothing. So the ledger can see inflows and outflows only for the recent weeks, and says so. Over the {{q7.wallets}} Q7 wallets the endpoint returned {{q7.transfers}} transfers in total.

A transfer that carries the same transaction, mint and amount as a counted trade is that trade's leg. A transfer in the same transaction with a different amount is a fee taken in kind or a side flow inside a swap, and is kept out of the questions.

## Historical price at a block

The pool trades endpoint serves only the last 24 hours, so a historical receipt cannot be priced from trades. Lagan prices a received token from the pool's one-minute candle that contains the block, or marks it REVIEW.

## Wallet Balances

`/onchain/wallets/{address}/balances?networks=solana` returns raw balances per mint. It is the reference for Q7 and for the per-token badge "Ledger matches wallet".
