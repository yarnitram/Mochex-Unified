<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Mochex Unified workflow

- Work on a dedicated `feat/`, `phase/`, `fix/`, `perf/`, `refactor/`, or `chore/` branch for every task or feature. Start from `main` when the prior phase is verified and merged; keep unfinished phase work on its own branch.
- Specify behavior and acceptance checks before implementation. Run meaningful unit tests, TypeScript typecheck, and production build for code changes.
- After every task, refresh `C:/Users/Samjie/CommandCenter/02 - Projects/Active/Mochex-Unified/handoff.md`; update its `memory.md` for durable owner-approved decisions.
- The owner authorized committing and pushing each task or feature to GitHub. Push the task branch after checks. Merge into `main` only after its acceptance gates pass.
- Keep credentials and production data out of Git. The two source projects remain separate.
