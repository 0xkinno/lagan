import { z } from "zod";

const str = z.string();
const nstr = z.string().nullable();

export const TradeAttr = z.object({
  pool_address: str, pool_dex: str.optional(), block_number: z.number(), block_timestamp: str, tx_hash: str,
  tx_from_address: str.optional(), kind: str, from_token_address: str, to_token_address: str,
  from_token_amount: str, to_token_amount: str, price_from_in_usd: nstr, price_to_in_usd: nstr,
  price_from_in_currency_token: nstr.optional(), price_to_in_currency_token: nstr.optional(),
  volume_in_usd: nstr, is_anomalous: z.boolean(),
});
export const TradesPage = z.object({
  data: z.array(z.object({ id: str, type: str.optional(), attributes: TradeAttr })),
  meta: z.object({ next_cursor: z.string().nullable() }).optional(),
});
export type TradesPage = z.infer<typeof TradesPage>;

export const TransferAttr = z.object({
  block_number: z.number(), tx_hash: str, direction: z.enum(["in", "out"]), token_address: str,
  amount_raw: str, amount: nstr, block_timestamp: str, from_address: str, to_address: str,
  name: str.nullable().optional(), symbol: str.nullable().optional(), decimals: z.number().nullable().optional(),
});
export const TransfersPage = z.object({
  data: z.array(z.object({ id: str, attributes: TransferAttr })),
  meta: z.object({ next_cursor: z.string().nullable() }).optional(),
});

export const TokenStat = z.object({
  network: str, address: str, name: str.nullable().optional(), symbol: str.nullable().optional(), decimals: z.number().nullable().optional(),
  realized_pnl_usd: nstr, unrealized_pnl_usd: nstr, average_buy_price_usd: nstr.optional(), average_sell_price_usd: nstr.optional(),
  total_buy_count: z.number().optional(), total_sell_count: z.number().optional(),
  total_buy_token_amount: nstr.optional(), total_sell_token_amount: nstr.optional(),
  total_buy_usd: nstr.optional(), total_sell_usd: nstr.optional(),
});
export const PnlResponse = z.object({
  data: z.object({ attributes: z.object({
    total_realized_pnl_usd: nstr, total_unrealized_pnl_usd: nstr, total_tokens: z.number().optional(), token_stats: z.array(TokenStat),
  }) }),
});

export const LiquidityEvents = z.object({
  data: z.array(z.object({ id: str, attributes: z.object({
    block_timestamp: str, kind: z.enum(["add", "remove"]), tx_hash: str,
    base_token_amount: str, quote_token_amount: str, volume_in_usd: nstr,
    base_token_address: str.optional(), quote_token_address: str.optional(),
  }) })),
  meta: z.object({ next_cursor: z.string().nullable() }).optional(),
});
