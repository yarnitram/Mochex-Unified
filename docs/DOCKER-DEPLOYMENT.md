# One-VPS Docker deployment

This repository packages the Mochex Unified **web app**, optional alert watcher, and Caddy HTTPS proxy. Install the [official self-hosted Supabase Docker stack](https://supabase.com/docs/guides/self-hosting/docker) beside it on the same Linux VPS. Keep the official stack at a pinned `self-hosted/v*` release; do not copy its service definitions into this repository or expose the local Supabase CLI development stack to the Internet.

## Local container smoke test

For a web-only check on a development PC, copy `deploy/docker.env.example` to the ignored `deploy/docker.env`, set `NEXT_PUBLIC_SUPABASE_URL` to the isolated test API URL, and set its public anon key. Stop any process already listening on port 3015, then run `docker compose --env-file deploy/docker.env -f compose.yaml build web` and `docker compose --env-file deploy/docker.env -f compose.yaml up -d web`. Open `http://localhost:3015/login`; use `docker compose --env-file deploy/docker.env -f compose.yaml ps` to check health. Rebuild when either public setting changes because Next.js embeds it during build. Placeholder settings can verify page rendering and public market data only; sign-in needs a running isolated Supabase backend. When Supabase runs on Docker Desktop's host and the browser URL is `http://127.0.0.1:54321`, set `SUPABASE_SERVER_URL=http://host.docker.internal:54321` so the app container reaches the same stack. Leave the override empty when the public URL is reachable from both browser and container.

**Release status:** the local database ownership checks, atomic/idempotent closes, and signed-in chart-to-journal journey now pass; see [UNIFIED-CHART-WORKFLOW-SPEC.md](UNIFIED-CHART-WORKFLOW-SPEC.md). Full production release review, inherited route scope, dependency review, and backup/restore acceptance remain open. Local verification does not constitute a VPS production deployment.

## What the owner needs to provide

- A Linux VPS with Docker Engine and Compose, DNS names for app and Supabase API, and ports 80/443 reachable for HTTPS. Supabase's current guide lists 4 GB RAM, 2 CPUs, and 40 GB SSD as a minimum for its full stack; 8 GB RAM, 4 CPUs, and 80 GB SSD or more is recommended.
- An email provider/SMTP settings for Supabase Auth; OAuth credentials only if those sign-in methods are wanted.
- A backup destination and retention policy for the VPS database and Storage files. Self-hosted Supabase does not include managed backups.
- Access to the VPS for deployment. Generate all Supabase secrets **on the VPS**; do not send service-role keys or database passwords in chat or commit them.

## Install Supabase on the VPS

Follow the official guide to install its pinned Docker release and generate secrets. Its production Compose stack is separate from this app. Set its public URLs to:

```text
SUPABASE_PUBLIC_URL=https://api.example.com
API_EXTERNAL_URL=https://api.example.com/auth/v1
SITE_URL=https://app.example.com
```

Replace both domains with the owner's DNS names. Allow `https://app.example.com/auth/callback` in the Supabase Auth redirect configuration. Configure SMTP, generated keys, persistent database/Storage paths, and backups following the upstream guide. **Bind the official `api-gw` port 8000 to `127.0.0.1`** (rather than all interfaces) so only Caddy reaches it. Bind any published Postgres/pooler ports to loopback or remove those mappings if external database access is unnecessary. Do not publish Studio through Caddy; `deploy/Caddyfile` forwards only Auth, REST, Storage, and Realtime API paths.

The upstream `self-hosted/v0.8.6` Compose service is named `api-gw` and publishes `${API_GW_HTTP_PORT:-${KONG_HTTP_PORT:-8000}}:8000/tcp`. Change that host-side binding to `127.0.0.1:${API_GW_HTTP_PORT:-${KONG_HTTP_PORT:-8000}}:8000/tcp` in the installed upstream release. Recheck this service name and mapping whenever upgrading Supabase.

## Apply the application schema

On a fresh isolated database, apply `supabase/consolidated_schema.sql`, then `supabase/migrations/034_price_alarms.sql`, then the timestamped migrations in order: `20261203154426_unified_chart_workflow.sql`, `20261203164957_token_only_watchlist.sql`, and `20261203180501_chart_watchlist_groups.sql`. Use `psql -v ON_ERROR_STOP=1 -f <file>` through the stack's private database connection. On an existing database, apply only migrations not yet applied. Apply them before deploying this app version: trade closes rely on the atomic journal trigger, and the saved Tokens list needs its separate owner-scoped table. Verify the isolated workflow and token-watchlist checks before promoting the reviewed migrations to a backed-up production database.

## Configure and start the app

```sh
cp deploy/docker.env.example deploy/docker.env
# Edit deploy/docker.env with the real domains and keys from the isolated stack.
docker compose --env-file deploy/docker.env -f compose.yaml config --quiet
docker compose --env-file deploy/docker.env -f compose.yaml build web
docker compose --env-file deploy/docker.env -f compose.yaml --profile proxy up -d web proxy
```

The anon key and public API URL enter the browser build. Changing either requires rebuilding the web image. The service-role key enters only the running container environment. Keep `deploy/docker.env` private and mode `600` on the VPS. The app binds only `127.0.0.1:3015`; Caddy uses Linux host networking to reach it and the loopback Supabase gateway, and obtains certificates for the two DNS names. If another reverse proxy already owns ports 80/443, omit the `proxy` profile and route the two domains there instead.

The watcher is **disabled by default** while the trade and schema acceptance gates are open. After they pass, start it once with:

```sh
docker compose --env-file deploy/docker.env -f compose.yaml --profile watcher up -d watcher
```

Do not run multiple watcher replicas against the same database unless its trigger claim behavior has been verified under concurrency.

## Verification and operations

```sh
docker compose --env-file deploy/docker.env -f compose.yaml ps
curl -f https://app.example.com/login
curl -f https://api.example.com/auth/v1/health
docker compose --env-file deploy/docker.env -f compose.yaml logs --tail=100 web
```

Replace the domains. Apply and verify this repository's schema/migrations on an **isolated** Supabase stack before promoting to production. Test two-user RLS, the sample watchlist-to-journal journey, chart interactions, and the signed-in workflow acceptance checks. Back up both the database and Storage, then test a restore. Never use `docker compose down -v` or Supabase's `reset.sh` on a stack with data.

For updates, pull a reviewed app commit, rerun tests/typecheck/build, rebuild `web`, then recreate only the app services. Upgrade the official Supabase stack using its own [update procedure](https://supabase.com/docs/guides/self-hosting/updating), after a backup and release-note review.
