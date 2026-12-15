<p align="center">
  <img src="docs/screenshots/mark.svg" width="88" alt="Lagan mark: a lime spar buoy above a waterline" />
</p>

<h1 align="center">Lagan</h1>

<p align="center">
  <a href="https://lagan-ten.vercel.app"><img alt="live site" src="https://img.shields.io/badge/live-lagan--ten.vercel.app-c9f542?labelColor=0c3a33&style=flat-square" /></a>
  <a href="https://github.com/0xkinno/lagan/actions"><img alt="authorship gate" src="https://img.shields.io/badge/authorship_gate-passing-c9f542?labelColor=0c3a33&style=flat-square" /></a>
  <a href="LICENSE"><img alt="licence MIT" src="https://img.shields.io/badge/licence-MIT-c9f542?labelColor=0c3a33&style=flat-square" /></a>
</p>

<p align="center"><b>Every number right, every risk visible: Lagan finds the Solana losses your tax app can't price, and lets your wallet claim them before 31 December.</b></p>

![Lagan landing page](docs/screenshots/landing.png)

Lagan reads your wallet with CoinGecko Wallet Trades and prices every swap at the block it happened, including the long-tail tokens that tax apps leave at $0.00. It then shows what each loss would really book after price impact, and builds one transaction your wallet signs: a memo naming the lot, the sale, and the account close. You leave with Form 8949 lines for your preparer.

<table align="center">
  <tr>
    <td align="center"><b>570 / 570</b><br/>trade prices inside the pool candle</td>
    <td align="center"><b>3285 / 3383</b><br/>tokens within 1% of CoinGecko Wallet PnL</td>
    <td align="center"><b>6</b><br/>confirmed mainnet harvests</td>
    <td align="center"><b>284</b><br/>misses, all published by trade id</td>
  </tr>
</table>

