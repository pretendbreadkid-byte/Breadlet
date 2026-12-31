-- Applications (app/api/applications, app/components/applications-tab.tsx): players apply for a
-- position (Artist for now) with a message, their Discord username and a few pictures of past
-- artwork (data URLs, shrunk in the browser). Only the server (service role) reads or writes this
-- table; the owner sees applications through the API.
begin;

create table if not exists public.staff_applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  position text not null,
  discord text not null,
  message text not null,
  images text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);
create index if not exists staff_applications_created_idx on public.staff_applications (created_at desc);
create index if not exists staff_applications_profile_idx on public.staff_applications (profile_id, created_at desc);

alter table public.staff_applications enable row level security;
revoke all on public.staff_applications from anon, authenticated;
grant all on public.staff_applications to service_role;

commit;

notify pgrst, 'reload schema';
