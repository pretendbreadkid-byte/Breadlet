-- Breadlet Goes Mining, round 2 (for databases that already ran the first 0118): gold and silver
-- chunks fall on screen and the player clicks one, so the server now takes "gold" from the click
-- and only counts the first few gold chunks per rush as gold. 0118 itself was updated the same way.

alter table public.mining_rushes add column if not exists gold integer not null default 0;

drop function if exists public.mine_chunk(uuid, integer, integer, integer, double precision, integer, integer, timestamptz);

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

notify pgrst, 'reload schema';
