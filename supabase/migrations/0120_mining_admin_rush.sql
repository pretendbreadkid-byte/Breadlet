-- Breadlet Goes Mining admin abuse (app/components/admin-events.tsx): the owner can start a Mining
-- Rush (an extra 5-minute rush right now) or a Gold Rush (1 minute where every chunk is gold).
-- mine_chunk_at takes the rush's window from the server, so it works for the hourly rush and for
-- an admin rush. The old mine_chunk stays until the server has switched over.

alter table public.admin_events drop constraint if exists admin_events_kind_check;
alter table public.admin_events add constraint admin_events_kind_check
  check (kind in ('disco', 'barrel_roll', 'announcement', 'bread_rain', 'leaf_shower',
                  'upside_down', 'earthquake', 'snowstorm', 'confetti', 'lights_out', 'ted_jumpscare', 'parade',
                  'mining_rush', 'gold_rush'));

-- Mine one chunk in the rush that runs from p_rush_at to p_rush_ends: up to p_limit per rush,
-- not faster than one every 0.25 seconds, and only the first p_gold_cap gold chunks count as gold.
create or replace function public.mine_chunk_at(p_profile_id uuid, p_rush_at timestamptz, p_rush_ends timestamptz, p_limit integer, p_gold boolean, p_gold_cap integer, p_gold_points integer, p_silver_points integer, p_ends_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  player public.profiles%rowtype;
  rush_row public.mining_rushes%rowtype;
  is_gold boolean := false;
  score public.mining_scores%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select * into player from public.profiles where id = p_profile_id;
  if not found or player.is_banned or player.account_status <> 'active' then raise exception 'This account cannot play.'; end if;
  if now() >= p_ends_at then raise exception 'The mining event is over.'; end if;
  if now() < p_rush_at or now() >= p_rush_ends then raise exception 'The mining rush is over.'; end if;

  insert into public.mining_rushes (rush_at, profile_id, chunks, last_at)
  values (p_rush_at, p_profile_id, 1, now())
  on conflict (rush_at, profile_id) do update
    set chunks = mining_rushes.chunks + 1, last_at = now()
    where mining_rushes.chunks < p_limit and mining_rushes.last_at < now() - interval '250 milliseconds'
  returning * into rush_row;
  if rush_row.chunks is null then
    if (select chunks from public.mining_rushes where rush_at = p_rush_at and profile_id = p_profile_id) >= p_limit then
      raise exception 'You mined every chunk in this rush.';
    end if;
    raise exception 'Slow down!';
  end if;
  if p_gold and rush_row.gold < p_gold_cap then
    is_gold := true;
    update public.mining_rushes set gold = gold + 1 where rush_at = p_rush_at and profile_id = p_profile_id;
  end if;

  insert into public.mining_scores (profile_id, points, gold, silver, updated_at)
  values (p_profile_id, case when is_gold then p_gold_points else p_silver_points end, case when is_gold then 1 else 0 end, case when is_gold then 0 else 1 end, now())
  on conflict (profile_id) do update
    set points = mining_scores.points + excluded.points, gold = mining_scores.gold + excluded.gold,
        silver = mining_scores.silver + excluded.silver, updated_at = now()
  returning * into score;

  return jsonb_build_object('gold', is_gold, 'points', score.points, 'chunks', rush_row.chunks);
end;
$$;
revoke all on function public.mine_chunk_at(uuid, timestamptz, timestamptz, integer, boolean, integer, integer, integer, timestamptz) from public, anon, authenticated;

notify pgrst, 'reload schema';
