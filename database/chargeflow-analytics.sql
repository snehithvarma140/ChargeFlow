create schema if not exists cf_private;
revoke all on schema cf_private from public, anon, authenticated;
create table cf_private.admin_allowlist (email text primary key);
revoke all on table cf_private.admin_allowlist from public, anon, authenticated;

create table public.cf_usage_events (
 event_id uuid primary key,
 visitor_id uuid not null,
 event_type text not null check(event_type in ('open','install','station_search','route','demo_booking')),
 mode text not null check(mode in ('browser','app')),
 day date not null default (now() at time zone 'Asia/Kolkata')::date
);
create index cf_usage_day_idx on public.cf_usage_events(day);
alter table public.cf_usage_events enable row level security;
revoke all on table public.cf_usage_events from public, anon, authenticated;
grant insert(event_id,visitor_id,event_type,mode) on public.cf_usage_events to anon;
grant select on public.cf_usage_events to authenticated;
create policy cf_anonymous_insert on public.cf_usage_events for insert to anon with check(day = (now() at time zone 'Asia/Kolkata')::date);
create function cf_private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$select exists (select 1 from auth.users u join cf_private.admin_allowlist a on lower(u.email)=a.email where u.id=(select auth.uid()) and u.email_confirmed_at is not null)$$;
revoke all on function cf_private.is_admin() from public, anon, authenticated;
grant usage on schema cf_private to authenticated;
grant execute on function cf_private.is_admin() to authenticated;
create policy cf_admin_read on public.cf_usage_events for select to authenticated using ((select cf_private.is_admin()));

create function public.cf_usage_summary(p_days integer default 30) returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; start_day date := today - (greatest(1, least(coalesce(p_days,30),30))-1); result jsonb;
begin
 if not cf_private.is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 select jsonb_build_object('today',today,'days',coalesce(jsonb_agg(jsonb_build_object(
  'day',d.dt,'visitors',coalesce(v.visitors,0),'browser',coalesce(v.browser,0),'app',coalesce(v.app,0),
  'installs',coalesce(v.installs,0),'searches',coalesce(v.searches,0),'routes',coalesce(v.routes,0),'bookings',coalesce(v.bookings,0)) order by d.dt),'[]'::jsonb))
 into result
 from (select start_day+g as dt from generate_series(0,today-start_day) g) d
 left join (
 select day, count(distinct visitor_id) filter(where event_type='open') as visitors,
 count(*) filter(where event_type='open' and mode='browser') as browser,
 count(*) filter(where event_type='open' and mode='app') as app,
 count(*) filter(where event_type='install') as installs,
 count(*) filter(where event_type='station_search') as searches,
 count(*) filter(where event_type='route') as routes,
 count(*) filter(where event_type='demo_booking') as bookings
 from public.cf_usage_events where day between start_day and today group by day
 ) v on d.dt=v.day;
 return result;
end$$;
revoke all on function public.cf_usage_summary(integer) from public, anon, authenticated;
grant execute on function public.cf_usage_summary(integer) to authenticated;