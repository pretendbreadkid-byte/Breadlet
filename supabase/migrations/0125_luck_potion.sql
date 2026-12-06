-- Luck Potion (replaces Power Hour). Any player can buy one for 15,000 Tokens: it turns on up to 3x
-- luck on Legendary and rarer pulls from Goodybags for everyone, for 3 hours. Buying one while a
-- potion is already going adds 3 more hours (up to 24 hours ahead). The server reads ends_at when a
-- bag is opened (app/api/gameplay), so the boost can't be faked. lib/gameplay-catalog.ts keeps the
-- boost small enough on each bag that opening and selling still loses Tokens.

create table if not exists public.luck_potion (
  id integer primary key default 1 check (id = 1),
  ends_at timestamptz not null default now(),
  bought_by uuid references public.profiles(id) on delete set null,
  bought_by_name text,
  bought_at timestamptz,
  potions_sold integer not null default 0
);
insert into public.luck_potion (id) values (1) on conflict (id) do nothing;
alter table public.luck_potion enable row level security;
revoke all on public.luck_potion from anon, authenticated;

-- Charges the buyer and starts (or extends) the potion. Returns the new end time.
create or replace function public.buy_luck_potion(p_profile_id uuid, p_price integer, p_hours integer)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  player public.profiles%rowtype;
  current_end timestamptz;
  next_end timestamptz;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  if p_price is null or p_price <= 0 or p_hours is null or p_hours <= 0 or p_hours > 24 then raise exception 'Invalid potion.'; end if;
  select * into player from public.profiles where id = p_profile_id for update;
  if not found then raise exception 'Player not found.'; end if;
  if player.is_banned or player.account_status <> 'active' then raise exception 'This account cannot play.'; end if;
  if player.tokens < p_price then raise exception 'You need % Tokens for a Luck Potion.', p_price; end if;
  select ends_at into current_end from public.luck_potion where id = 1 for update;
  next_end := greatest(coalesce(current_end, now()), now()) + make_interval(hours => p_hours);
  if next_end > now() + interval '24 hours' then raise exception 'The Luck Potion is already full for the next day. Try again later.'; end if;
  update public.profiles set tokens = tokens - p_price where id = p_profile_id;
  update public.luck_potion
  set ends_at = next_end, bought_by = p_profile_id, bought_by_name = player.username, bought_at = now(), potions_sold = potions_sold + 1
  where id = 1;
  return next_end;
end;
$$;
revoke all on function public.buy_luck_potion(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.buy_luck_potion(uuid, integer, integer) to service_role;

notify pgrst, 'reload schema';
