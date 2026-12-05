-- Referral codes (lib/referral-codes.ts). An admin gives a player a code; any player can enter it
-- on the Market, and from then on every bag they buy pays the code's owner 3/25 of the price.
-- That share comes out of the tokens that would have gone to the bank, so no new tokens are made.
-- Replaces the old sign-up referral rewards (which are no longer used).

create table if not exists public.referral_codes (
  code text primary key check (code ~ '^[A-Z0-9_]{3,20}$'),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  purchases integer not null default 0,
  earned bigint not null default 0
);
alter table public.referral_codes enable row level security;
revoke all on public.referral_codes from anon, authenticated;

-- Pays a code's owner for one bag purchase. Returns what was paid (0 if the code is gone, the
-- buyer owns it, or the owner is banned).
create or replace function public.referral_code_payout(p_code text, p_buyer uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  if p_amount is null or p_amount <= 0 then return 0; end if;
  select r.profile_id into owner_id
  from public.referral_codes r join public.profiles p on p.id = r.profile_id
  where r.code = upper(p_code) and not p.is_banned and p.account_status = 'active';
  if owner_id is null or owner_id = p_buyer then return 0; end if;
  update public.profiles set tokens = least(2147483647::bigint, tokens::bigint + p_amount) where id = owner_id;
  update public.referral_codes set purchases = purchases + 1, earned = earned + p_amount where code = upper(p_code);
  return p_amount;
end;
$$;
revoke all on function public.referral_code_payout(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.referral_code_payout(text, uuid, integer) to service_role;

notify pgrst, 'reload schema';
