# Red-team log

Three fresh reviewers (no shared context with the build) tested the live site on 12 December 2026. Each report was triaged and acted on.

| Reviewer | Finding | Action |
|---|---|---|
| Rubric judge | The token page showed no headline numbers and its price axis read 0.00 | Added held, basis, marked value and marked loss; price format set to 8 decimals |
| Rubric judge | Raw labels in the lot table and trace (`from_leg`, 19-digit candle values, "raw") | Plain labels, 6 significant digits, "smallest unit" |
| Rubric judge | Ledger rows showed "..." and mixed "no route" wording | "Not quoted", "No route", "No sale possible" |
| Rubric judge | Chart badge time differed from the ledger time | Chart labelled as fetched live |
| Verifier | All POST routes returned 500 on Vercel (external module could not load) | Bundle the Solana library, pin Node 22, retest in production mode |
| Verifier | The memo check ran on a string Lagan built | Parse memos from the compiled transaction |
| Verifier | A top-level System transfer could ride inside the SOL allowance | Refuse any top-level System instruction |
| Verifier | The price floor came from the same source as the swap | Independent CoinGecko floor at half the implied value |
| Verifier | `/api/send` did not require the `lagan:1:` prefix | Prefix and System checks added |
| Verifier | Scan limit applied only to the first window | Per-visitor cap on later windows |
| Verifier | Q3 headline is within 1%, but the miss count uses within 5% | Documented in Known limits |

Not changed: the mobile menu stays behind a button, as is usual. The in-memory rate limit is per instance and is stated as such on the scan page.

Competitor study (nine entries, README and source skim) fed the README structure: a verify transcript, a bugs table, a Known limits section and an equal-size screenshot grid.

## Upgrade 2 review (13 December)

A code review of `b6bcbff` against the strongest Trading entries found four things a judge would catch. Each was fixed and has a test.

| Finding | Action |
|---|---|
| Transfers never reached the ledger | Wallet Transfers feed the lot engine. Inflows and outflows are questions for the person. Held units are reconciled with Wallet Balances |
| The guard did not check the exact bytes | The final transaction is simulated and guarded. A test fails if the signed bytes differ from the simulated bytes |
| The in-memory limiter leaked on serverless | Sliding window in Upstash, memory fallback reported by `/api/status`. Applied to scan, transfers, quote, build, send, balances, price, fees, trace and answers |
| A program resolved through a lookup table | In a v0 message a program id must be a static key. The send route now rejects any instruction whose program index points past the static keys. Test added. Not a defect, with test |
| `rentReclaimedLamports` was a constant | Read from the lamports of the closed account before the simulation |
| No human loop | Review queue, wallet declaration and signed answers |

## Round 4, five reviewers on the live deploy (14 December)

A rubric judge, a ten-minute judge, a code skeptic who read the local checkout (the repository was private) and a CoinGecko maintainer reviewed the deploy of `cf454f8`. A verifier checked mainnet in the earlier round.

| Finding | Action |
|---|---|
| A new USDC account created in the same transaction could be handed to another authority and still pass | The guard now requires a new account to belong only to the wallet, with no delegate or close authority. Tests added |
| Token program instructions were allowlisted but never decoded | Only closing an emptied account to the wallet and SyncNative are allowed. An associated token account may only be created for the wallet. Tests added |
| Lookup tables were taken from the quote response, so the guard could watch the wrong accounts | Tables are read from the chain. More than 100 writable accounts is refused, not truncated |
| The priority fee had no ceiling | Refused above 1,000,000 lamports |
| `/api/answers` GET returned any wallet's saved answers | The read route is removed. The client never used it |
| `/api/tokens`, `/ohlcv`, `/dead` and `/status` had no limit and no server cache | Limits added, and a server cache of 10 minutes for tokens and pools, 60 seconds for candles and 30 seconds for status |
| The scan window cap was 60 on the server, and `/api/transfers` threw a 500 on a bad date | Cap is 24 and a bad date returns 400 |
| Native SOL transfers appeared as a token named 1111 with 10 billion units | Native SOL is cash-like, like wSOL and USDC. It carries no lots and is not reconciled |
| Tamper demos on `/break` and `/demo` showed a missing-balance error as a guard refusal | The demos pick a token the wallet holds, and a run that could not compose says "could not run" |
| `/demo` last step had a dead Next button | It links to the proof |
| `/judge` showed 79 disposals beside 543 review items with no explanation | A line says the realized figure covers disposals with a basis and review items are left out |
| The ledger was rebuilt on every render, and scans read windows one at a time | The ledger is memoized and windows load three at a time, with trades and transfers together |
| The tour card covered the page on a phone | The text is collapsed on small screens and the page has room below |
| README said the limiter covered every route and cited the wrong file for the dead rule | Corrected, and the zero-basis and Jupiter-trust limits are now in Known limits |

Not changed, with reasons:

- A malicious Jupiter route could change between simulation and landing. The minimum output and the independent price floor bound it. This is in Known limits.
- `/api/harvest/send` sends only what the person signed, and checks the program allowlist and the memo. It does not hold funds or keys.
- `balance_raw` for Token-2022 accounts is not reconciled. Low impact on the sample.
- A key-leak check found nothing: the key is read only in server files, and no browser request or response body carried it.

Prior art, searched again on 14 December: the Superteam listing, GitHub and the open web returned no other tax-loss harvest tool built on CoinGecko Wallet Trades for Solana. The nearest were a multi-chain entry on HackQuest that targets Ethereum networks and does not use CoinGecko, a 2023 Solana gains calculator, and commercial tax apps.
