begin;
create table public.chart_watchlist_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,30}_USDT$'),
  created_at timestamptz not null default now(),
  unique(user_id, symbol)
);
alter table public.chart_watchlist_tokens enable row level security;
revoke all on public.chart_watchlist_tokens from public, anon, authenticated;
grant select, insert, delete on public.chart_watchlist_tokens to authenticated;
grant all on public.chart_watchlist_tokens to service_role;
create policy token_watchlist_select on public.chart_watchlist_tokens for select to authenticated
  using ((select auth.uid()) = user_id);
create policy token_watchlist_insert on public.chart_watchlist_tokens for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy token_watchlist_delete on public.chart_watchlist_tokens for delete to authenticated
  using ((select auth.uid()) = user_id);
notify pgrst, 'reload schema';
commit;
