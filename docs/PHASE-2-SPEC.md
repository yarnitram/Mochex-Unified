# Phase 2 — Chart Workspace

Status: **in progress**, 2026-12-03. Phase 1 database and journal retry gates remain open.

## Required behavior

- Authenticated users open `/chart` on a MEXC USDT perpetual symbol.
- One, two, or four independently selectable panes support `1x1`, `2x1`, `1x2`, and `2x2` layouts. Optional symbol and interval synchronization use the Mochex Charts grid state engine.
- Each pane draws authenticated Futures candles and volume, offers chart drawings and common indicators, and can enter read-only bar replay. Replay must stop live refresh in that pane and restore full live history on exit.
- The datafeed must never silently switch to Spot or generate synthetic candles. Upstream failures must be visible to the user.
- Pane state can persist locally for the first release. Trade, watchlist, and journal data are never changed by chart/replay controls.

## Integration decisions for this phase

- Reuse the pure multi-chart grid state and tests from Mochex Charts.
- Extend EXMOCHEX's existing Futures chart renderer, which already supplies drawing tools and EMA 20/50/100/200. Avoid transplanting Mochex's monolithic renderer because it imports deferred radar, alerts, paper trading, and strategy features.
- Use MEXC Futures `/api/v1/contract/kline/{symbol}` as the candle source. Validate symbol, interval, parallel-array lengths, numeric OHLCV, and strictly ascending timestamps before chart rendering. Fail visibly on upstream errors.
- Keep replay calculations local to the chart; no write APIs are called.

## Acceptance checks

- [x] Four layout presets and pane sync rules implemented; imported grid unit tests pass. Visual interaction remains to be checked with a signed-in session.
- [x] Futures parser unit tests cover valid candles, duplicates, malformed values, and descending timestamps.
- [x] Datafeed has no Spot or synthetic fallback; route tests verify visible 502 errors on upstream failure.
- [ ] Drawings and EMA indicators are rendered by the reused chart component in each pane; manual visual check remains.
- [ ] Replay cutoff, stepping, playback, and exit are implemented without write API calls; manual interaction check remains.
- [x] Unit tests (96/96), TypeScript, and production build pass.

## Verification performed

- Queried MEXC Futures BTC_USDT `Min15` kline endpoint: success, 2,000 candles, UTC-second timestamps.
- Queried the running Next.js API route: HTTP 200, `market: MEXC_USDT_PERP`, BTC_USDT, 2,000 candles.
- `npm test`: 14 suites, 96 tests passed. `npx tsc --noEmit`: passed. `npm run build`: passed with placeholder local Supabase variables.
- A signed-in browser inspection is pending because the isolated development Supabase instance is not connected yet.

## Known dependency

Phase 1 remains in progress until an isolated database flow and close-to-journal idempotency are verified. Phase 2 chart work can be built and tested independently, but cannot mark the entire first release ready.
