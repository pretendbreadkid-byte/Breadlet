-- Refer a Friend v2 (lib/referral-signup.ts):
-- - The 25-referral reward is now the Breadlet Logo (Unique). The Recruiter becomes the Breadlet
--   Logo, so the players who already got the Recruiter now own the Breadlet Logo instead.
-- - Every referral also pays the code's owner 500 Tokens (for their first 50 referrals).

begin;

do $$
begin
  if exists (select 1 from public.blooks where name = 'Recruiter') and not exists (select 1 from public.blooks where name = 'Breadlet Logo') then
    update public.blooks set name = 'Breadlet Logo', rarity = 'Unique', artwork_key = 'breadlets/referral/breadlet-logo.svg' where name = 'Recruiter';
  else
    insert into public.blooks (name, rarity, artwork_key) values ('Breadlet Logo', 'Unique', 'breadlets/referral/breadlet-logo.svg')
    on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;
  end if;
end $$;

-- Gives the Breadlet Logo once a player has 25 referrals.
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
  select id into prize_id from public.blooks where name = 'Breadlet Logo';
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

-- Called once when a new player signs up with a code: +1 referral, 500 Tokens (first 50), and the
-- Breadlet Logo at 25.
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
  paid integer := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  select id, coalesce(stats, '{}'::jsonb) as stats into r
    from public.profiles
    where upper(stats->>'referralCode') = upper(p_code) and not is_banned and account_status = 'active'
    for update;
  if not found or r.id = p_new_profile_id then return jsonb_build_object('rewarded', false); end if;
  cnt := coalesce((r.stats->>'referralCount')::integer, 0) + 1;
  if cnt <= 50 then paid := 500; end if;
  update public.profiles
    set stats = r.stats || jsonb_build_object('referralCount', cnt),
        tokens = least(2147483647::bigint, tokens::bigint + paid)
    where id = r.id;
  update public.profiles set stats = coalesce(stats, '{}'::jsonb) || jsonb_build_object('referredBy', r.id) where id = p_new_profile_id;
  given := public.referral_give_recruiter(r.id);
  return jsonb_build_object('rewarded', true, 'ownerId', r.id, 'count', cnt, 'tokens', paid, 'recruiter', given);
end;
$$;
revoke all on function public.referral_signup(text, uuid) from public, anon, authenticated;
grant execute on function public.referral_signup(text, uuid) to service_role;

commit;

notify pgrst, 'reload schema';
