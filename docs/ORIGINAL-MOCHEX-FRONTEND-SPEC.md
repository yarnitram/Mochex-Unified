# Original Mochex frontend port

The owner rejected the approximation and requested the original Mochex Charts UI/UX. Replace the unified chart route with the actual original workstation page, renderer, header, drawing rail, right sidebar, indicator catalog, Script Studio, replay, layout resizing, and mobile controls. Preserve source structure under an isolated namespace and scope its theme to the terminal.

Integration boundaries: Supabase remains the unified login; MEXC Futures remains the candle and ticker source; existing record-to-chart URLs and return links remain supported. Exclude POI/Radar alerts as previously requested. Do not copy environment files, credentials, production data, or source Git metadata.

Acceptance: compile and typecheck the original components; run existing and focused adapter tests; build the Docker app; compare source and destination UI in a signed-in browser at the same viewport; check drawing menus, indicator catalog, Script Studio, replay and layout controls. Record actual differences and do not claim 100% parity until the comparison supports it.

## Implementation

- Source revision: Mochex commit `5642f5cb3da7f8b15aba586b558d959f94e9056e`. Copied the chart dependency graph under `src/mochex`; the original repository remains unchanged.
- The route mounts the original workstation page, TradingViewContainer, TacticalHeader, DrawingRail, RightSidebar, IndicatorsModal, ScriptStudio, settings dialogs, mobile components, and pure engines. This replaces the earlier approximation, including its limited indicator and drawing implementations.
- Scoped the original Tailwind theme and font families to `.mochex-terminal`. `npm run chart:css` regenerates it before dev/build. Trading screens retain the unified theme.
- `docs/ORIGINAL-MOCHEX-SOURCE-MANIFEST.json` records source hashes: 81/94 files match after namespace replacement. In particular the original renderer, drawing rail, catalog and Script Studio are unchanged after namespace replacement. The 13 edited modules are listed in the manifest.
- Integration edits: Supabase session adapter; Futures candles/tickers/symbols/depth/deals with original millisecond timestamps; original subscription interface backed by Futures polling; removal of POI navigation and Radar alert UI/data; record return link. Removed the original ladder's generated placeholder depth and artificial index value.
- Layouts, chart lists, and ordinary chart alert preferences use browser storage scoped to the signed-in user through a compatibility adapter. This is not the original PocketBase cloud backend; chart alert notification delivery remains unconfigured, and those alerts are labeled Browser. Existing unified watchlist/trades/journal APIs and data are separate.
- Original frontend behavior, including paper simulation and backtest UI, is now present because the owner requested the full frontend. Paper actions remain simulations. Broad production release gates in Phase 4 still apply.

## Verification

- `npx tsc --noEmit`: passed. `npm test`: 23 suites, 175 tests passed, including copied original drawing math, replay, resize/shortcut, and script-store tests plus focused Futures adapter tests.
- Host production build passed. Final Docker production build and web restart passed.
- Signed-in browser at 1561×1253: inspected original header, grouped drawing menus, floating favorites, candle/EMA overlays, original 28-item catalog, Edit Studio dock/Run Sandbox controls, two-pane layout, replay cutoff selector/timeline, and actual Futures depth. Verified Alerts includes All/Chart and no Radar tab. Returned to single-pane live chart and List tab.
- Live proxy smoke checks: 15m, 30m, aggregated 2h and weekly Futures candles each returned 100 requested bars; depth and trades returned real data.
- This verifies a direct source port and inspected interactions. A separate running original deployment was not available for an automated screenshot diff, so exhaustive pixel equality across viewports and every frontend workflow is not asserted.
- Import/adaptation scripts document this one-time migration. They are not runtime or build steps and should not be rerun over an edited port. The source audit script can be rerun to refresh provenance against the original repository.
