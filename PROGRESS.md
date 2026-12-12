# PROGRESS

Live URL: https://lagan-ten.vercel.app (Vercel project `lagan`, team kinnoskis-projects)

## Phase 0. Repo, identity, safety. Done locally
- Local repo, author 0xkinno only, commit-msg hook, attribution gate workflow, `.claude/settings.json` attribution off.
- `reference/` (gitignored) holds the build instruction, TASK and 16 cloned sample repos.
- Next.js 16 app (strict TypeScript, Tailwind v4) deployed empty to the final URL; renders in Chromium.
- `scripts/check-copy.ts`, `scripts/reachability.ts` in place.
- Open: GitHub remote `0xkinno/lagan` is created by Kinnoski; push and Vercel git link follow.
- Note: curl from a datacenter IP receives the Vercel security checkpoint page; real browsers do not.

## Phase 1. Done in part
- `RULES_EXTRACT.md`, `docs/SPONSOR_INTEL.md` written from live pages (dates from the changelog). Deadline 15 Dec 23:59 UTC.
- Form 8949 boxes verified for self-custody digital assets: I (short) and L (long).
- Koinly Universal CSV format recorded. Optional columns to confirm against a downloaded template.
- Open: `docs/MOMENT.md` (source pages to open and date), `reference/LANE_MAP.md`.

## Phase 2. Probe done
- Every endpoint answered 200 on our key (`docs/PLATFORM_PROBE.md`, raw bodies in `proof/probe/`).
- Wallet Transfers works on Solana (native SOL not included). Jupiter `/build` shape recorded.
- Anomalous trades are real: one probe wallet had 69 of 300 trades flagged, hidden by default.
- Error messages recorded: bad cursor, one-sided window, window over 30 days all return 400 with plain text.
- Open: liquidity events on a PumpSwap pool with a remove event; DISCOVERY.md; THESIS.md.

## Phases 4 and 5. Core done and tested
- `lib/ledger` (lots, FIFO and specific ID, trade valuation by base leg), `lib/tax/us` (holding period, Form 8949 rows), `lib/solana/memo.ts`, `lib/coingecko` (client with Redis counter, schemas, window walk).
- 21 tests pass, including fast-check properties for conservation, no double use, FIFO order, basis sum and time zone invariance.
