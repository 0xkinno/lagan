# Evidence

## What is illustrative

Maya, the person in the hook, is illustrative. She is not a real user and no quote is attributed to her. [MOMENT.md](MOMENT.md) lists every other source with the date it was opened.

## Wallets

| Wallet | Role | How it was funded | Who signs |
|---|---|---|---|
| The 40 audit wallets | Public traders picked by a written rule | Not ours. Read only | Nobody |
| The sample wallet in `/judge` | A real public wallet, replayed | Not ours. Read only | Nobody |
| `Er9BAsjGKvAEiBjdUHd9oUfkDTNwL47PW39RRNsR5K26` | The harvest test wallet | Bridged from a Base wallet through Relay, a few dollars in total | The test script's local key, for the staged runs |
| A person's own wallet | The browser harvest | Already theirs | The person, in Phantom, on the live site |

The staged runs bought a token seconds before selling it. They prove the transaction mechanics: the memo, the simulation guard and the account close. They are not real losses and are labelled that way on [/proof](https://lagan-ten.vercel.app/proof) and in the README.

## Sources, dated

Every request Lagan makes to CoinGecko is saved as a real response in `proof/probe`, with its time. Call counts are kept in Redis and shown by `/api/stats`. The audit used 2119 CoinGecko calls for the first six questions and 60962 transfers for Q7.

## The sample wallet

Recorded 2026-12-13T17:17:22.432Z. 204 trades, 2108 transfers, fees read for 141 transactions (100 paid by the wallet itself, 0.000983 SOL in total). Relayer-paid fees are not the trader's cost and are not counted.
