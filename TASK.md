# TASK.md: Lagan

Tick `[x]` in the same commit as the work. Each phase ends with: PROGRESS.md updated, commit, push,
Playwright run against the live URL, console clean.

## Phase 0. Repo, identity, safety
- [ ] Create `0xkinno/lagan` (Kinnoski creates the remote; local repo ready); `.gitignore` with `reference/`, `.env*`, `!.env.example` before the first commit
- [x] `git config user.name "0xkinno"` and the noreply email; `.githooks/commit-msg`; `core.hooksPath`
- [x] `.github/workflows/no-claude-attribution.yml` (push and PR); `.claude/settings.json` attribution off
- [x] Move this file, the build instruction and V5 into `reference/`; clone samples into `reference/samples/`
- [x] Next.js app scaffolded (TypeScript strict, Tailwind v4, Framer Motion); deployed empty to the final Vercel URL
- [x] `scripts/reachability.ts` curls every public route after deploy; wired into `npm run deploy:check`
- [x] `scripts/check-copy.ts` (no emoji, no em or en dashes, banned words, no "fictional") in CI

## Phase 1. G0 to G2: rules, sponsor, moment
- [x] `RULES_EXTRACT.md` from the live pages (criteria verbatim, deadline in UTC and WAT, submit form fields)
- [ ] `reference/LANE_MAP.md`: every entry seen in Trading and nearby tracks; confirm no cost-basis entry (R5 check 1)
- [x] `docs/SPONSOR_INTEL.md`: newest CoinGecko releases with dates and GA status, depth ladder, attribution guide read
- [ ] `docs/MOMENT.md`: Maya, the clock, every source opened and dated; IRS Form 8949 box letters verified for 2026
- [x] Tax app import CSV format read from its own docs and recorded

## Phase 2. G3 to G5: discovery, thesis, probe
- [x] `scripts/probe.ts` calls every endpoint in PART 6 on our key; `docs/PLATFORM_PROBE.md` written from real responses
- [x] Wallet Transfers on Solana: supported or not (if not, label the RPC path a local substitute)
- [ ] Liquidity Events on a real PumpSwap pool: shape recorded
- [x] Jupiter Swap API V2 `/build` response shape recorded; zod schema written
- [ ] `docs/DISCOVERY.md`: one real wallet, trades with and without `include_anomalous`, the difference, the delete test
- [ ] `docs/THESIS.md`: five lines, hook, X without Y, primary guarantee, name collision check
- [ ] `reference/BEAT.md` verified against the sample code (G3.5 pass)

## Phase 3. G6: proof plan, pre-registered
- [ ] `proof/plan.json` committed (questions, wallet rule, thresholds); commit hash noted in `docs/PROOF_PLAN.md`
- [ ] `scripts/pick-wallets.ts` run; wallet list and its hash committed before any audit

## Phase 4. Data core
- [x] `lib/coingecko/client.ts` with retries and the durable Redis counter
- [x] `lib/coingecko/wallet.ts` window walk with cursor restart and dedupe; `/api/scan` one window per request
- [ ] Recorded fixtures for tests (no keys needed for `npm test`)
- [x] Trade valuation by the base leg; fees from RPC meta only when the trader paid

## Phase 5. Lot engine
- [x] `lib/ledger` types, lots, FIFO and specific identification, holding period, per-wallet
- [x] Property tests (conservation, no double use, FIFO order, no future lots, time-zone invariance)
- [x] Form 8949 rows; unmatched units raise to REVIEW, never zero

## Phase 6. Receipts and the human loop
- [ ] Receipt pricing from pool trades with the quality gate; candle fallback; REVIEW otherwise; trace refs stored
- [ ] Wallet declaration by signed message (nonce, ed25519 verify); own-wallet transfers never sales
- [ ] Review queue: one question per counterparty, dust grouped; answers saved with signature (local, opt-in Redis)

## Phase 7. Ledger UI
- [ ] `docs/DESIGN.md` written first (tokens, fonts, hero, motion)
- [ ] Landing page with the hero SVG and live countdown; capsule nav with connect and power disconnect
- [ ] `/app` paste or connect; scan streams window by window (tide gauge)
- [ ] `/w/[address]` year summary; token table; `/token/[mint]` candles with trade markers and lots
- [ ] OBSERVED / REVIEW / NOT OBSERVED tags with retrieval time on every figure; CoinGecko attribution everywhere

## Phase 8. Realisable and dead
- [ ] Marked vs realisable loss from a live exit quote
- [ ] Dead pool detection with Liquidity Events; burn-and-close option labelled "not a sale"

