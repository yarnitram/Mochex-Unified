# Token-only chart watchlist

## Behavior

- The chart List panel opens a Tokens tab for saving symbols only. Existing position-bearing Watchlist records are labeled Setups in this panel.
- Add a typed token (BTC, ETHUSDT, SOL_USDT or SOL/USDT) or save the current chart symbol, without entry, stop, target, margin, direction or leverage.
- Each account owns a persisted token list. Saving the same normalized symbol is idempotent. Clicking a saved token switches the chart and clears unrelated source levels without opening a trade form. Removing a token affects only this list.
- Token saves never create trading watchlist items, triggered setups, alerts, trades, journal entries or exchange orders. Existing setup/trade/journal features retain their behavior.
- Reject malformed/non-USDT symbol input. Show loading, errors, saved/empty state and removal feedback. Read/write/delete require authentication and owner isolation in API and database policies.

## Acceptance

Unit-test symbol normalization/invalid inputs. Run the full unit suite, TypeScript and production build. Against the isolated local database/API verify persistence, duplicate saves, two-user read/delete isolation, forbidden owner spoofing and no trading records after saving tokens. In the signed-in browser add a token, reload, switch the chart from its row, and remove only the disposable token.

## Implementation and verification (2026-12-04)

- Migration `20261203164957_token_only_watchlist.sql` creates `chart_watchlist_tokens` with only ID, owner, normalized symbol and creation time. A unique owner/symbol constraint deduplicates saves. RLS grants authenticated owners select/insert/delete, with no anonymous or update grants. Apply it after the existing workflow migration and before this app version; it has been applied only to the isolated local Docker database.
- `/api/chart-watchlist` provides authenticated list/save/remove. Supplied owner and position fields are ignored; the server derives the owner and writes only the symbol. No trading tables or alert paths are invoked.
- The original chart's List panel defaults to Tokens, with typed add, save-current, chart navigation and remove controls. Existing trading Watchlist records appear under Setups, and the position form's action is labeled Save setup.
- Unit suite: 25 files / 180 tests passed. TypeScript passed. Docker production build/restart passed; web health is healthy.
- `python scripts/test-token-watchlist-http.py`: two disposable local users verified persisted tokens, alias deduplication, invalid input, anonymous denial, API and direct-RLS isolation for reads/deletes, forbidden owner spoofing/updates, separate same-symbol lists and no trading records. Fixtures and sessions were cleaned up.
- Signed-in browser: added ETH without position fields; verified the saved row survived reload and opened the ETH chart with live market data, while trade counts stayed zero. The exact browser fixture was removed through the local test backend, and the browser showed the empty Tokens list after reload.
- Local security advisors found no issue with the token table and reported one inherited `public.create_notification` mutable search-path warning. That existing function was left for the broader production review.
