-- Gardens Reborn (Roblox) promo, Dec 13-17 2026: players who follow the link from the pop-up get
-- 3,000 Tokens once (app/api/roblox-promo; the 5 seeds are added to their garden pouch there).
-- stats.robloxPromoClaimed marks it, and the row lock stops a double claim.
create or replace function public.claim_roblox_promo(p_profile_id uuid, p_tokens integer)
returns integer language plpgsql security definer set search_path = public as $$
declare player public.profiles%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server promo access is required.'; end if;
  if p_tokens is null or p_tokens <= 0 or p_tokens > 10000 then raise exception 'Invalid reward.'; end if;
  select * into player from public.profiles where id = p_profile_id for update;
  if not found or player.is_banned or player.account_status <> 'active' then raise exception 'Account unavailable.'; end if;
  if coalesce(player.stats->>'robloxPromoClaimed', '') <> '' then raise exception 'You already got this reward.'; end if;
  update public.profiles set tokens = tokens + p_tokens,
    stats = coalesce(stats, '{}'::jsonb) || jsonb_build_object('robloxPromoClaimed', now(), 'gameplayRevision', coalesce((stats->>'gameplayRevision')::integer, 0) + 1)
    where id = p_profile_id;
  return player.tokens + p_tokens;
end;
$$;
revoke all on function public.claim_roblox_promo(uuid, integer) from public, anon, authenticated;
grant execute on function public.claim_roblox_promo(uuid, integer) to service_role;

notify pgrst, 'reload schema';
