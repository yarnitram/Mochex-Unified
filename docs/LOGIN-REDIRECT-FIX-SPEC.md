# Login redirect fix (draft)

## Failure

In Docker Desktop, the browser uses `http://127.0.0.1:54321` and the server uses `http://host.docker.internal:54321` for the same Supabase stack. Supabase SSR derives its default auth cookie storage key from the URL hostname. After password sign-in, the browser stores a session under one key; the Next.js auth proxy expects another and redirects `/watchlist` back to `/login`.

## Contract

Use one explicit, app-specific cookie storage name for browser, server, and proxy clients, regardless of their API URL. Preserve the separate public/internal URLs and keep the service-role key server-only. The name must not collide with EXMOCHEX or other projects on localhost.

## Acceptance

1. A disposable account can sign in through `/login?next=%2Fwatchlist` and land on `/watchlist` without redirecting back.
2. The proxy recognizes the signed-in user and an unauthenticated visitor still goes to `/login`.
3. Focused and full unit tests, typecheck, and Docker production build pass.

## Verification on 2026-12-03

- Before the fix, a disposable local account returned to `/login?next=%2Fwatchlist` after sign-in. The browser and server clients used different default cookie names because their Supabase URLs had different hosts.
- With the explicit shared cookie name, the same account reached `/watchlist`, stayed there after reload, and signed out to `/login`. The disposable account was then removed.
- An unauthenticated `/watchlist` request still returns 307 to `/login?next=%2Fwatchlist`.
- Focused test: 3/3 passed; full suite: 101/101 passed. `npx tsc --noEmit` and the Docker production build passed. The running web container is healthy.
