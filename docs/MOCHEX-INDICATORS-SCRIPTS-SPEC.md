# Mochex indicators and scripts (draft)

## Goal

Bring Mochex Charts' indicator discovery and custom-script workflow into the unified Futures chart. The owner excludes POI alerts. Preserve the existing watchlist, trades, journal, auth, layouts, drawings, and replay.

## Behavior

- An indicator catalog is searchable and can apply or remove several compatible indicators at once. Built-ins use Mochex Charts' EMA ribbon, Bollinger, momentum, and channel concepts. Each active indicator plots on the Futures chart and survives reload per symbol.
- A Script Studio supports editing a formula, running it on the chart, naming and saving it, loading a saved script, and removing one. The script contract uses the unified chart's existing `plot()` and technical-analysis helpers. Saved scripts are browser-local.
- The editor also accepts Mochex Charts `function calculate(bars, inputs, ta)` line scripts. Zone-box and strategy-returning scripts report an explicit unsupported-output error until their chart renderers are ported.
- Catalog and scripts remain chart analysis only. No POI alerts, trade writes, Spot data, or strategy execution is introduced.
- Invalid script code shows an error and does not replace previously rendered plots.

## Acceptance

1. Catalog search, apply/remove, and multiple simultaneous overlays work on a signed-in chart.
2. A named custom script saves, loads, runs, and persists after reload.
3. The script engine and catalog have focused unit tests. The full suite, typecheck, build, and signed-in browser checks pass.

## Scope and parity

This is the first script/indicator port, not the full original chart application. It contains seven working trend, volatility, channel, and momentum studies. Original Mochex Charts has additional FVG, order block, sandwich-zone, market-structure, volume-profile, pattern, and strategy studies with custom renderers. Those still need porting. POI alerts remain excluded by owner request.

## Verification (2026-12-03)

- Focused catalog and script tests: 5/5 passed, including every built-in study, separate oscillator panes, Mochex `calculate()` line scripts, and explicit rejection of box-only outputs.
- Full suite: 106/106 passed; `npx tsc --noEmit` and `npm run build` passed. Docker web image rebuilt and started.
- Signed-in browser: selected Bollinger Bands and RSI simultaneously; confirmed chart and oscillator plots, named script save/delete, Mochex `calculate()` run, and indicators restored after reload. After the final rebuild, the Script Studio visibly reported one compiled series and an applied chart result.
