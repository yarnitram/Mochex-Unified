# Local Supabase connection (draft)

## Behavior

The browser uses the public local Supabase URL (`http://127.0.0.1:54321`). Server routes and the Next.js auth proxy may use an optional `SUPABASE_SERVER_URL` that is reachable from the app container (`http://host.docker.internal:54321` on Docker Desktop). Both URLs must point to the **same isolated stack**. Without the optional override, server behavior remains the public URL. The service-role key stays server-only.

The local database uses the existing consolidated schema plus migration 034; no source or production database is touched. A local development user can sign in through the app after the URL/key are configured and the web image is rebuilt.

## Acceptance checks

1. Browser and server configuration tests prove the private URL overrides only server-side clients and the public URL still reaches browser code.
2. The isolated local stack passes an Auth health request; the six core tables exist with RLS enabled.
3. The app container reaches the Supabase API, and its web `/login` and Futures kline route respond.
4. `npm test`, `npx tsc --noEmit`, Docker Compose config, and Docker image build pass.
5. A signed-in UI flow remains a separate Phase 4 gate until exercised with a real test account.

## Verification on 2026-12-03

- Started a separate Supabase CLI 3.5.0 development stack through a Linux CLI container because Windows Application Control blocked the native executable. The stack and its data live outside this repository at `C:/Users/Samjie/ProjectCenter/Mochex-Unified-LocalDB/`.
- Applied `supabase/consolidated_schema.sql` and `034_price_alarms.sql` transactionally to that isolated database. Six core tables exist with RLS enabled; no public table has RLS disabled.
- Auth health and a watchlist REST query returned HTTP 200. Two disposable test users signed up; A inserted a watchlist item, B saw zero rows for it, and the test data/users were removed.
- The rebuilt app container is healthy, reaches Auth through its internal URL, serves `/login` with HTTP 200, and returns HTTP 401 for unauthenticated `/api/watchlist`.
- `npm test`: 101/101 passed; `npx tsc --noEmit`: passed; Docker Compose config and image build: passed.
- This local CLI stack is for development only. Signed-in browser workflow, trade-close idempotency, and the remaining Phase 4 gates are still open.
