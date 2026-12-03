begin;
alter table public.trade_alerts add column if not exists chart_request_id uuid;
alter table public.trade_alerts add column if not exists triggered_watchlist_item_id uuid references public.triggered_watchlist_items(id) on delete set null;
create unique index if not exists trade_alert_chart_request_unique on public.trade_alerts(user_id, chart_request_id) where chart_request_id is not null;
alter table public.trades add column if not exists source_trade_alert_id uuid references public.trade_alerts(id) on delete set null;
create unique index if not exists journal_source_alert_unique on public.trades(source_trade_alert_id) where source_trade_alert_id is not null;
alter table public.trades alter column entry_price type numeric(28,10), alter column exit_price type numeric(28,10),
  alter column stop_price type numeric(28,10), alter column size type numeric(28,12);

create or replace function public.validate_journal_alert_owner()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.source_trade_alert_id is not null and not exists (
    select 1 from public.trade_alerts t join public.accounts a on a.user_id = t.user_id
    where t.id = new.source_trade_alert_id and a.id = new.account_id
  ) then raise exception 'Journal source ownership mismatch'; end if;
  return new;
end $$;
drop trigger if exists validate_journal_alert_owner on public.trades;
create trigger validate_journal_alert_owner before insert or update of account_id, source_trade_alert_id on public.trades
for each row execute function public.validate_journal_alert_owner();

create or replace function public.journal_closed_trade_alert()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare account_uuid uuid; journal_uuid uuid; entry numeric; margin numeric; lev numeric; side text;
begin
  if new.status <> 'closed' then return new; end if;
  -- Do not guess links for historical closes. Keep linked closes in sync when edited.
  if tg_op = 'UPDATE' and old.status = 'closed' and not exists (
    select 1 from public.trades where source_trade_alert_id = new.id
  ) then return new; end if;
  entry := coalesce(new.entry_price, new.fired_price);
  margin := coalesce(new.margin_usd, 1); lev := coalesce(new.leverage, 1);
  if entry is null or entry <= 0 or new.exit_price is null or new.exit_price <= 0 or margin <= 0 or lev <= 0
  then raise exception 'Valid trade entry, exit and position size required for journal'; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  select id into account_uuid from public.accounts where user_id = new.user_id order by created_at limit 1;
  if account_uuid is null then
    insert into public.accounts(user_id, name, broker, starting_balance, current_balance)
    values(new.user_id, 'Default', 'Manual', 0, 0) returning id into account_uuid;
  end if;
  side := case when new.stop_loss is not null and new.stop_loss > 0 then
    case when entry >= new.stop_loss then 'long' else 'short' end
    when new.take_profit is not null and new.take_profit > 0 then
    case when new.take_profit >= entry then 'long' else 'short' end
    when new.trigger_direction = 'above' then 'short' else 'long' end;
  insert into public.trades(account_id, source_trade_alert_id, symbol, direction, entry_price, exit_price, size,
    stop_price, fees, entry_time, exit_time, status, leverage)
  values(account_uuid, new.id, new.symbol, side, entry, new.exit_price, margin * lev / entry,
    new.stop_loss, 0, coalesce(new.fired_at, new.created_at, now()), coalesce(new.closed_at, now()), 'closed', lev)
  on conflict (source_trade_alert_id) where source_trade_alert_id is not null do update set
    symbol = excluded.symbol, direction = excluded.direction, entry_price = excluded.entry_price,
    exit_price = excluded.exit_price, size = excluded.size, stop_price = excluded.stop_price,
    entry_time = excluded.entry_time, exit_time = excluded.exit_time, leverage = excluded.leverage, status = 'closed'
  returning id into journal_uuid;
  if journal_uuid is not null then
    insert into public.trade_notes(trade_id, pre_trade_thesis, post_trade_review, screenshot_url, screenshot_urls)
    values(journal_uuid, new.notes, concat_ws(E'\n', 'Closed from unified trade: ' || coalesce(new.closed_reason, 'manual_close'), new.close_notes),
      new.screenshot_url, coalesce(new.screenshot_urls, '{}'))
    on conflict (trade_id) do update set pre_trade_thesis = excluded.pre_trade_thesis,
      post_trade_review = excluded.post_trade_review, screenshot_url = excluded.screenshot_url,
      screenshot_urls = excluded.screenshot_urls;
  end if;
  return new;
