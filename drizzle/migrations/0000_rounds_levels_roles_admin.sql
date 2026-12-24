create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  game text not null check (game in ('sudoku','memory','maths','spot')),
  level smallint not null check (level between 1 and 5),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  outcome text not null check (outcome in ('completed','quit')),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  mistakes integer not null default 0 check (mistakes >= 0),
  hints_used integer not null default 0 check (hints_used >= 0),
  created_at timestamptz not null default now()
);
create index rounds_user_ended_idx on public.rounds (user_id, ended_at desc);
create index rounds_game_level_idx on public.rounds (game, level);
grant select, insert, delete on public.rounds to authenticated;
grant all on public.rounds to service_role;
alter table public.rounds enable row level security;
create policy "Players read their own rounds" on public.rounds for select to authenticated using (user_id = (select auth.uid()));
create policy "Players add their own rounds" on public.rounds for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Players delete their own rounds" on public.rounds for delete to authenticated using (user_id = (select auth.uid()));

create table public.player_levels (
  user_id uuid not null default auth.uid(),
  game text not null check (game in ('sudoku','memory','maths','spot')),
  level smallint not null default 1 check (level between 1 and 5),
  clean_streak smallint not null default 0,
  hard_streak smallint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);
grant select, insert, update, delete on public.player_levels to authenticated;
grant all on public.player_levels to service_role;
alter table public.player_levels enable row level security;
create policy "Players read their own levels" on public.player_levels for select to authenticated using (user_id = (select auth.uid()));
create policy "Players add their own levels" on public.player_levels for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Players change their own levels" on public.player_levels for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Players delete their own levels" on public.player_levels for delete to authenticated using (user_id = (select auth.uid()));

create type public.app_role as enum ('admin', 'user');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "People read their own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- The owner's account becomes admin once its email is confirmed. Never blocks sign-up.
create or replace function public.grant_owner_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.email_confirmed_at is not null and lower(new.email) = 'akshay.a.bohra@gmail.com' then
      insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
    end if;
  exception when others then
    null;
  end;
  return new;
end $$;
revoke execute on function public.grant_owner_admin() from public, anon, authenticated;
create trigger grant_owner_admin_on_confirm
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.grant_owner_admin();

-- Totals only: no names, emails or user ids leave this function.
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'total_players', (select count(distinct user_id) from rounds),
    'total_rounds', (select count(*) from rounds),
    'by_level', coalesce((select jsonb_agg(to_jsonb(t) order by t.game, t.level) from (
      select game, level, count(*) as rounds, count(distinct user_id) as players,
        round(100.0 * count(*) filter (where outcome = 'completed') / count(*), 1) as completed_pct,
        round(100.0 * count(*) filter (where outcome = 'quit') / count(*), 1) as quit_pct,
        round(avg(mistakes), 1) as avg_mistakes, round(avg(hints_used), 1) as avg_hints
      from rounds group by game, level) t), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(to_jsonb(d) order by d.day desc) from (
      select (ended_at at time zone 'UTC')::date as day, count(distinct user_id) as players
      from rounds where ended_at >= now() - interval '14 days' group by 1) d), '[]'::jsonb),
    'weekly', coalesce((select jsonb_agg(to_jsonb(w) order by w.week desc) from (
      select date_trunc('week', ended_at at time zone 'UTC')::date as week, count(distinct user_id) as players
      from rounds where ended_at >= now() - interval '8 weeks' group by 1) w), '[]'::jsonb),
    'avg_level', coalesce((select jsonb_agg(to_jsonb(a) order by a.game) from (
      select game, round(avg(level), 1) as avg_level, count(*) as players from player_levels group by game) a), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated, service_role;