# SPONSOR_INTEL

Verified against https://docs.coingecko.com/changelog.md and the endpoint pages on 2026-12-12.

## Newest releases and what Lagan uses

| Release | Date (changelog) | Status | Lagan's use |
|---|---|---|---|
| Wallet PnL and Trades by wallet address | 23 Sep 2026 | GA, Analyst plan and above, Solana supported at launch | Trades are the hero. PnL is the independent reconciliation target |
| Wallet Token Balances and Transfers by address | 9 Sep 2026 (EVM) | GA | Not used on Solana before 1 Dec |
| Wallet Token Balances and Transfers for Solana | 1 Dec 2026 | GA | Transfers classify inflows and outflows that are not trades. Native SOL transfers are not supported yet |
| Liquidity Events by Pool Address | 16 Oct 2026 | GA. Solana: PumpSwap and Meteora DAMM v2 | Dead pool proof |
| Trades endpoints: cursor pagination and `trading_period` | 8 Sep 2026 | GA, Analyst plan | Pool trades for receipt pricing |
| Block number and sender address on OnchainTrade | 18 Nov 2026 | GA | Slot anchoring |
| New Pool Field: unique traders | 6 Dec 2026 | GA | Not used, not claimed |

Correction to the planning notes: Wallet Trades and PnL launched 23 September 2026, and Wallet Transfers for Solana launched 1 December 2026. Both dates are from the changelog.

## Contract facts

- Trades: `GET /onchain/networks/{network}/wallets/{address}/trades`. `from` and `to` together, at most 30 days. Omit both for the last 7 days. `include_anomalous` defaults to false. `per_page` 1 to 300. Cursor pagination; an invalid or expired cursor returns 400, restart without it.
- Trade attributes: pool_address, pool_dex, block_number, block_timestamp, tx_hash, tx_from_address, kind, from_token_address, to_token_address, from_token_amount, to_token_amount, price_from_in_usd, price_to_in_usd, price_from_in_currency_token, price_to_in_currency_token, volume_in_usd, is_anomalous. Amounts are decimal strings.
- PnL: `GET /onchain/wallets/{address}/pnl?networks=solana`. Returns total_realized_pnl_usd, total_unrealized_pnl_usd and token_stats with average buy and sell price, buy and sell counts and amounts, realized and unrealized PnL. The method is not documented.
- Transfers: `GET /onchain/networks/{network}/wallets/{address}/transfers`. direction in or out, amount_raw always present, amount may be null, from_address and to_address, decimals.
- Liquidity events: `GET /onchain/networks/{network}/pools/{pool}/liquidity_events`, `kind` add or remove, amounts always positive, volume_in_usd is both tokens combined.
- Auth: header `x-cg-pro-api-key`, base `https://pro-api.coingecko.com/api/v3`.

## Depth ladder

- Shallow: simple price, markets, one token info call.
- Deep: pool OHLCV at minute and second, pool trades by range with anomalous trades, multi-token lookups.
- Newest (Lagan's core): Wallet Trades, Wallet PnL, Wallet Transfers, Liquidity Events, used for a decision a person acts on with money.

## Tax-app import format (Koinly custom CSV, read 2026-12-12)

Universal template. Required: Date (`YYYY-MM-DD HH:mm:ss`), Sent Amount, Sent Currency, Received Amount, Received Currency. Currency accepts `SYMBOL:CONTRACT:SOL` to pin the exact token. Optional columns from the template: Fee Amount, Fee Currency, Net Worth Amount, Net Worth Currency, Label, Description, TxHash. The optional column table did not render on the help page; the names above come from the template and are confirmed against a downloaded template before release.

## Form 8949 (IRS instructions for 2025, read 2026-12-12)

Digital asset transactions with no Form 1099-DA: short-term on Part I with box I, long-term on Part II with box L. Boxes C and F must not be used for digital assets. Column (a) carries the asset name or symbol and the exact units. "VARIOUS" is allowed for column (b) when acquired on several dates.
