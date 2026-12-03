# Unified chart trading workflow

## Behavior

- Watchlist, triggered setup, active/closed trade and journal rows open the original Mochex chart with a validated source record and return link. Linked records select the matching symbol and show entry/stop/target/exit overlays.
- The chart List and Trade panels read the unified Supabase records. Saving a setup, opening a recorded trade and closing it use those records. Chart Buy/Sell buttons open a reviewable recording form; they never place exchange orders. Original paper tools remain explicitly labeled simulations if reachable.
- Opening a setup is retry-safe and retains watchlist/triggered provenance. Closing a trade and creating its journal entry must be atomic and idempotent, including normal Trades-page closes. A duplicate close returns the original result. Failures must be visible.
- Journal Chart actions use the original workspace with a return link, and returning highlights the source journal row. The journal/analytics read the same persisted close result.
- Authenticated ownership applies to every source read/write. Cross-user record IDs are rejected. POI alerts stay excluded.

## Verification

Run focused navigation/API tests, full unit suite, typecheck and production build. Against the isolated local database verify authenticated open/close, one journal row after concurrent duplicate closes, ownership isolation and transaction rollback. Verify the signed-in browser flow from setup through chart/open trade/close/journal and return navigation. Only disposable test records may be cleaned up.

## Implementation and deployment

Apply `supabase/migrations/20261203154426_unified_chart_workflow.sql` after the existing consolidated schema and `034_price_alarms.sql`, before deploying this app version. It adds provenance and unique retry keys, the authenticated `open_chart_trade` RPC, journal ownership checks, and an atomic close-to-journal trigger. Both authenticated and service-role close paths use the trigger; application-level duplicate journal writes were removed from manual close, manual closed insert, edit-close, automatic SL/TP checks, and bot close. Concurrent automatic checks claim only active rows. Editing a linked closed trade updates its existing journal row rather than adding another.

The List panel now reads persisted unified records rather than the original browser-only chart lists. The Trade panel records plans after review, retains source IDs, and closes with an exit/review. Chart header/drawing/DOM actions open that form. Account selection and row focus survive the active journal-to-chart round trip. DOM rows now open the review form with the selected exchange price, and synthetic starter depth was removed. Initial market values start empty until real data arrives; entering Trade refreshes suggested prices without resetting edits on price ticks.

Legacy journal entries are not guessed or backfilled into source links. Archived journal previews retain their existing UI; this task covers the current watchlist, triggered, active/closed trade, and active journal workflow. No exchange execution or POI alerts are added. Chart layouts, drawings, custom scripts and ordinary browser alert preferences retain the original terminal's existing persistence behavior.

## Evidence (local development stack, 2026-12-03)

- Unit suite: 24 files, 178 tests passed; TypeScript passed.
- Disposable authenticated database checks: retry/concurrent setup opens produce one active trade; cross-user setup/journal access and foreign source links are rejected; an invalid close rolls back; concurrent closes produce one linked journal with correct position size; anonymous RPC execution denied.
- Disposable authenticated HTTP journey: Watchlist → triggered setup → chart trade → concurrent close → one journal, with analytics P&L agreement and ownership isolation. Additional manual closed insertion, edit-close, and concurrent automatic SL/TP checks verify one journal per alert.
- Signed-in browser: saved a setup from the original chart, selected its persisted list row, opened and closed a recorded trade, followed the journal link, saw entry 100 / exit 110 / size 0.2 / P&L $2 / +2R, and used Journal's Chart action to reopen the same journal record and return link. Exact disposable records and the test notification were removed. Final browser checks confirmed real depth-row review, header Short review, real market entry suggestions and empty test-record lists.
- Host production build and Docker production build/restart passed. The local app is served at `http://localhost:3015/chart`. Full VPS release review, deferred route scope, dependency review and backup/restore verification remain separate release work.

Re-run `npm test`, `npx tsc --noEmit`, and `npm run build`. With the isolated Docker stack configured, `python scripts/test-chart-workflow-db.py` and `python scripts/test-chart-workflow-http.py` create and clean their own disposable users/data. The HTTP automatic-close check needs a working live MEXC ticker. Do not run these fixture scripts against production.
