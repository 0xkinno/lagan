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

Every request Lagan makes to CoinGecko is saved as a real response in `proof/probe`, with its time. Call counts are kept in Redis and shown by `/api/stats`. The audit used {{audit.cgCalls}} CoinGecko calls for the first six questions and {{q7.transfers}} transfers for Q7.

## The sample wallet

Recorded {{sample.recordedAt}}. {{sample.trades}} trades, {{sample.transfers}} transfers, fees read for {{sample.feesRead}} transactions ({{sample.feesPaidByWallet}} paid by the wallet itself, {{sample.feeSol}} SOL in total). Relayer-paid fees are not the trader's cost and are not counted.
