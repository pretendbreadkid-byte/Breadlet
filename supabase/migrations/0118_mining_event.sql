-- Breadlet Goes Mining (lib/mining-event.ts): an hourly mining rush where players click falling
-- silver (1 point) and gold (5 points) chunks, a leaderboard, and prizes for the top players when
-- it ends. Only the server (service role) calls these; app/api/events/mining does.

begin;

-- The prize Breadlets.
insert into public.blooks (name, rarity, artwork_key) values
  ('Gold Coin', 'Unique', 'breadlets/mining/gold-coin.svg'),
  ('Silver Coin', 'Unique', 'breadlets/mining/silver-coin.svg'),
  ('Pickaxe', 'Unique', 'breadlets/mining/pickaxe.svg')
on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;

create table if not exists public.mining_scores (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  points integer not null default 0,
  gold integer not null default 0,
  silver integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists mining_scores_rank_idx on public.mining_scores (points desc, updated_at);

-- Chunks mined by each player in each hourly rush (capped per rush, gold capped separately).
create table if not exists public.mining_rushes (
  rush_at timestamptz not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  chunks integer not null default 0,
  gold integer not null default 0,
  last_at timestamptz not null default now(),
  primary key (rush_at, profile_id)
);

-- One row once the prizes have been handed out, so it only happens once.
create table if not exists public.mining_awards (
  id integer primary key default 1 check (id = 1),
  awarded_at timestamptz not null default now()
);

alter table public.mining_scores enable row level security;
alter table public.mining_rushes enable row level security;
alter table public.mining_awards enable row level security;
revoke all on public.mining_scores from anon, authenticated;
revoke all on public.mining_rushes from anon, authenticated;
revoke all on public.mining_awards from anon, authenticated;

-- Mine one chunk: only during this hour's rush and before the event ends, up to p_limit per rush,
-- and not faster than one every 0.25 seconds. A gold chunk only counts as gold for the first
-- p_gold_cap in a rush; after that it counts as silver.
create or replace function public.mine_chunk(p_profile_id uuid, p_offset integer, p_minutes integer, p_limit integer, p_gold boolean, p_gold_cap integer, p_gold_points integer, p_silver_points integer, p_ends_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  player public.profiles%rowtype;
  rush timestamptz := date_trunc('hour', now(), 'UTC') + make_interval(mins => p_offset);
  rush_row public.mining_rushes%rowtype;
  is_gold boolean := false;
  score public.mining_scores%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select * into player from public.profiles where id = p_profile_id;
  if not found or player.is_banned or player.account_status <> 'active' then raise exception 'This account cannot play.'; end if;
  if now() >= p_ends_at then raise exception 'The mining event is over.'; end if;
  if now() < rush or now() >= rush + make_interval(mins => p_minutes) then raise exception 'The mining rush is over.'; end if;

  insert into public.mining_rushes (rush_at, profile_id, chunks, last_at)
  values (rush, p_profile_id, 1, now())
  on conflict (rush_at, profile_id) do update
    set chunks = mining_rushes.chunks + 1, last_at = now()
    where mining_rushes.chunks < p_limit and mining_rushes.last_at < now() - interval '250 milliseconds'
  returning * into rush_row;
  if rush_row.chunks is null then
    if (select chunks from public.mining_rushes where rush_at = rush and profile_id = p_profile_id) >= p_limit then
      raise exception 'You mined every chunk in this rush.';
    end if;
    raise exception 'Slow down!';
  end if;
  if p_gold and rush_row.gold < p_gold_cap then
    is_gold := true;
    update public.mining_rushes set gold = gold + 1 where rush_at = rush and profile_id = p_profile_id;
  end if;

  insert into public.mining_scores (profile_id, points, gold, silver, updated_at)
  values (p_profile_id, case when is_gold then p_gold_points else p_silver_points end, case when is_gold then 1 else 0 end, case when is_gold then 0 else 1 end, now())
  on conflict (profile_id) do update
    set points = mining_scores.points + excluded.points, gold = mining_scores.gold + excluded.gold,
        silver = mining_scores.silver + excluded.silver, updated_at = now()
  returning * into score;

  return jsonb_build_object('gold', is_gold, 'points', score.points, 'goldCount', score.gold, 'silverCount', score.silver, 'chunks', rush_row.chunks);
end;
$$;
revoke all on function public.mine_chunk(uuid, integer, integer, integer, boolean, integer, integer, integer, timestamptz) from public, anon, authenticated;

-- Hands out the prizes once, after the event: the Gold Coin to the top 3, the Silver Coin to the
-- top 30, the Pickaxe to the top 100 and the Miner badge to the top 500 (banned players skipped;
-- ties go to whoever got there first). Returns each winner's place for notifications, or null if
-- it already ran.
create or replace function public.award_mining_prizes(p_ends_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  winner record;
  results jsonb := '[]'::jsonb;
  prize text;
  prize_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  if now() < p_ends_at then raise exception 'The mining event is still running.'; end if;
  insert into public.mining_awards (id) values (1) on conflict (id) do nothing;
  if not found then return null; end if;

  for winner in
    select s.profile_id, row_number() over (order by s.points desc, s.updated_at) as place
    from public.mining_scores s join public.profiles p on p.id = s.profile_id
    where s.points > 0 and not p.is_banned and p.account_status = 'active'
    order by s.points desc, s.updated_at
    limit 500
  loop
    foreach prize in array array['Gold Coin', 'Silver Coin', 'Pickaxe'] loop
      if (prize = 'Gold Coin' and winner.place <= 3) or (prize = 'Silver Coin' and winner.place <= 30) or (prize = 'Pickaxe' and winner.place <= 100) then
        select id into prize_id from public.blooks where name = prize;
        insert into public.inventory (profile_id, blook_id, quantity, shiny)
        values (winner.profile_id, prize_id, 1, false)
        on conflict (profile_id, blook_id, shiny) do update set quantity = public.inventory.quantity + 1;
      end if;
    end loop;
    update public.profiles
    set stats = jsonb_set(coalesce(stats, '{}'::jsonb), '{badges}',
          case when coalesce(stats->'badges', '[]'::jsonb) ? 'Miner' then coalesce(stats->'badges', '[]'::jsonb)
               else coalesce(stats->'badges', '[]'::jsonb) || '["Miner"]'::jsonb end)
          || jsonb_build_object('gameplayRevision', coalesce((stats->>'gameplayRevision')::integer, 0) + 1)
    where id = winner.profile_id;
    results := results || jsonb_build_object('id', winner.profile_id, 'place', winner.place);
  end loop;
  return results;
end;
$$;
revoke all on function public.award_mining_prizes(timestamptz) from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';
