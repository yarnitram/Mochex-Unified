# Phase 0 — Design and Repository Inventory

Status: **draft**, started 2026-12-03. This is the SDD contract to refine before Phase 1 implementation.

## Goal and boundaries

Deliver one authenticated app for watchlist → triggered setups → trades → journal/analytics, with chart layouts, drawings, indicators, and replay. Keep radar, scanners, paper trading, backtesting, broker execution, public sharing, on-chain research, and external webhook features outside the first release.

## Repository baseline

- Target: `git@github.com:yarnitram/Mochex-Unified.git`. Remote was empty at initial inspection.
- Local: `C:/Users/Samjie/ProjectCenter/Mochex-Unified`, initialized with `main` and an unborn working branch `phase/0-design-inventory`.
- No application code, production data, or secrets have been imported.

## Trading source inventory

| Capability | EXMOCHEX entry points | Data boundary |
| --- | --- | --- |
| Watchlist | `src/app/(app)/watchlist/page.tsx`, `src/components/watchlist/`, `/api/watchlist` | `watchlist_items`, `triggered_watchlist_items`, `archived_watchlist_items`, `user_settings` via Supabase. |
| Trigger processing | `scripts/alert-watcher.mjs`, `src/lib/types.ts` (`deriveSmartTriggerDirection`), `/api/triggered-watchlist` | Price crossing, deduplication, and record ownership need a written transition contract. |
| Trades | `src/app/(app)/trades/page.tsx`, `src/components/trades/`, `/api/trade-alerts`, `/api/trades` | `trade_alerts` for active/closed setup trades. |
| Journal | `src/app/(app)/journal/page.tsx`, `src/components/journal/`, `src/lib/data.ts`, `/api/trades` | `accounts`, `trades`, `trade_notes`, `tags`, `risk_settings`. |
| Analytics | Journal UI; `/analytics` redirects to `/journal` | Verify which calculations use `trades` versus `trade_alerts` before promising automatic synchronization. |

Relevant source migrations include `009_trade_alerts.sql`, `012_triggered_watchlist_items.sql`, `015_trades_page_overhaul.sql`, and journal/account migrations to be identified. Copy only reviewed schema into a new isolated database plan.

## Chart source inventory

| Capability | Mochex source | Integration note |
| --- | --- | --- |
| Workspace/grid | `src/app/chart/page.tsx`, `src/lib/chart/multi-chart-grid.ts` | Page uses its own auth hook and browser `localStorage`; replace session boundary. |
| Renderer/drawings | `src/components/chart/TradingViewContainer.tsx`, `src/lib/chart/drawing-math.ts`, `src/components/terminal/DrawingRail.tsx` | Large renderer imports alerts, paper trading, strategy, radar indicators, and market structure; extract a scoped core. |
| Indicators | `src/lib/indicators/ta-math.ts`, `sandbox.ts`, `src/components/terminal/IndicatorsModal.tsx` | Select first-release indicator set and preserve worker isolation where applicable. |
| Replay | `src/lib/replay/replay-engine.ts`, `src/components/terminal/ReplaySimulationPill.tsx` | Replay currently emits ticks used by alerts and paper trading; first release must keep replay read-only against real trades. |
| Datafeed | `src/lib/mexc/client.ts`, `datafeed.ts`, `types.ts`, `/api/mexc/klines` | Core client/types are explicitly MEXC Spot V3. Replace or adapt for MEXC USDT perpetual candles. |

## Proposed contracts to confirm

1. **Identity:** A single Supabase session and ownership boundary for trade records. Chart rendering requires the app session, not PocketBase credentials.
2. **Record flow:** `watchlist item → triggered setup → trade alert/trade → journal trade`. Define IDs and foreign-key or correlation fields so one event cannot create duplicate trades or journal entries. Current source has separate `trade_alerts` and journal `trades`; automatic linking is not yet verified.
3. **Market identity:** Canonical internal symbol plus explicit `market = MEXC_USDT_PERP`. Normalize `BTC_USDT` and `BTCUSDT` at the boundary; never infer Spot from a bare symbol. Timeframes use one mapping, and chart bars use milliseconds internally with conversion to Lightweight Charts seconds at render time.
4. **Chart URL:** `/chart?symbol=<canonical>&interval=<resolution>&source=<record-type>&id=<record-id>` or an equivalent validated route. Return navigation must be safe and preserve the originating record.
5. **Replay:** Historical bars are isolated from live prices and write APIs. Exiting replay restores the live chart without changing watchlist, trade, or journal state.
6. **Persistence:** Trade data persists server-side under user ownership. Chart grid and drawing preferences may remain local for the first release; decide whether layouts must sync across devices before implementation.

## Phase 0 acceptance checks

- [x] Target repository state checked and local Git initialized on a dedicated phase branch.
- [x] Main source routes and chart modules identified.
- [ ] Exact schema and transition map for watchlist → triggered setup → trade → journal written, including idempotency.
- [ ] Chart dependency map separates first-release modules from radar, alert, strategy, and paper trading code.
- [ ] Futures kline and WebSocket payload mapping verified against actual source implementations and representative data.
- [ ] Isolated database/auth strategy and data migration policy documented.
- [ ] Phase 1 unit, integration, typecheck, and build commands chosen and recorded.

## Testing rule

Every implementation task begins with a behavioral spec and ends with meaningful unit tests, relevant integration/flow checks, TypeScript typecheck, and production build where applicable. Record commands and outcomes in the vault handoff. This documentation-only Phase 0 task is checked for file structure and references; no application test suite exists yet.
