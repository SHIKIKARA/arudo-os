create table public.records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  kind text not null check (kind in ('arudo.notes','arudo.tasks','arudo.shortcuts')),
  rev int not null default 1,
  data jsonb not null check (octet_length(data::text) < 1000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.records enable row level security;
create policy "milik sendiri" on public.records for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;
