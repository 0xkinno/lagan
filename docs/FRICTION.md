# Friction

Notes from building against the CoinGecko API, each one reproduced against the real endpoints (responses in `proof/probe`).

- **Window limit.** Wallet Trades accepts at most a 30-day window. `from` and `to` must be sent as a pair, or the call returns 400. Lagan walks windows backward.
- **Cursor errors.** A cursor that has expired returns 400 with a plain message. Lagan restarts that window and removes duplicates by transaction and token pair.
- **Anomalous fills.** They are hidden unless `include_anomalous=true` is sent. Lagan always sends it, and the audit counts how many there are.
- **Transaction versions.** Some Solana transactions use the v1 format, so a read-back needs `maxSupportedTransactionVersion: 1`.
- **Shared rate budget.** A 500 requests per minute plan is shared by the site and by any audit run, so long audits and live scans can collide. The audit throttles itself.
- **Liquidity events.** The probe pool returned zero remove events, so a pool with a real remove event is still needed to show the dead-pool proof end to end.