end $$;
drop trigger if exists journal_closed_trade_alert on public.trade_alerts;
create trigger journal_closed_trade_alert after insert or update on public.trade_alerts
for each row execute function public.journal_closed_trade_alert();

drop function if exists public.open_chart_trade(uuid,text,text,numeric,numeric,numeric,numeric,numeric,text,uuid);
create or replace function public.open_chart_trade(
  p_request uuid, p_symbol text, p_side text, p_entry numeric, p_stop numeric, p_target numeric,
  p_margin numeric, p_leverage numeric, p_source text default null, p_record uuid default null, p_notes text default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare owner uuid := auth.uid(); prior public.trade_alerts; watch_id uuid; trigger_id uuid; source_symbol text; source_notes text;
begin
  if owner is null then raise exception 'Authentication required'; end if;
  if p_request is null or p_symbol is null or p_symbol !~ '^[A-Z0-9]+_USDT$' or p_side is null or p_side not in ('long','short')
    or p_entry is null or p_entry <= 0 or p_margin is null or p_margin <= 0 or p_leverage is null or p_leverage <= 0
    or p_stop is null or p_target is null or p_stop <= 0 or p_target <= 0
  then raise exception 'Invalid trade plan'; end if;
  if (p_side = 'long' and not (p_stop < p_entry and p_target > p_entry))
    or (p_side = 'short' and not (p_stop > p_entry and p_target < p_entry))
  then raise exception 'Stop and target must match trade direction'; end if;
  -- Serialize opens for this owner, including watchlist/triggered aliases of one setup.
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  select * into prior from public.trade_alerts where user_id = owner and chart_request_id = p_request;
  if found then return to_jsonb(prior); end if;
  if p_source = 'watchlist' then
    select id, symbol, notes into watch_id, source_symbol, source_notes from public.watchlist_items where id = p_record and user_id = owner;
    if not found then raise exception 'Setup not found'; end if;
  elsif p_source = 'triggered' then
    select id, source_item_id, symbol, notes into trigger_id, watch_id, source_symbol, source_notes
    from public.triggered_watchlist_items where id = p_record and user_id = owner;
    if not found then raise exception 'Triggered setup not found'; end if;
    if not exists(select 1 from public.watchlist_items where id = watch_id and user_id = owner) then watch_id := null; end if;
  elsif p_source is not null then raise exception 'Unsupported setup source';
  end if;
  if source_symbol is not null and replace(upper(source_symbol), '_', '') <> replace(p_symbol, '_', '') then raise exception 'Setup symbol mismatch'; end if;
  if watch_id is not null or trigger_id is not null then
    select * into prior from public.trade_alerts where user_id = owner and status = 'active' and (
      (watch_id is not null and watchlist_item_id = watch_id) or (trigger_id is not null and triggered_watchlist_item_id = trigger_id))
    order by created_at limit 1;
    if found then return to_jsonb(prior); end if;
  end if;
  insert into public.trade_alerts(user_id, chart_request_id, watchlist_item_id, triggered_watchlist_item_id, symbol,
    trigger_direction, fired_price, entry_price, stop_loss, take_profit, margin_usd, leverage, order_type, notes, status, fired_at)
  values(owner, p_request, watch_id, trigger_id, p_symbol, case when p_side = 'long' then 'below' else 'above' end,
    p_entry, p_entry, p_stop, p_target, p_margin, p_leverage, 'market', coalesce(p_notes, source_notes), 'active', now())
  returning * into prior;
  return to_jsonb(prior);
end $$;
revoke all on function public.open_chart_trade(uuid,text,text,numeric,numeric,numeric,numeric,numeric,text,uuid,text) from public, anon;
grant execute on function public.open_chart_trade(uuid,text,text,numeric,numeric,numeric,numeric,numeric,text,uuid,text) to authenticated;
revoke all on function public.journal_closed_trade_alert() from public, anon;
revoke all on function public.validate_journal_alert_owner() from public, anon;
notify pgrst, 'reload schema';
commit;
