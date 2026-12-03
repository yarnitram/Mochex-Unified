# Phase 1 — Trading Foundation

Status: **in progress**, 2026-12-03.

## Required behavior

1. A signed-in user manages owner-scoped watchlist setups with entry, stop, target, and trigger direction.
2. A price crossing moves a setup to triggered state exactly once and creates an active trade record.
3. Closing a trade records realized P&L and one linked journal entry, including on retries or partial failure.
4. The journal shows the closed trade and its analytics without manual import.
5. The app connects only to its own configured Supabase instance. Missing configuration fails closed; source production fallback URLs and keys are forbidden.

## Baseline brought into the new repository

- EXMOCHEX source snapshot provides watchlist, trade, journal, auth, and watcher code plus offline unit tests.
- The primary navigation is scoped to Watchlist, Trades, and Journal & Analytics.
- Hardcoded production Supabase fallbacks were removed from the imported client/server/middleware and ancillary services.
- Imported schema and migrations are reference material. They have not been applied to a new database.

## Acceptance checks

- [x] New repository has an isolated source tree and dedicated `phase/1-trading-foundation` branch.
- [x] Source production Supabase URL/key fallback removed.
- [x] Existing offline unit suite passes and TypeScript typecheck passes.
- [ ] A migration path from an empty isolated Supabase database is verified, including auth and RLS.
- [ ] Watchlist → trigger → active trade → close → journal → analytics is tested against that database.
- [ ] Trade close is idempotent and journal linkage survives retries or partial failure.
- [ ] Deferred routes and services are removed or fenced from the first-release app.
- [x] Production build passes after the scoped navigation change (with local placeholder Supabase variables).

## Verification commands

- `npm ci --legacy-peer-deps`
- `npm test`
- `npx tsc --noEmit`
- `npm run build` with isolated nonproduction environment variables

An offline passing suite is necessary but does not satisfy the database flow acceptance checks. Do not mark Phase 1 complete until every unchecked item is verified.
