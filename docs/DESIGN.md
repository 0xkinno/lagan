# DESIGN

Concept: a harbour master's tide table crossed with an accountant's ledger, printed on grey magazine paper. Calm, exact, quietly luxurious. Light first. Dark bands only for the nav and the closing section.

## Tokens

| Token | Hex | Job |
|---|---|---|
| paper | #EDECE6 | page ground with a faint fibre noise (SVG turbulence at 3%) |
| sheet | #F8F7F2 | plates |
| ink | #111513 | text |
| buoy | #C9F542 | the one accent per view: primary action, the buoy, a highlighted figure. Never body text on paper |
| brine | #0C3A33 | nav capsule, closing band, up candles |
| signal | #6B57F5 | onchain and OBSERVED badges only |
| rust | #B9461A | refusals, REVIEW, dead pools |
| rule | rgba(17,21,19,.12) | hairlines |

## Type

Display Instrument Serif (regular and italic, tracking -0.02em). Text Hanken Grotesk (Satoshi when self-hosted, never Inter). Numbers and labels JetBrains Mono, tabular figures, uppercase tracked eyebrows (0.12em).

## Components

- Capsule nav: floating, radius 14, brine glass, hairline inner border. Connect pill in buoy; once connected, short address plus a power icon that disconnects. Sheet on phone.
- Plates: sheet, 1 px hairline, radius 12, four corner ticks. On hover a buoy radial glow follows the pointer and the plate lifts 2 px.
- Figures: large mono numerals, hairline underline, source tag beside them: `OBSERVED  CoinGecko  14:02 UTC`.
- States designed as carefully as success: scanning (tide gauge), REVIEW, dead pool, refused by the guard, waiting for signature, confirmed.
- Charts: lightweight-charts candles from pool OHLCV on paper, brine up, ink down. Buys as buoy arrows below the bar, sells as ink arrows above.

## Hero

Cross-section at the waterline drawn in hairlines. A lemon spar buoy bobs above a ruled ledger line. Below it a tethered stack of three crates, each face a lot tag. The rope rises and becomes the wick of one candle. Pointer parallax max 8 px. The art never sits under body copy or CTAs.

## Motion

Spring entries with 60 ms stagger, scroll reveals, buoy bob (2.4 s), gauge fill. One signature motion: on a confirmed harvest the crate drops below the waterline and the buoy lights. All motion off under prefers-reduced-motion.

## Checks

Seven devices, every route: no horizontal scroll, no overlap between headline, CTAs, nav and the hero art, 44 px targets, axe clean, zero console errors. Two logged design passes from screenshots.
