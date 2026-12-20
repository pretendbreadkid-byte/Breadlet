-- Chip Rain admin abuse (app/components/admin-events.tsx): the owner starts it, poker chips fall
-- for everyone online, and each one caught is worth Lucky Chips for Breadlet Casino
-- (lib/casino-event.ts). The server passes the cap and value (CHIP_RAIN_MAX, CHIP_RAIN_VALUE).

begin;

alter table public.admin_events drop constraint if exists admin_events_kind_check;
alter table public.admin_events add constraint admin_events_kind_check
  check (kind in ('disco', 'barrel_roll', 'announcement', 'bread_rain', 'leaf_shower',
                  'upside_down', 'earthquake', 'snowstorm', 'confetti', 'lights_out', 'ted_jumpscare', 'parade',
                  'mining_rush', 'gold_rush', 'chip_rain'));

create or replace function public.catch_admin_event_chip(p_event_id uuid, p_profile_id uuid, p_limit integer, p_value integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  event_row public.admin_events%rowtype;
  player public.profiles%rowtype;
  caught integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  if p_limit < 1 or p_limit > 50 or p_value < 1 or p_value > 100 then raise exception 'Bad chip rain settings.'; end if;
  select * into event_row from public.admin_events where id = p_event_id;
  if not found or event_row.kind <> 'chip_rain' or event_row.ends_at < now() then
    raise exception 'The chip rain is over.';
  end if;
  select * into player from public.profiles where id = p_profile_id;
  if not found or player.is_banned or player.account_status <> 'active' then raise exception 'This account cannot play.'; end if;

  insert into public.admin_event_catches (event_id, profile_id, catches)
  values (p_event_id, p_profile_id, 1)
  on conflict (event_id, profile_id) do update
    set catches = admin_event_catches.catches + 1
    where admin_event_catches.catches < p_limit
  returning catches into caught;
  if caught is null then raise exception 'You caught the most chips you can this rain.'; end if;

  insert into public.casino_scores (profile_id, chips, rolls, updated_at)
  values (p_profile_id, p_value, 0, now())
  on conflict (profile_id) do update set chips = casino_scores.chips + excluded.chips, updated_at = now();
  return caught;
end;
$$;
revoke all on function public.catch_admin_event_chip(uuid, uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.catch_admin_event_chip(uuid, uuid, integer, integer) to service_role;

commit;

notify pgrst, 'reload schema';
