# RULES_EXTRACT

Read from the live pages on 2026-12-12 (UTC). Sources: the hackathon hub and the Trading and Financial Markets listing on Superteam Earn.

| Item | Value |
|---|---|
| Event | Long Tail, a two-week Solana hackathon by CoinGecko API and Superteam |
| Our track | Trading & Financial Markets (5 winners) |
| Build window | 1 to 15 December 2026 |
| Deadline | 15 December 2026, 23:59 UTC (16 December, 00:59 WAT). Listing counter on 12 Dec 09:30 UTC showed 3d 14h 34m remaining |
| Results | 22 December 2026 |
| Prizes (this track) | 1st $3,000 USDC + 1-year Lite plan; 2nd $2,000 + Lite; 3rd $1,250 + Lite; 4th and 5th 1-year Analyst plan |
| Entries so far | 386 submissions on the listing |
| API access | Analyst key, 500k calls, 500 RPM, free until 31 Dec. Access form closes 12 Dec 23:59 UTC |
| Webhooks | Not part of hackathon access |

## Track text (verbatim)

"Build tools that help traders, LPs and treasuries find, size, execute and manage positions on Solana. Trading bots, backtesters, risk dashboards, LP planners and execution tools all count. Coingecko API covers tokenized stocks, ETFs and commodities as well as crypto, so your tool can work across both. The numbers must be right and the risk visible. You don't need to show profits."

## What judges look for (verbatim)

- Usefulness: a real problem for a specific user. Would someone use it next week?
- Coingecko data at work: the data drives the product, and it's used well.
- Execution: it works end to end, and a judge can run it from the README.
- Solana integration: meaningful use of Solana: onchain data, wallets, payments, programs, Actions or Blinks.
- Design and demo: clear UX and a clear 3-minute story.
- This track's lens: are the numbers right, and is the risk handled?

## Eligibility

- Built during the hackathon. An existing project may enter only with a new, clearly separate feature built from 1 Dec.
- One project, one track.
- CoinGecko API data must be a core part of the product.
- Must use Solana: onchain data, or a user connects a Solana wallet, signs a transaction, pays, or uses a Solana program.
- Never commit API keys. Leaked keys or fabricated results take an entry out of the running.

## Attribution (brand guide, read 2026-12-12)

- Text: "Data provided by Coingecko", "Price data by Coingecko", "Source: Coingecko" or "Powered by Coingecko API".
- On-chain data is attributed to GeckoTerminal in the guide; Lagan shows both, "Data by CoinGecko API" with a link to https://www.coingecko.com/en/api, and names GeckoTerminal-sourced onchain figures.
- Place it close to the data. Optional UTM: `?utm_source=lagan&utm_medium=referral`.
- Never claim partnership, endorsement or "official data partner".

## Submit

Live app link, public GitHub repo, demo video up to 3 minutes (public link), README with setup steps, `.env.example`, a "How Coingecko API is used" section, a "How Solana is used" section, two to four screenshots or GIFs. Build in public on X, tag @coingecko_api and @superteam.

## Not considered

Slides or mock-ups without a working build; projects that mention CoinGecko without meaningful API use; a template or Builder Kit recipe with a new skin; leaked keys, fabricated results, one project in several tracks.
