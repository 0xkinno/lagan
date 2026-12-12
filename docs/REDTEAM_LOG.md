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