## Phase 9. Harvest (simulate only)
- [ ] Identification record, canonical JSON, SHA-256; memo instruction with the wallet as signer
- [ ] Compose memo + Jupiter `/build` + close account; size CU from simulation; bytes <= 1232 enforced
- [ ] Simulation guard with unit tests on recorded responses; decoded refusals
- [ ] Harvest planner UI: FIFO vs specific identification dollar difference; composed tx shown (ix, bytes, CU)

## Phase 10. Mainnet (ask Kinnoski first)
- [ ] Rehearse every harvest by simulation
- [ ] At least 3 confirmed mainnet harvests signed by Kinnoski; read back actual proceeds; reconcile with CoinGecko Wallet Trades
- [ ] At least 1 deliberate guard refusal recorded
- [ ] `proof/runs/harvests-<date>.json` with signature, ix, bytes, CU, rent reclaimed, fees

## Phase 11. Exports
- [ ] Form 8949 CSV, tax-app import CSV with net worth filled, PDF summary with attribution and disclaimer
- [ ] Tamper test: edited export no longer matches the onchain memo hash

## Phase 12. Proof harness
- [ ] `scripts/audit.ts` three-way audit on the committed wallet set; misses by id
- [ ] Counterfactual (listed coins only), anomalous switch, both error directions, checker false positives
- [ ] Fault switch `LAGAN_FAULT` and `/break` page
- [ ] `scripts/facts.ts` writes `docs/FACTS.json`; CI fails on mismatch; README and UI read only from it
- [ ] `/proof` page; counters since launch with start date; cost per wallet

## Phase 13. Judge experience
- [ ] `/judge` preloaded real wallet (recorded run, dated); 60-second walk
- [ ] `/trace/[lotId]`; public lock and caps explained on screen
- [ ] Guided tour (7 steps, keyboard, `?tour=1&render=1`)
- [ ] `docs/JUDGE.md` with 60 s, 3 min, 10 min paths

## Phase 14. Unattended run
- [ ] `/api/cron/watch` (Vercel daily cron + GitHub Actions hourly ping); one unattended run recorded and shown on `/api/status`
- [ ] `/api/status` reports measured probes with timestamps only

## Phase 15. Polish and checks
- [ ] Playwright layout suite on 7 devices, all routes: no overflow, no overlaps, 44 px targets, axe clean, zero console errors
- [ ] Wallet E2E with an injected test wallet on fixtures
- [ ] Design pass 1 from screenshots (`docs/design-changes-1.md`)
- [ ] Design pass 2 from screenshots (`docs/design-changes-2.md`)
- [ ] Lighthouse on the live landing recorded in FACTS
- [ ] Optional second door (MCP or Telegram) only if everything above is clean

## Phase 16. G9 red team
- [ ] Five fresh sub-agents (rubric, ten-minute, CoinGecko maintainer, verifier, skeptic) on the live URL only
- [ ] `docs/REDTEAM_LOG.md` rounds; fix, redeploy, repeat until a clean round
- [ ] R5 check 2: search the gallery, X and GitHub again for entries in this lane; adjust the judge door if one appears

## Phase 17. Docs, video, submission
- [ ] README in the exact order of PART 13, all numbers from FACTS
- [ ] `docs/` set complete (PROOF, EVIDENCE, FINDINGS, FRICTION, SDK_SURFACE with file:line, RISK, ARCHITECTURE)
- [ ] Screenshots captured from the live site (landing, ledger, candles, harvest, proof)
- [ ] Video (2:50 max) recorded from the tour render; uploaded publicly
- [ ] `THREAD.md` drafted for Kinnoski to post, tagging @coingecko_api and @superteam
- [ ] `SUBMISSION_SUPERTEAM.md` mirrors the live form
- [ ] Submitted two hours early (Kinnoski presses Submit); tag `submitted`; deployment frozen

## Phase 18. Upgrade 2
- [x] U1 Transfers in the ledger: inflows, outflows, own-wallet moves, reconcile with Wallet Balances, Q7 (addendum committed before the run)
- [x] U2 Review queue, wallet declaration by signed message, signed answers file, judge path
- [x] U3 Guard on the exact bytes, Upstash rate limits, static program ids test, rent read from the account
- [ ] U4 Mainnet: SPECID harvest and a browser-wallet harvest (needs Kinnoski to approve and sign)
- [x] U5 First paint on /judge, recorded date beside the figures, Open Graph images
- [x] U6 Fees in basis and proceeds, "fee not read" when unread
- [x] U7 `/api/trace` recompute and the Solana Action
- [x] U8 Proof additions, `npm run verify` extended
- [x] U9 Docs, guided tour, layout suite on 7 devices, design passes
- [ ] U10 Red team on the live URL until a clean round
