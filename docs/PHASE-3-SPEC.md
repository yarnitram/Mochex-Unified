# Phase 3 — Connected Trading and Chart Workflow

Status: **in progress**, 2026-12-03. Phase 1 and Phase 2 acceptance gates remain open.

## Behavior

- Active watchlist setups, triggered setups, active trades, and closed trades offer an **Open workspace** action.
- The action opens `/chart` with a validated MEXC USDT perpetual symbol, optional supported timeframe, source record type, and record ID.
- A record link takes priority over a previously saved chart layout for the first pane; the other panes retain their layout state.
- The chart displays a back link that leads to the originating tab and record. Return links are constructed from a fixed route map, never from an arbitrary URL parameter.
- Returning to a paginated list selects the correct tab and page, highlights the record, and scrolls it into view when present.
- Invalid symbols, sources, IDs, or intervals do not create a return link or an external redirect.
- Existing in-row chart preview modals remain available for quick inspection.

## Acceptance checks

- [x] Unit tests cover URL construction, symbol normalization, source/record validation, supported intervals, safe return mapping, and pagination.
- [x] Workspace links exist for active watchlist, triggered setup, active trade, and closed trade rows.
- [ ] Return code selects the matching tab/page and scrolls to the focused row; signed-in interaction check remains.
- [ ] Linked symbol/timeframe override local pane-0 settings, including saved sync state; signed-in interaction check remains.
- [x] Unit tests (100/100), TypeScript, and production build pass. Signed-in interaction remains pending.

## Verification performed

- `npm test`: 15 suites, 100 tests passed.
- `npx tsc --noEmit`: passed.
- `npm run build` with placeholder local Supabase variables: passed.
- Manual signed-in navigation remains pending because an isolated development Supabase instance is not connected.

## Branch

Work is on `phase/3-connected-workflow`, created from `main` and supplied with the unmerged Phase 2 branch through a merge commit. Earlier phase gates remain unverified and are not merged into `main`.
