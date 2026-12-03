# Phase 4 — Release candidate review

Status: **blocked; not release ready**. Reviewed 2026-12-03 on `phase/4-release-candidate` from `main` (`a73e859`). This review is a draft until the runtime gates pass.

## Release contract

The first release must let one signed-in user complete watchlist → one trigger → active trade → close → one journal entry → analytics. Each record must open the matching MEXC USDT perpetual chart and return to its source. All four chart layouts, drawings, EMA indicators, and replay must work without PocketBase. User data must be isolated by Supabase RLS. The source projects and production data must remain untouched.

## Evidence collected

| Check | Result | Limit |
| --- | --- | --- |
| `npm test` | 15 files, 100/100 passed | Unit tests do not exercise a real database or browser session. |
| `npx tsc --noEmit` | Passed after the build completed | Running it concurrently with Next build raced on generated `.next/types`; the sequential rerun passed. |
| `npm run build` | Passed with local placeholder Supabase URL/key | Placeholder credentials cannot sign in. Build still exposes deferred EXMOCHEX routes. |
| `GET /login` | HTTP 200 on local port 3015 | Authentication was not exercised. |
| `GET /api/mexc/kline?symbol=BTC_USDT&interval=15m` | `MEXC_USDT_PERP`, 2,000 candles | Live datafeed smoke check only. |
| Source configuration | No `.env.local`; no production Supabase fallback in the browser/server client | No isolated development Supabase instance is configured. |
| Supabase CLI | npm launcher failed with `spawn UNKNOWN`; downloaded official Windows binary was blocked by Application Control | Schema migrations, RLS, and signed-in flows could not be run. |

## Blocking acceptance checks

1. Apply the schema to an **isolated** Supabase development instance and verify migrations and owner-scoped RLS with two test users. Never use the EXMOCHEX production project for this test.
2. Make trade close and journal creation transactional or durably idempotent. The current `/api/trade-alerts/close` updates `trade_alerts` and then inserts into `trades` separately. A failed second write or retry can leave a missing or duplicate journal entry. Test retries and a forced journal-write failure.
3. Complete the signed-in sample journey and verify realized P&L and journal analytics against the database.
4. Manually test 1x1, 2x1, 1x2, and 2x2 layouts, pane independence, drawings, EMA overlays, replay during refresh, and symbol/timeframe changes.
5. Test active watchlist, triggered setup, active trade, and closed trade links into the Futures chart and back, including a record on a later page and a saved multi-pane layout.
6. Resolve the first-release indicator catalog and remove or fence deferred copied routes and background services. The production build currently includes admin, alarms, screener, sharing, webhooks, and other out-of-scope surfaces.
7. Finish the Phase 0 market/dependency/migration contract, then rerun tests, typecheck, build, and this operator walkthrough on the release branch.

## Operator walkthrough after an isolated database is ready

1. Configure ignored `.env.local` for the isolated instance and start `npm run dev` from this repo; use `http://localhost:3015`.
2. Sign in as test user A. Create a watchlist setup with a test Futures symbol, entry, stop, and target. Confirm live price and a single crossing trigger.
3. Open the triggered setup as a trade, close it at a known exit price, retry the same close request, and verify exactly one linked journal entry and correct realized P&L/analytics.
4. Open each source record in the chart, verify the Futures market/symbol/interval, then return and confirm row focus and pagination.
5. Exercise the four chart layouts, drawings, EMA indicators, and replay. Confirm replay never changes a live trade record.
6. Sign in as test user B and verify A's watchlist, alerts, trades, accounts, and journal data are unavailable through both UI and API.

Do not merge this branch into `main` or call it a release candidate until all blocking checks pass.
