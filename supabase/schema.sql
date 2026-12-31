-- Jalankan sekali di Supabase > SQL Editor
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member'))
);
create table public.app_state (
  id text primary key,
  data jsonb not null default '{}',
  version int not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create table public.app_history (
  n bigint generated always as identity primary key,
  id text, data jsonb, updated_by uuid, saved_at timestamptz not null default now()
);
insert into public.app_state (id) values ('kas'), ('kontak');

alter table public.profiles enable row level security;
alter table public.app_state enable row level security;
alter table public.app_history enable row level security;

revoke all on public.profiles, public.app_state, public.app_history from anon, authenticated;
grant select on public.profiles, public.app_history to authenticated;
grant select, update on public.app_state to authenticated;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

create policy "profil sendiri" on public.profiles for select to authenticated using (id = auth.uid());
create policy "baca data" on public.app_state for select to authenticated
  using (public.is_admin() or (id = 'kas' and exists (select 1 from public.profiles where profiles.id = auth.uid())));
create policy "admin ubah" on public.app_state for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin lihat riwayat" on public.app_history for select to authenticated using (public.is_admin());

-- Simpan versi lama setiap ada perubahan (jejak audit + cadangan)
create function public.log_state() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.app_history (id, data, updated_by) values (old.id, old.data, auth.uid());
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger log_state before update on public.app_state for each row execute function public.log_state();

create function public.new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger new_profile after insert on auth.users for each row execute function public.new_profile();
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- Akses lihat untuk semua anggota tanpa login (hanya data 'kas'; nomor WA & riwayat tetap khusus Bendahara)
grant select on public.app_state to anon;
create policy "baca publik" on public.app_state for select to anon using (id = 'kas');
