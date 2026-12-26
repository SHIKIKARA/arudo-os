create table public.backups (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data text not null check (octet_length(data) < 5000000),
  created_at timestamptz not null default now()
);
create index backups_user_idx on public.backups (user_id, id desc);
alter table public.backups enable row level security;
create policy "baca milik sendiri" on public.backups for select to authenticated using ((select auth.uid()) = user_id);
create policy "tambah milik sendiri" on public.backups for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "hapus milik sendiri" on public.backups for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.backups from anon;
grant select, insert, delete on public.backups to authenticated;
