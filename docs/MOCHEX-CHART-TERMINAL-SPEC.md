# Mochex chart terminal replacement (draft)

## User problem

The `/chart` route currently lays out EXMOCHEX's `InteractiveCandlestickChart` inside bordered cards. It has multi-pane controls, but the chart experience does not resemble the Mochex Charts terminal. The owner wants the chart side to feel and work like Mochex Charts while the unified app keeps watchlist, trades, journal, Supabase login, and MEXC **Futures** data.

## Source contract

Use `C:/Users/Samjie/ProjectCenter/Mochex/src/app/chart/page.tsx` and its `TacticalHeader`, `DrawingRail`, `RightSidebar`, and `TradingViewContainer` as the visual and interaction reference. The first-release scope remains chart layouts, drawings, indicators, and bar replay; PocketBase login, Spot datafeed, radar, paper trading, and backtesting are outside this task.

## Behavior

- `/chart` fills the viewport with a dark Mochex-style terminal. A compact tactical header owns symbol, timeframe, layout, sync, indicator, and replay controls; a left rail owns drawing tools; a right panel shows indicators and chart objects. Each visible pane is primarily chart canvas, with a small identity badge and focus/maximize affordance.
- The terminal keeps the existing safe Futures symbol/interval URL contract and return-to-record link. The linked symbol takes precedence over a saved layout. Pane state and drawings remain local to the browser.
- Drawing rail actions activate the actual canvas tools (select, trendline, ray, rectangle, path, Fibonacci, risk/reward). Indicator controls toggle EMA 20/50/100/200 and open the custom script studio. Replay controls start, step, play/pause, scrub, and exit read-only bar replay in the active pane. Replaying never writes trade records.
- A pane switch routes toolbar actions to that pane. Multi-pane layout and symbol/timeframe sync remain functional; sync toggles live in the right panel. The source Mochex components are adapted rather than copied wholesale because their auth, Spot feed, and adjacent paper/radar modules are coupled to the old app.

## Acceptance checks

1. Signed-in `/chart` shows a full-screen terminal with header, left rail, chart canvas, and right panel. The old EXMOCHEX card toolbar is absent on this route.
2. Active-pane tool, EMA, replay, and symbol/interval controls operate the visible pane. 1x1, 2x1, 1x2, and 2x2 layouts and maximize/restore work.
3. Linked watchlist/trade navigation still opens the right MEXC USDT perpetual symbol and returns to its record.
4. Focused tests, full unit suite, TypeScript check, production build, and signed-in browser checks pass before the branch is considered ready.

## Verification (2026-12-03)

- `npm test`: 15 suites, 101/101 passed. `npx tsc --noEmit`: passed. `npm run build`: passed. Docker web image build and container restart passed.
- Signed-in browser: /chart showed the full-screen terminal with four saved panes, candlesticks and live price, drawing rail, EMA controls, and analysis panel. Switched to 1x1 and 2x1, toggled EMA 100 and pane sync, started replay, stepped forward, exited, selected trend line, and opened Object Tree. The controls reflected each state. The final Docker image was rebuilt and the chart route reloaded successfully.
- The chart terminal is an adapted first-release workspace, not a wholesale port of Mochex Charts' Spot, radar, paper trading, backtest, or broad indicator catalog.