| | |
|---|---|
| **Live app** | [lagan-ten.vercel.app](https://lagan-ten.vercel.app) |
| **Demo video** | [2 minutes 50 seconds on YouTube](https://youtu.be/qbjpdur5sPk) |
| **Judges, 30 and 60 seconds** | [/judges](https://lagan-ten.vercel.app/judges), or open the [sample ledger](https://lagan-ten.vercel.app/judge) |
| **Proof and attack** | [/proof](https://lagan-ten.vercel.app/proof) and [/break](https://lagan-ten.vercel.app/break) |
| **Built with** | CoinGecko API (Analyst plan): Wallet Trades, Token Multi, Pool OHLCV, Liquidity Events, Wallet PnL, Wallet Transfers. Solana mainnet, Jupiter Swap API V2, Next.js, Vercel |
| **Mainnet harvests** | 6 confirmed and finalized, 1 of them signed in Phantom through the live site. All listed [below](#proof-that-could-have-failed) with Solscan links |
| **Lighthouse (mobile, live)** | Accessibility 100, best practices 96, SEO 100 on the landing page. Performance 91 on the landing page, 96 on /proof and 59 on /judge, which computes the whole ledger in the browser. Run in [proof/runs](proof/runs) |
| **Audited on** | 40 wallets, 15988 trades, 584 disposals in 2026, 2119 CoinGecko calls |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/readme-ledger.png" alt="Year ledger with realized, marked and realisable figures" /><br/><sub><b>Ledger.</b> Realized, marked and realisable, each with its source and time.</sub></td>
    <td width="50%"><img src="docs/screenshots/readme-token.png" alt="Pool candles with the wallet's trades marked and the lot table" /><br/><sub><b>Token.</b> Pool candles with your buys and sells, and every lot.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/readme-harvest.png" alt="Harvest planner with the composed transaction" /><br/><sub><b>Harvest.</b> The composed transaction, simulated before you sign.</sub></td>
    <td width="50%"><img src="docs/screenshots/readme-proof.png" alt="Proof page with the audit table" /><br/><sub><b>Proof.</b> Questions fixed before the run, misses listed by id.</sub></td>
  </tr>
</table>

<p align="center"><sub><a href="#the-problem">Problem</a> · <a href="#explore-in-2-minutes">Explore</a> · <a href="#how-it-works">How it works</a> · <a href="#coingecko-api-specifically">CoinGecko</a> · <a href="#how-solana-is-used">Solana</a> · <a href="#proof-that-could-have-failed">Proof</a> · <a href="#known-limits">Limits</a> · <a href="#run-it">Run it</a></sub></p>

## The problem

It is 23:40 on 30 December. Maya opens her tax app. Half her Solana trades have no price. She trades long-tail tokens, so the app falls back to $0.00 for what it cannot find, and her real losses never reach the form.

| What is true | Source |
|---|---|
| Tax apps price from aggregator feeds. Tokens they do not track need a price set by hand, and if it is not set the app assumes $0.00. | [Koinly help center](https://support.koinly.io/en/articles/9490067-market-prices-for-xyz-are-missing) |
| From 1 January 2025 basis is tracked wallet by wallet. | [IRS Rev. Proc. 2024-28](https://www.irs.gov/pub/irs-drop/rp-24-28.pdf) |
| For an unhosted wallet, a specific identification must be made no later than the date and time of the sale. | Treas. Reg. 1.1012-1(j), [Notice 2026-20](https://www.irs.gov/pub/irs-drop/n-26-20.pdf) |
| Net capital losses offset up to $3,000 of ordinary income a year. The rest carries forward. | [IRS Topic 409](https://www.irs.gov/taxtopics/tc409) |

## The solution

1. **Read.** The browser pulls one 30-day window at a time from Wallet Trades with anomalous fills included, and values each swap by its SOL, wSOL, USDC or USDT leg.
2. **Match.** A per-wallet lot ledger matches sales to buys (FIFO, or the lots you name). A sale with no buy is marked REVIEW. A missing basis is never filled with zero.
3. **Quote.** Marked loss uses today's pool price. Realisable loss uses a live Jupiter exit quote after price impact. A pool with a remove-liquidity event and no route is shown as no sale possible.
4. **Ask.** Tokens that arrive or leave outside a trade are questions only you can answer: your own wallet, payment for work, a gift, an airdrop, spam. Your answers are signed with a plain message, never a transaction, and decide what reaches Form 8949. A model never answers.
5. **Name and guard.** The harvest transaction carries a memo with the SHA-256 of your lot identification. Lagan simulates the exact bytes that your wallet will sign and refuses anything unsafe.
6. **Export.** Form 8949 lines (box I short, box L long), a tax-app CSV and a PDF whose footer carries the CSV hash.

What always reaches a person: every REVIEW item, every refusal reason, and the signature itself. Lagan never holds keys and never signs for you.

## Explore in 2 minutes

1. Open [/judges](https://lagan-ten.vercel.app/judges) and pick the 30 or 60 second path.
2. On the [sample ledger](https://lagan-ten.vercel.app/judge), read the three figures: realized, marked loss, realisable today.
3. Click **Open** on a position, then **See sources** on a lot. The trace recomputes the lot from its trade and the pool's minute candle.
4. Go to [/break](https://lagan-ten.vercel.app/break). Flip a fault and watch a check turn red. Press a tamper button to see the guard refuse a real mainnet transaction.
5. Download the Form 8949 CSV from the [demo](https://lagan-ten.vercel.app/demo).
6. Paste any Solana address on [/app](https://lagan-ten.vercel.app/app) to scan your own.

## How it works

```mermaid
flowchart LR
  B[Browser] -->|30-day window| S["/api/scan"]
  S --> CG[CoinGecko Wallet Trades]
  B --> L[Lot engine, runs in the browser]
  L --> Q["/api/quote"] --> J[Jupiter Swap API V2]
  L --> H["/api/harvest/build"] --> R[Solana RPC simulate]
  H -->|guard passes| W[Your wallet signs]
  W --> C[Solana mainnet]
```

One harvest transaction, instruction by instruction:

```
[0] ComputeBudget  set compute unit limit
[1] Memo           lagan:1:<method>:<sha256 of the identification record>   signer: your wallet
[2] Jupiter        swap instructions from /build (allowlisted programs only)
[3] SPL Token      close the emptied token account (only when nothing remains)
    the whole message stays under 1232 bytes
```

```mermaid
sequenceDiagram
  participant U as You
  participant L as Lagan
  participant J as Jupiter
  participant R as Solana RPC
  U->>L: pick a loss and a lot method
  L->>J: build the sale
  L->>R: simulate the exact bytes
  R-->>L: balances before and after
  L-->>U: guard result, or the reason for a refusal
  U->>R: sign in your wallet and send
  R-->>L: confirmed, memo read back
```

## CoinGecko API, specifically

| Endpoint | Job | File |
|---|---|---|
| `/onchain/networks/solana/wallets/{addr}/trades` (include_anomalous) | The hero. Every swap priced at its block. | `lib/coingecko/wallet.ts:11` |
| `/onchain/networks/solana/tokens/multi/{mints}` | Symbol, decimals, listed or not, top pool. | `app/api/tokens/route.ts:12` |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{tf}` | Candles and the Q2 check. | `app/api/ohlcv/route.ts:11` |
| `/onchain/networks/solana/pools/{pool}/liquidity_events` | Proves a pool is dead. | `app/api/dead/route.ts:11` |
| `/onchain/networks/solana/wallets/{addr}/transfers` | Receipts and own-wallet transfers. | `app/api/transfers/route.ts:23` |
| `/onchain/wallets/{addr}/pnl` | Cross-check in the audit (Q3). | `scripts/audit.ts` |

Wallet Trades and Wallet PnL are the newest endpoints in use (changelog 23 Sep 2026). Solana wallet transfers arrived on 1 Dec 2026. Every real response is saved in [proof/probe](proof/probe). Friction we hit while building is in [docs/FRICTION.md](docs/FRICTION.md).

Not used, so not claimed: CoinGecko's MCP server and the public-API coin price feed.

## How Solana is used

- **Wallets.** The browser uses the Wallet Standard (Phantom, Solflare, Backpack). Lagan holds no keys.
- **One atomic transaction.** Memo, swap and account close succeed or fail together.
- **The memo is the identification.** It carries the hash of the lot record, written before the sale, which is how a specific identification is made on the sale date.
- **Simulation guard.** Balance diff, a program allowlist, authority checks and a SOL spend cap, all on the simulated bytes (`lib/solana/guard.ts`). Token program instructions are decoded: the only ones allowed are closing an emptied account to your wallet and SyncNative. A USDC account created in the same transaction must belong only to your wallet. Lookup tables are read from the chain, and the priority fee has a ceiling.
- **Read-back.** After confirmation the site reads the transaction again and checks the memo.
- **No custom program.** Nothing here needs one, so there is no new code to trust.

## What it will not do

- Tell you to sell. It shows numbers and rules.
- Hold keys or move funds. Your wallet signs.
- Fill a missing cost with zero (`lib/ledger/lots.ts`).
- Call a dead token sellable. The page labels a token "No sale possible" only when its top pool has remove-liquidity events from `app/api/dead/route.ts` and no exit route exists (`components/LedgerView.tsx:113`).
- Treat a transfer between your own wallets as a sale (`lib/ledger/classify.ts`).
- Give tax advice.

## Proof that could have failed

The questions, wallet rule and thresholds were committed to [proof/plan.json](proof/plan.json) before the run (commit `5b4f647`). The wallet set was picked by that rule, not by hand. Anyone can re-check it:

| Claim | How to check | Result |
|---|---|---|
| Prices are real | Trade price inside the pool's one-minute candle, widened by 3% (Q2) | 570 of 570 |
| PnL agrees with CoinGecko | Realized PnL per token vs Wallet PnL (Q3) | 3285 of 3383 within 1% |
| Amounts are onchain | Token amount vs the wallet's own balance change (Q1) | 375 of 567 exact. 177 are route intermediates the wallet never held. 15 real differences |
| Long-tail pricing matters | Losses a listed-coins-only pricer leaves unrecorded (Q4) | $557.16 of $667.73 |
| Anomalous fills matter | Trades that `include_anomalous=false` would drop (Q5) | 14 |
| Nothing was wrongly refused | Trades marked REVIEW though a good candle existed (Q6) | 0 |
| Held units match the wallet | Ledger units against CoinGecko Wallet Balances (Q7, added after the first run, committed before it ran) | 92 of 201 holdings exact. Differences are listed |
| Harvests are real | `getSignatureStatuses` on every signature in `proof/runs` | 6 confirmed, finalized (1 signed in a browser wallet, 5 by the test script) |

```text
$ npm run verify
lagan verify
1. pre-registration
  ok   plan.json (5b4f647) was committed before wallets.json (c44231e)
  ok   6 questions registered
2. wallet set
  ok   40 wallets, recorded sha256 06f662108fd6...
3. audit run
  ok   audit used the committed wallet set
  ok   Q2 570/570 inside the candle
  ok   Q3 3285/3383 within 1%
  ok   284 misses published by trade id
3b. Q7, added after the first run
  ok   plan-addendum.json (5cae2aa) was committed before the Q7 run (cf61eb6)
  ok   Q7 recomputed: 92 of 201 exact, 109 differences listed by wallet and mint
4. facts
  ok   docs/FACTS.json matches the runs
5. mainnet harvests
  ok   1 signed in a browser wallet through the live site, 5 signed by the test script's key
  ok   SPECID memo matches the committed record hash (322fd05f2ddc...)
  ok   six signatures, all finalized

all checks passed
```

| Signed by | Token | Method | Signature | Instructions | Bytes | Compute units |
|---|---|---|---|---|---|---|
| Test script key | FLOAT | FIFO | [5x1yFnco...3aDomm](https://solscan.io/tx/5x1yFncoLXiB75BcKWp6xKb3DzchDTuUZ9CfEkHKxtdM8Dw1xXB4mXTQNzq8w3up55hhoQnYiZNTkcP18x3aDomm) | 6 | 1016 of 1232 | 197,179 |
| Test script key | ASI | FIFO | [66jgTK8M...g4CrYL](https://solscan.io/tx/66jgTK8MuUQCQGcg5UPjXD5pWd4jVVjN6tYKa1koXboTFMxS9sH35w5tkVKFW3QyZb9g2RRu3ciiogmBugg4CrYL) | 5 | 972 of 1232 | 239,303 |
| Test script key | MEMECOINER | FIFO | [44uPkSJ7...7YXr7f](https://solscan.io/tx/44uPkSJ7QkKZZYwog8LX7EHvtXQ3eYXH1nAP7nv8fLhz7HXLNxjTMT7GG1SFPQWn2YLcwk4NpgSHJKAaWG7YXr7f) | 7 | 861 of 1232 | 183,077 |
| Test script key | FLOAT | FIFO | [5YSC6X8G...j1jggd](https://solscan.io/tx/5YSC6X8Gsaynm55kVYe1qEedzYNirkYwxzR3sDshDsKP9JG1sdg5hoj38H2G6zwnjmWXKrGewZiUS8Ua9pj1jggd) | 6 | 918 of 1232 | 150,180 |
| Test script key | ASI | SPECID | [4egreSeY...TWqgEB](https://solscan.io/tx/4egreSeYpNrbx1PiKMBNERYU6aFnGDPzb71PgiuGrB28qh2riTu9pGtLNUYEoExFk7c2ZtYQAKYtLY6at3TWqgEB) | 5 | 820 of 1232 | 123,389 |
| Browser wallet (Phantom), live site | UAI | FIFO | [25YfK3sa...vTeAsn](https://solscan.io/tx/25YfK3sahyGMdgWhAmfz2tU8VNBKu1HdoDFBHQ43hJfZ46xvSy2ovPpUgmbpysj3A2e3vqydHDjZocUxQ2vTeAsn) | 6 | 932 of 1232 | 123,246 |

The specific identification run also has a tamper test. One edited field in the exported record gives a different hash from the memo read back from mainnet. The record and the result are in [proof/runs](proof/runs) and on [/proof](https://lagan-ten.vercel.app/proof).

The confirmed harvests are listed in two groups on [/proof](https://lagan-ten.vercel.app/proof) (signed in a browser wallet through the live site, and signed by the test script's key as a staged buy then sale that proves the mechanics only), with bytes, instructions and compute units. The script runs are not real losses. The same page shows a deliberate refusal, `output_below_minimum`, when the minimum output was tripled.

### Bugs the proof found

The mainnet session and two review passes found real defects. Where a test can catch the defect, it lives in [tests/regress.test.ts](tests/regress.test.ts).

| Found by | Defect | Fix |
|---|---|---|
| First mainnet sell, Token-2022 tokens | The Token-2022 program id was mistyped, so the guard could not read those token accounts | Correct id, test against the spl-token constant |
| First mainnet sell, legacy token | A closed account is returned as a zero-lamport System account, and the guard read it as still open | Treat it as closed |
| Production deploy | Vercel could not load the Solana library as an external module, so every POST route returned 500 | Bundle it, pin Node 22 |
| Review of the guard | The memo check ran on a string Lagan built, not on the transaction | Parse the memo from the compiled instructions |
| Review of the guard | A top-level System transfer could ride along inside the SOL allowance | Refuse any top-level System instruction |
| Review of the guard | The only price floor came from the same source that builds the swap | Add an independent CoinGecko floor |
| Code review of the build | The guard simulated a transaction at one compute limit and returned a different one | Simulate the final bytes and fail a test if their hash differs |
| Code review of the build | Transfers never reached the ledger, so an inflow that was later sold had no basis | Feed Wallet Transfers into the lot engine and ask the person |
| Code review of the build | The in-memory rate limit leaked across serverless instances | Sliding window in Upstash on every route that spends a call, and a server cache for token, candle and pool reads |

## Known limits

- **Multi-hop routes.** Wallet Trades lists each hop. Intermediate tokens the wallet never held appear as trades with a net change of zero. The lot engine orders acquisitions before disposals in the same second so they cancel, but the raw counts in the audit show them.
- **Q1 and Q7 differences.** 15 trades differ from the onchain amount, and 109 token holdings differ from the wallet balance. In the sample wallet several differ by about 1%, the size of a token transfer fee, which suggests CoinGecko reports the gross amount. That is a reading, not a proof. They are listed by id.
- **Wallet Transfers history is short.** The endpoint returned nothing before about 30 November 2026 for the wallets we probed, so older moves between wallets are not visible. Lagan says so on the token page instead of guessing.
- **Q3 misses.** 92 tokens differ from CoinGecko Wallet PnL by more than 5%. Lagan uses lots, CoinGecko uses average cost, so they can differ on partial sells.
- **Token-2022 accounts** with extensions are not closed, so their rent stays in the account.
- **Very busy wallets** are slow: the browser reads one 30-day window at a time and the public site caps scans per visitor.
- **Native SOL** is treated as cash, like wSOL and USDC. Lagan tracks no lots for it.
- **Units moved in from a wallet that was not scanned** start with a zero basis and a REVIEW flag, so they never reach Form 8949 until you answer.
- **Scan time.** A wallet with a year of history takes about a minute, because the browser reads 30-day windows three at a time.
- **The guard trusts Jupiter's route.** It checks the simulated result, the instructions and the accounts, not the route itself, so a route that changes between simulation and landing is bounded only by the minimum output and the independent price floor.
- **Past sales** are always FIFO. Specific identification only applies to sales Lagan builds, because the memo must exist at the time of the sale.
- **Not covered:** DeFi positions, staking, wallets that other wallets pay fees for, and non-US tax rules.

## What is live, substituted, designed

| Part | State |
|---|---|
| Wallet scan, lot engine, ledger, token candles, trace | Live |
| Exit quotes, dead-pool check | Live |
| Harvest build, simulation and guard | Live on mainnet simulation |
| Signing and confirmation | Live; confirmed runs are listed in `proof/runs` |
| `/judge` sample | Recorded replay of a real public wallet, dated on the page |
| Form 8949 CSV, tax-app CSV, PDF | Live, client side |
| Review queue, signed wallet declaration, signed answers file | Live. Saved on the device, and in Upstash when the person asks |
| Transfers in the ledger, held units against Wallet Balances | Live. Wallet Transfers history starts about 30 November 2026 |
| Receipt pricing | Pool minute candle at the block, else REVIEW. The pool trades endpoint serves only 24 hours, so the trade-based gate in `lib/pricing/quality.ts` is not used for history |
| Fees in basis and proceeds | Live, read from transaction meta. An unread fee says so |
| Harvest signed from a person's own browser wallet | Live. One mainnet run through the site with Phantom, on a real near-worthless position |
| Specific identification harvest on mainnet, with tamper test | Live. One run, signed by the test script's key, listed on /proof |
| Wallet with no swaps | Shows what it read and says there is nothing to harvest |

## Risk

A user loses only network fees on a harvest she signs, plus the slippage bound she sees before signing. A token with no live pool cannot be sold, and Lagan says so instead of quoting it. Reading a wallet is public data only. Details in [docs/RISK.md](docs/RISK.md).

## Judging criteria map

| Criterion | Where to look |
|---|---|
| Usefulness: a real problem for a specific user | [The problem](#the-problem), the year ledger and the review queue on [/judge](https://lagan-ten.vercel.app/judge) |
| CoinGecko data at work | [CoinGecko API, specifically](#coingecko-api-specifically). Wallet Trades prices every lot, and the audit checks it against pool candles and Wallet PnL |
| Execution: works end to end, runnable from the README | [Run it](#run-it), then the [demo](https://lagan-ten.vercel.app/demo). One browser-signed harvest is on mainnet |
| Solana integration | [How Solana is used](#how-solana-is-used): one atomic transaction, memo identification, simulation guard, read-back |
| Design and demo | The [demo video](https://youtu.be/qbjpdur5sPk), the [screenshots](#the-problem) above and the guided tour at `/?tour=1` |
| Numbers right, risk handled | [Proof that could have failed](#proof-that-could-have-failed), [Known limits](#known-limits), [/break](https://lagan-ten.vercel.app/break) |

[docs/JUDGE.md](docs/JUDGE.md) lists the test and file behind each row.

## Run it

```bash
git clone https://github.com/0xkinno/lagan && cd lagan
npm install
cp .env.example .env.local   # add COINGECKO_API_KEY and SOLANA_RPC_URL
npm test
npm run dev
npm run verify               # re-check the published proof
npm run facts                # rebuild docs/FACTS.json from the committed runs
```

## Disclosures

Built by 0xkinno from 1 December 2026. Maya is an illustrative user. Not tax advice. Data by [CoinGecko API](https://www.coingecko.com/en/api?utm_source=lagan&utm_medium=referral). Lagan is not affiliated with or endorsed by CoinGecko.

## Docs

[Moment](docs/MOMENT.md) · [Sponsor intel](docs/SPONSOR_INTEL.md) · [Platform probe](docs/PLATFORM_PROBE.md) · [Proof plan](docs/PROOF_PLAN.md) · [Findings](docs/FINDINGS.md) · [Friction](docs/FRICTION.md) · [Design](docs/DESIGN.md) · [Architecture](docs/ARCHITECTURE.md) · [Risk](docs/RISK.md) · [Judge map](docs/JUDGE.md) · [Security](SECURITY.md)

## Licence

MIT. See [LICENSE](LICENSE).
