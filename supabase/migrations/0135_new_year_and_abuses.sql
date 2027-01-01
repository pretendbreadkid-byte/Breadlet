-- New Year 2027 (app/components/new-year.tsx, app/api/events/new-year): at midnight Eastern on
-- January 1, 2027 every active player gets the "2026" badge, once. Plus six new admin abuses
-- (app/components/admin-events.tsx): fireworks, balloons, shrink_ray, dizzy, comic_sans, mirror.
begin;

create table if not exists public.new_year_awards (
  id integer primary key check (id = 1),
  awarded_at timestamptz not null default now()
);
alter table public.new_year_awards enable row level security;
revoke all on public.new_year_awards from anon, authenticated;

-- Adds the badge to every active, unbanned player. Returns how many got it, or null if it already ran.
create or replace function public.award_new_year_badge(p_at timestamptz, p_badge text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  given integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Server access is required.'; end if;
  if now() < p_at then raise exception 'It is not the new year yet.'; end if;
  insert into public.new_year_awards (id) values (1) on conflict (id) do nothing;
  if not found then return null; end if;

  update public.profiles
  set stats = jsonb_set(coalesce(stats, '{}'::jsonb), '{badges}', coalesce(stats->'badges', '[]'::jsonb) || to_jsonb(p_badge))
        || jsonb_build_object('gameplayRevision', coalesce((stats->>'gameplayRevision')::integer, 0) + 1)
  where not is_banned and account_status = 'active'
    and not (coalesce(stats->'badges', '[]'::jsonb) ? p_badge);
  get diagnostics given = row_count;
  return given;
end;
$$;
revoke all on function public.award_new_year_badge(timestamptz, text) from public, anon, authenticated;
grant execute on function public.award_new_year_badge(timestamptz, text) to service_role;

alter table public.admin_events drop constraint if exists admin_events_kind_check;
alter table public.admin_events add constraint admin_events_kind_check
  check (kind in ('disco', 'barrel_roll', 'announcement', 'bread_rain', 'leaf_shower',
                  'upside_down', 'earthquake', 'snowstorm', 'confetti', 'lights_out', 'ted_jumpscare', 'parade',
                  'mining_rush', 'gold_rush', 'chip_rain',
                  'fireworks', 'balloons', 'shrink_ray', 'dizzy', 'comic_sans', 'mirror'));

commit;

notify pgrst, 'reload schema';
