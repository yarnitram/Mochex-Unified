# Docker deployment specification (draft)

## Goal

Run Mochex Unified's Next.js web app and optional alert watcher as containers on one Linux VPS beside the **official, separately versioned self-hosted Supabase Docker stack**. Caddy terminates HTTPS for the app and the public Supabase API. Supabase Studio, Postgres, and the service-role key stay private. This is deployment preparation; it does not clear the open Phase 4 release gates.

## Inputs and boundaries

- Owner supplies two DNS names pointing to the VPS, server access, and a capacity check (Supabase recommends at least 4 GB RAM and 40 GB SSD; 8 GB RAM and 80 GB SSD or more is preferred).
- Owner configures the official Supabase self-hosting stack with its own generated secrets, persistent database/storage, mail delivery, and backup policy. No credentials enter this repository.
- Deployment variables live only in ignored `deploy/docker.env`; the committed example contains placeholders.
- `NEXT_PUBLIC_SUPABASE_URL` and its public anon key are embedded at build time and provided again at runtime. The service-role key is runtime-only and is never passed as a build argument or to the web browser.
- The official Supabase compose release is installed and updated independently. Do not use the Supabase CLI local-development stack as a public production service.

## Acceptance checks

1. `docker compose --env-file deploy/docker.env -f compose.yaml config --quiet` succeeds with populated values.
2. `docker compose ... build web` succeeds and the image starts on an isolated test port.
3. The app container answers `/login`; the watcher is disabled by default until schema/RLS and trade idempotency gates are cleared.
4. Public HTTPS app and API hostnames route to the correct services; no database, Studio, or service-role credential is publicly reachable.
5. Existing tests, typecheck, and production build pass. A real isolated Supabase test must still verify schema/RLS and the signed-in journey before release.
6. Review the production dependency audit before deployment; a passing image build alone is insufficient for release.
