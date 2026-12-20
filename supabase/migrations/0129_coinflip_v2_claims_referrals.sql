-- v1.8:
-- 1. Coin Flip is back (app/api/games). You join a flip by pressing Accept on it (no more /accept),
--    and while Breadlet Casino runs, flips are played with Lucky Chips instead of Tokens
--    (chat_games.currency). The API picks the currency.
-- 2. Breadlet Casino: the hourly dice roll is replaced by claiming 50 Lucky Chips once an hour.
-- 3. Sign-up referral codes are back: every player has a code, and when 25 new players sign up
--    with it they get the Recruiter Breadlet.

begin;

-- ---------- Breadlet Casino: hourly claim ----------
alter table public.casino_rolls drop constraint if exists casino_rolls_face_check;
alter table public.casino_rolls alter column face drop not null;

create or replace function public.claim_casino_chips(p_profile_id uuid, p_starts_at timestamptz, p_ends_at timestamptz, p_amount integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  player public.profiles%rowtype;
  this_hour timestamptz := date_trunc('hour', now(), 'UTC');
  score public.casino_scores%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select * into player from public.profiles where id = p_profile_id;
  if not found or player.is_banned or player.account_status <> 'active' then raise exception 'This account cannot play.'; end if;
  if now() < p_starts_at then raise exception 'The casino is not open yet.'; end if;
  if now() >= p_ends_at then raise exception 'The casino event is over.'; end if;
  if p_amount < 1 or p_amount > 1000 then raise exception 'Bad claim amount.'; end if;

  insert into public.casino_rolls (roll_hour, profile_id, face, chips)
  values (this_hour, p_profile_id, null, p_amount)
  on conflict (roll_hour, profile_id) do nothing;
  if not found then raise exception 'You already claimed this hour.'; end if;

  insert into public.casino_scores (profile_id, chips, rolls, updated_at)
  values (p_profile_id, p_amount, 1, now())
  on conflict (profile_id) do update
    set chips = casino_scores.chips + excluded.chips, rolls = casino_scores.rolls + 1, updated_at = now()
  returning * into score;

  return jsonb_build_object('won', p_amount, 'chips', score.chips, 'claims', score.rolls);
end;
$$;
revoke all on function public.claim_casino_chips(uuid, timestamptz, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.claim_casino_chips(uuid, timestamptz, timestamptz, integer) to service_role;

-- ---------- Coin Flip v2 ----------
alter table public.chat_games add column if not exists currency text not null default 'tokens';
alter table public.chat_games drop constraint if exists chat_games_currency_check;
alter table public.chat_games add constraint chat_games_currency_check check (currency in ('tokens', 'chips'));

-- Pays (or refunds) a coin flip amount in the flip's currency.
create or replace function public.coinflip_pay(p_profile_id uuid, p_currency text, p_amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_amount is null or p_amount <= 0 or p_profile_id is null then return; end if;
  if p_currency = 'chips' then
    insert into public.casino_scores (profile_id, chips, rolls, updated_at)
    values (p_profile_id, p_amount, 0, now())
    on conflict (profile_id) do update set chips = casino_scores.chips + excluded.chips, updated_at = now();
  else
    update public.profiles set tokens = least(2147483647::bigint, tokens::bigint + p_amount) where id = p_profile_id;
  end if;
end;
$$;
revoke all on function public.coinflip_pay(uuid, text, integer) from public, anon, authenticated;

-- Takes a bet from a player, or raises if they can't afford it.
create or replace function public.coinflip_take(p_profile_id uuid, p_currency text, p_amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  have bigint;
begin
  if p_currency = 'chips' then
    select chips into have from public.casino_scores where profile_id = p_profile_id for update;
    if coalesce(have, 0) < p_amount then raise exception 'You only have % Lucky Chips. Claim more on the Event tab!', coalesce(have, 0); end if;
    update public.casino_scores set chips = chips - p_amount where profile_id = p_profile_id;
  else
    select tokens into have from public.profiles where id = p_profile_id for update;
    if coalesce(have, 0) < p_amount then raise exception 'You do not have enough Tokens for that bet.'; end if;
    update public.profiles set tokens = tokens - p_amount where id = p_profile_id;
  end if;
end;
$$;
revoke all on function public.coinflip_take(uuid, text, integer) from public, anon, authenticated;

create or replace function public.coinflip_currency_name(p_currency text, p_amount bigint)
returns text
language sql
immutable
as $$
  select to_char(p_amount, 'FM999,999,999,999') || case when p_currency = 'chips' then ' Lucky Chips' else ' Tokens' end;
$$;

-- Refunds and closes flips nobody joined in 10 minutes, or whose host didn't pick in 30 seconds.
create or replace function public.chat_game_expire_flips()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.chat_games%rowtype;
  host_name text;
  expired integer := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  for g in select * from public.chat_games
    where kind = 'coinflip' and (
      (status = 'active' and updated_at < now() - interval '30 seconds')
      or (status = 'open' and created_at < now() - interval '10 minutes'))
    for update skip locked loop
    perform public.coinflip_pay(g.host_id, g.currency, g.bet);
    perform public.coinflip_pay(g.opponent_id, g.currency, g.bet);
    update public.chat_games set status = 'expired', updated_at = now() where id = g.id;
    select username into host_name from public.profiles where id = g.host_id;
    perform public.chat_game_bot_say(g.host_id, case when g.status = 'active'
      then coalesce(host_name, 'The host') || ' didn''t pick heads or tails in 30 seconds, so the coin flip was cancelled. Bets were refunded.'
      else 'Nobody joined ' || coalesce(host_name, 'the') || '''s coin flip, so the bet was refunded.' end);
    expired := expired + 1;
  end loop;
  return expired;
end;
$$;
revoke all on function public.chat_game_expire_flips() from public, anon, authenticated;
grant execute on function public.chat_game_expire_flips() to service_role;

create or replace function public.coinflip_start(p_profile_id uuid, p_bet integer, p_currency text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles%rowtype;
  g public.chat_games%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  if p_currency not in ('tokens', 'chips') then raise exception 'Bad currency.'; end if;
  select * into me from public.profiles where id = p_profile_id for update;
  if not found or me.is_banned or me.account_status <> 'active' then raise exception 'This account cannot play.'; end if;
  if p_bet is null or p_bet < 1 or p_bet > 1000000 then raise exception 'Bet between 1 and 1,000,000.'; end if;
  if exists (select 1 from public.chat_games where kind = 'coinflip' and status in ('open', 'active') and (host_id = p_profile_id or opponent_id = p_profile_id)) then
    raise exception 'You are already in a coin flip.';
  end if;
  perform public.coinflip_take(p_profile_id, p_currency, p_bet);
  insert into public.chat_games (kind, host_id, bet, currency) values ('coinflip', p_profile_id, p_bet, p_currency) returning * into g;
  -- The chat shows an Accept button under this message (app/components/chat-games.tsx looks for
  -- "started a coin flip"), so keep that wording.
  perform public.chat_game_bot_say(p_profile_id, '🪙 ' || me.username || ' started a coin flip for ' || public.coinflip_currency_name(p_currency, p_bet) || '! Press Accept to put in the same and flip.');
  return to_jsonb(g);
end;
$$;
revoke all on function public.coinflip_start(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.coinflip_start(uuid, integer, text) to service_role;

create or replace function public.coinflip_accept(p_profile_id uuid, p_game_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles%rowtype;
  g public.chat_games%rowtype;
  host_name text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select * into me from public.profiles where id = p_profile_id for update;
  if not found or me.is_banned or me.account_status <> 'active' then raise exception 'This account cannot play.'; end if;
  select * into g from public.chat_games where id = p_game_id and kind = 'coinflip' for update;
  if not found or g.status <> 'open' then raise exception 'That coin flip is already taken or over.'; end if;
  if g.host_id = p_profile_id then raise exception 'You can''t accept your own coin flip.'; end if;
  if exists (select 1 from public.chat_games where kind = 'coinflip' and status in ('open', 'active') and (host_id = p_profile_id or opponent_id = p_profile_id)) then
    raise exception 'You are already in a coin flip.';
  end if;
  perform public.coinflip_take(p_profile_id, g.currency, g.bet);
  update public.chat_games set status = 'active', opponent_id = p_profile_id, updated_at = now() where id = g.id returning * into g;
  select username into host_name from public.profiles where id = g.host_id;
  perform public.chat_game_bot_say(p_profile_id, me.username || ' accepted ' || host_name || '''s coin flip! ' || host_name || ' is picking heads or tails for the ' || public.coinflip_currency_name(g.currency, g.bet::bigint * 2) || ' pot.');
  return to_jsonb(g);
end;
$$;
revoke all on function public.coinflip_accept(uuid, uuid) from public, anon, authenticated;
grant execute on function public.coinflip_accept(uuid, uuid) to service_role;

create or replace function public.coinflip_pick(p_profile_id uuid, p_choice text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.chat_games%rowtype;
  flip text;
  winner uuid;
  winner_name text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  if p_choice not in ('heads', 'tails') then raise exception 'Pick heads or tails.'; end if;
  select * into g from public.chat_games where kind = 'coinflip' and status = 'active' and host_id = p_profile_id order by created_at desc limit 1 for update;
  if not found then raise exception 'No coin flip to pick for.'; end if;
  flip := case when random() < 0.5 then 'heads' else 'tails' end;
  winner := case when flip = p_choice then g.host_id else g.opponent_id end;
  perform public.coinflip_pay(winner, g.currency, g.bet * 2);
  select username into winner_name from public.profiles where id = winner;
  update public.chat_games set status = 'done', updated_at = now(),
    result = jsonb_build_object('pick', p_choice, 'flip', flip, 'winnerId', winner, 'winnerName', winner_name)
    where id = g.id returning * into g;
  perform public.chat_game_bot_say(p_profile_id, '🪙 The coin landed on ' || flip || '! ' || winner_name || ' won ' || public.coinflip_currency_name(g.currency, g.bet::bigint * 2) || '.');
  return to_jsonb(g);
end;
$$;
revoke all on function public.coinflip_pick(uuid, text) from public, anon, authenticated;
grant execute on function public.coinflip_pick(uuid, text) to service_role;

-- /cancel refunds in the flip's own currency.
create or replace function public.chat_game_cancel(p_profile_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me record;
  g public.chat_games%rowtype;
  cancelled integer := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select id, username into me from public.profiles where id = p_profile_id;
  if not found then raise exception 'Player not found.'; end if;
  for g in select * from public.chat_games
    where status in ('open', 'active') and (host_id = p_profile_id or opponent_id = p_profile_id)
    for update loop
    if g.kind = 'coinflip' then
      perform public.coinflip_pay(g.host_id, g.currency, g.bet);
      perform public.coinflip_pay(g.opponent_id, g.currency, g.bet);
    end if;
    update public.chat_games set status = 'expired', updated_at = now() where id = g.id;
    cancelled := cancelled + 1;
    perform public.chat_game_bot_say(p_profile_id, me.username || ' cancelled their ' ||
      case g.kind when 'coinflip' then 'coin flip' when 'wordrace' then 'word race' else 'unscramble' end ||
      '.' || case when g.kind = 'coinflip' and g.bet > 0 then ' Bets were refunded.' else '' end);
  end loop;
  if cancelled = 0 then raise exception 'You have no game to cancel.'; end if;
  return jsonb_build_object('cancelled', cancelled);
end;
$$;
revoke all on function public.chat_game_cancel(uuid) from public, anon, authenticated;
grant execute on function public.chat_game_cancel(uuid) to service_role;

-- The old all-in-one game function also refunds stale coin flips, always in Tokens. Coin flips
-- are handled above now, so it skips them.
do $$
declare
  d text;
  original text;
begin
  select pg_get_functiondef('public.chat_game_action(uuid,text,integer,text,text,text,text,text)'::regprocedure) into d;
  original := d;
  d := replace(d, 'where kind = ''coinflip'' and status in (''open'', ''active'')', 'where kind = ''coinflip'' and false and status in (''open'', ''active'')');
  if d = original then raise notice 'chat_game_action already skips coin flips'; else execute d; end if;
end $$;

-- ---------- Sign-up referral codes ----------
insert into public.blooks (name, rarity, artwork_key) values
  ('Recruiter', 'Unique', 'breadlets/referral/recruiter.svg')
on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;

create unique index if not exists profiles_referral_code_unique
  on public.profiles (upper(stats->>'referralCode'))
  where stats ? 'referralCode';

create or replace function public.referral_ensure_code(p_profile_id uuid, p_code text, p_custom boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s jsonb;
  cnt integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select coalesce(stats, '{}'::jsonb) into s from public.profiles where id = p_profile_id for update;
  if not found then raise exception 'Player not found.'; end if;
  cnt := coalesce((s->>'referralCount')::integer, 0);
  if s ? 'referralCode' then return jsonb_build_object('code', s->>'referralCode', 'count', cnt); end if;
  update public.profiles set stats = s || jsonb_build_object('referralCode', upper(p_code)) where id = p_profile_id;
  return jsonb_build_object('code', upper(p_code), 'count', cnt);
end;
$$;
revoke all on function public.referral_ensure_code(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.referral_ensure_code(uuid, text, boolean) to service_role;

-- Gives the Recruiter Breadlet once a player has 25 referrals.
create or replace function public.referral_give_recruiter(p_profile_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  s jsonb;
  prize_id uuid;
begin
  select coalesce(stats, '{}'::jsonb) into s from public.profiles where id = p_profile_id for update;
  if not found or coalesce((s->>'referralCount')::integer, 0) < 25 or coalesce((s->>'recruiterGiven')::boolean, false) then return false; end if;
  select id into prize_id from public.blooks where name = 'Recruiter';
  insert into public.inventory (profile_id, blook_id, quantity, shiny)
  values (p_profile_id, prize_id, 1, false)
  on conflict (profile_id, blook_id, shiny) do update set quantity = public.inventory.quantity + 1;
  update public.profiles
    set stats = s || jsonb_build_object('recruiterGiven', true,
      'gameplayRevision', coalesce((s->>'gameplayRevision')::integer, 0) + 1)
    where id = p_profile_id;
  return true;
end;
$$;
revoke all on function public.referral_give_recruiter(uuid) from public, anon, authenticated;

-- Called once when a new player signs up with a code. Returns the owner and their new count.
create or replace function public.referral_signup(p_code text, p_new_profile_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  cnt integer;
  given boolean;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select id, coalesce(stats, '{}'::jsonb) as stats into r
    from public.profiles
    where upper(stats->>'referralCode') = upper(p_code) and not is_banned and account_status = 'active'
    for update;
  if not found or r.id = p_new_profile_id then return jsonb_build_object('rewarded', false); end if;
  cnt := coalesce((r.stats->>'referralCount')::integer, 0) + 1;
  update public.profiles set stats = r.stats || jsonb_build_object('referralCount', cnt) where id = r.id;
  update public.profiles set stats = coalesce(stats, '{}'::jsonb) || jsonb_build_object('referredBy', r.id) where id = p_new_profile_id;
  given := public.referral_give_recruiter(r.id);
  return jsonb_build_object('rewarded', true, 'ownerId', r.id, 'count', cnt, 'recruiter', given);
end;
$$;
revoke all on function public.referral_signup(text, uuid) from public, anon, authenticated;
grant execute on function public.referral_signup(text, uuid) to service_role;

-- Anyone who already reached 25 under the old system gets the Recruiter now.
do $$
declare
  p record;
begin
  for p in select id from public.profiles where coalesce((stats->>'referralCount')::integer, 0) >= 25 loop
    perform public.referral_give_recruiter(p.id);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
