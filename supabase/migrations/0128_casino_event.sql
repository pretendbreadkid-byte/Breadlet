-- Breadlet Casino (lib/casino-event.ts): a memorial event for Coin Flip. Once an hour each player
-- rolls a die (rolled here, on the server) and wins face x chips-per-dot Lucky Chips. A leaderboard,
-- and prizes for the top players when it ends. Only the server (service role) calls these;
-- app/api/events/casino does.

begin;

-- The prize Breadlets.
insert into public.blooks (name, rarity, artwork_key) values
  ('Slot Machine', 'Unique', 'breadlets/casino/slot-machine.svg'),
  ('Dice', 'Unique', 'breadlets/casino/dice.svg'),
  ('Red Chip', 'Unique', 'breadlets/casino/red-chip.svg'),
  ('Black Chip', 'Unique', 'breadlets/casino/black-chip.svg')
on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;

create table if not exists public.casino_scores (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  chips integer not null default 0,
  rolls integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists casino_scores_rank_idx on public.casino_scores (chips desc, updated_at);

-- One roll per player per hour.
create table if not exists public.casino_rolls (
  roll_hour timestamptz not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  face integer not null check (face between 1 and 6),
  chips integer not null,
  rolled_at timestamptz not null default now(),
  primary key (roll_hour, profile_id)
);

-- One row once the prizes have been handed out, so it only happens once.
create table if not exists public.casino_awards (
  id integer primary key default 1 check (id = 1),
  awarded_at timestamptz not null default now()
);

alter table public.casino_scores enable row level security;
alter table public.casino_rolls enable row level security;
alter table public.casino_awards enable row level security;
revoke all on public.casino_scores from anon, authenticated;
revoke all on public.casino_rolls from anon, authenticated;
revoke all on public.casino_awards from anon, authenticated;

-- Roll this hour's die: only while the event runs, once per hour (UTC).
create or replace function public.roll_casino_dice(p_profile_id uuid, p_starts_at timestamptz, p_ends_at timestamptz, p_chips_per_dot integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  player public.profiles%rowtype;
  this_hour timestamptz := date_trunc('hour', now(), 'UTC');
  rolled integer := 1 + floor(random() * 6)::integer;
  won integer;
  score public.casino_scores%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select * into player from public.profiles where id = p_profile_id;
  if not found or player.is_banned or player.account_status <> 'active' then raise exception 'This account cannot play.'; end if;
  if now() < p_starts_at then raise exception 'The casino is not open yet.'; end if;
  if now() >= p_ends_at then raise exception 'The casino event is over.'; end if;
  if rolled > 6 then rolled := 6; end if;
  won := rolled * p_chips_per_dot;

  insert into public.casino_rolls (roll_hour, profile_id, face, chips)
  values (this_hour, p_profile_id, rolled, won)
  on conflict (roll_hour, profile_id) do nothing;
  if not found then raise exception 'You already rolled this hour.'; end if;

  insert into public.casino_scores (profile_id, chips, rolls, updated_at)
  values (p_profile_id, won, 1, now())
  on conflict (profile_id) do update
    set chips = casino_scores.chips + excluded.chips, rolls = casino_scores.rolls + 1, updated_at = now()
  returning * into score;

  return jsonb_build_object('face', rolled, 'won', won, 'chips', score.chips, 'rolls', score.rolls);
end;
$$;
revoke all on function public.roll_casino_dice(uuid, timestamptz, timestamptz, integer) from public, anon, authenticated;

-- Hands out the prizes once, after the event: the Slot Machine to the top 10, the Dice to the top
-- 25, the Red Chip and Black Chip to the top 50 and the Casino badge to the top 100 (banned players
-- skipped; ties go to whoever got there first). Returns each winner's place for notifications, or
-- null if it already ran.
create or replace function public.award_casino_prizes(p_ends_at timestamptz)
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
  if now() < p_ends_at then raise exception 'The casino event is still running.'; end if;
  insert into public.casino_awards (id) values (1) on conflict (id) do nothing;
  if not found then return null; end if;

  for winner in
    select s.profile_id, row_number() over (order by s.chips desc, s.updated_at) as place
    from public.casino_scores s join public.profiles p on p.id = s.profile_id
    where s.chips > 0 and not p.is_banned and p.account_status = 'active'
    order by s.chips desc, s.updated_at
    limit 100
  loop
    foreach prize in array array['Slot Machine', 'Dice', 'Red Chip', 'Black Chip'] loop
      if (prize = 'Slot Machine' and winner.place <= 10) or (prize = 'Dice' and winner.place <= 25) or (prize in ('Red Chip', 'Black Chip') and winner.place <= 50) then
        select id into prize_id from public.blooks where name = prize;
        insert into public.inventory (profile_id, blook_id, quantity, shiny)
        values (winner.profile_id, prize_id, 1, false)
        on conflict (profile_id, blook_id, shiny) do update set quantity = public.inventory.quantity + 1;
      end if;
    end loop;
    update public.profiles
    set stats = jsonb_set(coalesce(stats, '{}'::jsonb), '{badges}',
          case when coalesce(stats->'badges', '[]'::jsonb) ? 'Casino' then coalesce(stats->'badges', '[]'::jsonb)
               else coalesce(stats->'badges', '[]'::jsonb) || '["Casino"]'::jsonb end)
          || jsonb_build_object('gameplayRevision', coalesce((stats->>'gameplayRevision')::integer, 0) + 1)
    where id = winner.profile_id;
    results := results || jsonb_build_object('id', winner.profile_id, 'place', winner.place);
  end loop;
  return results;
end;
$$;
revoke all on function public.award_casino_prizes(timestamptz) from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';
