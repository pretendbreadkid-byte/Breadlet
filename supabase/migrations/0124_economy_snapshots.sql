-- /checkeconomy (lib/economy-check.ts).
-- economy_snapshots: everyone's Tokens, Breadlet value and total spent each time it runs, so the
-- next run can show who gained the most in between. Only the last 10 runs are kept.
-- economy_inventory_value: what each player's Breadlets sell for, worked out in the database
-- (p_values is the sell value per rarity, from lib/gameplay-catalog.ts sellValueFor).
create table if not exists public.economy_snapshots (
  taken_at timestamptz not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tokens bigint not null,
  inventory_value bigint not null default 0,
  spent bigint not null default 0,
  primary key (taken_at, profile_id)
);
alter table public.economy_snapshots add column if not exists inventory_value bigint not null default 0;
alter table public.economy_snapshots enable row level security;
revoke all on public.economy_snapshots from anon, authenticated;

create or replace function public.economy_inventory_value(p_values jsonb)
returns table (profile_id uuid, inventory_value bigint, breadlets bigint)
language sql
stable
security definer
set search_path = public
as $$
  select i.profile_id,
         sum(i.quantity::bigint * coalesce((p_values->>b.rarity)::bigint, 1)) as inventory_value,
         sum(i.quantity)::bigint as breadlets
  from public.inventory i join public.blooks b on b.id = i.blook_id
  where i.quantity > 0
  group by i.profile_id;
$$;
revoke all on function public.economy_inventory_value(jsonb) from public, anon, authenticated;
grant execute on function public.economy_inventory_value(jsonb) to service_role;

notify pgrst, 'reload schema';
