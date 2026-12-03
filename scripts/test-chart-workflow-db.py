"""Disposable integration checks against the named local development database."""
import concurrent.futures
import subprocess
import uuid

container = "supabase_db_workspace"
owner, other, setup, request, failed_request = [str(uuid.uuid4()) for _ in range(5)]
def sql(statement):
    result = subprocess.run(["docker", "exec", "-i", container, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-At"],
                            input=statement, text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr)
    return result.stdout
def as_user(user, statement):
    return sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); {statement} commit;")
def opening(req, source=True):
    return f"public.open_chart_trade('{req}', 'BTC_USDT', 'long', 100,95,110,10,2," + (f"'watchlist','{setup}')" if source else "null,null)")
try:
    sql(f"""begin;
    insert into auth.users(id,email) values ('{owner}','chart-{owner}@example.invalid'),('{other}','chart-{other}@example.invalid');
    insert into public.watchlist_items(id,user_id,symbol,entry_price,stop_loss,take_profit,notes)
      values('{setup}','{owner}','BTC_USDT',100,95,110,'Disposable workflow database verification');
    commit;""")
    as_user(owner, f"""do $test$
    declare first_id uuid; again_id uuid;
    begin
      first_id := ({opening(request)} ->> 'id')::uuid;
      again_id := ({opening(request)} ->> 'id')::uuid;
      if first_id <> again_id then raise exception 'Open retry created a duplicate'; end if;
    end $test$;""")
    alert = sql(f"select id from public.trade_alerts where user_id='{owner}' and chart_request_id='{request}';").strip()
    # Different retry keys for the same setup still resolve to the active trade.
    def open_again(_):
        return as_user(owner, "select " + opening(str(uuid.uuid4())) + ";")
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(open_again, range(2)))
    assert sql(f"select count(*) from public.trade_alerts where watchlist_item_id='{setup}';").strip() == "1"
    as_user(other, f"""do $test$
    begin
      if exists(select 1 from public.trade_alerts where id='{alert}') then raise exception 'Cross-user alert visible'; end if;
      begin
        perform {opening(str(uuid.uuid4()))};
        raise exception 'Cross-user setup was accepted';
      exception when others then
        if sqlerrm = 'Cross-user setup was accepted' then raise; end if;
      end;
    end $test$;""")
    as_user(owner, f"""do $test$
    declare test_id uuid;
    begin
      test_id := ({opening(failed_request, False)} ->> 'id')::uuid;
      begin
        update public.trade_alerts set status='closed',exit_price=null where id=test_id;
        raise exception 'Invalid close succeeded';
      exception when others then
        if sqlerrm = 'Invalid close succeeded' then raise; end if;
      end;
      if (select status from public.trade_alerts where id=test_id) <> 'active' then raise exception 'Close failed to roll back'; end if;
      if exists(select 1 from public.trades where source_trade_alert_id=test_id) then raise exception 'Failed close wrote a journal'; end if;
    end $test$;""")
    def close(_):
        return as_user(owner, f"update public.trade_alerts set status='closed',exit_price=110,closed_at=now(),closed_reason='manual_close',realized_pnl_usd=2,realized_pnl_pct=.2 where id='{alert}' and status='active';")
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(close, range(2)))
    as_user(owner, f"""do $test$
    begin
      if (select count(*) from public.trades where source_trade_alert_id='{alert}') <> 1 then raise exception 'Concurrent close journal count incorrect'; end if;
      if not exists(select 1 from public.trades where source_trade_alert_id='{alert}' and direction='long' and size=.2 and entry_price=100 and exit_price=110) then raise exception 'Journal sizing incorrect'; end if;
      if has_function_privilege('anon','public.open_chart_trade(uuid,text,text,numeric,numeric,numeric,numeric,numeric,text,uuid,text)','EXECUTE') then raise exception 'Anonymous RPC access'; end if;
    end $test$;""")
    as_user(other, f"""do $test$
    declare foreign_account uuid;
    begin
      if exists(select 1 from public.trades where source_trade_alert_id='{alert}') then raise exception 'Cross-user journal visible'; end if;
      insert into public.accounts(user_id,name) values(auth.uid(),'Disposable other account') returning id into foreign_account;
      begin
        insert into public.trades(account_id,source_trade_alert_id,symbol,direction,entry_price,size,entry_time)
        values(foreign_account,'{alert}','BTC_USDT','long',100,1,now());
        raise exception 'Foreign journal source accepted';
      exception when others then
        if sqlerrm = 'Foreign journal source accepted' then raise; end if;
      end;
    end $test$;""")
    print("PASS: retry-safe open; cross-user setup rejection; close rollback; concurrent close creates one linked journal; correct sizing; journal ownership; anonymous RPC denied.")
finally:
    sql(f"""begin;
      delete from public.trades where account_id in (select id from public.accounts where user_id in ('{owner}','{other}'));
      delete from public.trade_alerts where user_id in ('{owner}','{other}');
      delete from public.watchlist_items where user_id in ('{owner}','{other}');
      delete from public.accounts where user_id in ('{owner}','{other}');
      delete from auth.users where id in ('{owner}','{other}');
      commit;""")
    print("Removed all disposable database fixtures.")
