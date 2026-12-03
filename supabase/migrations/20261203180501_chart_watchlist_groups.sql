begin;
create table public.chart_watchlist_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique(user_id, id),
  unique(user_id, name)
);
alter table public.chart_watchlist_groups enable row level security;
revoke all on public.chart_watchlist_groups from public, anon, authenticated;
grant select, insert, update, delete on public.chart_watchlist_groups to authenticated;
grant all on public.chart_watchlist_groups to service_role;
create policy watchlist_groups_select on public.chart_watchlist_groups for select to authenticated using ((select auth.uid()) = user_id);
create policy watchlist_groups_insert on public.chart_watchlist_groups for insert to authenticated with check ((select auth.uid()) = user_id);
create policy watchlist_groups_update on public.chart_watchlist_groups for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy watchlist_groups_delete on public.chart_watchlist_groups for delete to authenticated using ((select auth.uid()) = user_id);

insert into public.chart_watchlist_groups(user_id, name) select distinct user_id, 'Watchlist' from public.chart_watchlist_tokens;
alter table public.chart_watchlist_tokens add column group_id uuid;
update public.chart_watchlist_tokens t set group_id = g.id from public.chart_watchlist_groups g where g.user_id = t.user_id;
alter table public.chart_watchlist_tokens alter column group_id set not null;
alter table public.chart_watchlist_tokens add constraint watchlist_group_owner foreign key (user_id, group_id)
  references public.chart_watchlist_groups(user_id, id) on delete cascade;
alter table public.chart_watchlist_tokens drop constraint chart_watchlist_tokens_user_id_symbol_key;
alter table public.chart_watchlist_tokens add constraint watchlist_group_symbol_unique unique(group_id, symbol);
alter table public.chart_watchlist_tokens drop constraint chart_watchlist_tokens_symbol_check;
alter table public.chart_watchlist_tokens add constraint chart_watchlist_tokens_symbol_check check (symbol ~ '^[A-Z0-9]{1,30}_USDT$');
alter policy token_watchlist_insert on public.chart_watchlist_tokens with check (
  (select auth.uid()) = user_id and exists (
    select 1 from public.chart_watchlist_groups g where g.id = group_id and g.user_id = (select auth.uid())
  )
);

create function public.ensure_chart_watchlist() returns uuid language plpgsql security invoker set search_path = '' as $$
declare owner uuid := auth.uid(); result uuid;
begin
  if owner is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  select id into result from public.chart_watchlist_groups where user_id = owner order by created_at, id limit 1;
  if result is null then
    insert into public.chart_watchlist_groups(user_id, name) values(owner, 'Watchlist') returning id into result;
  end if;
  return result;
end $$;
revoke all on function public.ensure_chart_watchlist() from public, anon;
grant execute on function public.ensure_chart_watchlist() to authenticated;

create function public.protect_last_chart_watchlist() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  -- Privileged account deletion must still cascade through all owned data.
  if auth.uid() is null then return old; end if;
  perform pg_advisory_xact_lock(hashtextextended(old.user_id::text, 0));
  if (select count(*) from public.chart_watchlist_groups where user_id = old.user_id) <= 1 then
    raise exception 'Keep at least one watchlist';
  end if;
  return old;
end $$;
revoke all on function public.protect_last_chart_watchlist() from public, anon;
create trigger protect_last_chart_watchlist before delete on public.chart_watchlist_groups for each row execute function public.protect_last_chart_watchlist();
notify pgrst, 'reload schema';
commit;
