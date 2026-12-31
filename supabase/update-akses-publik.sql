-- Jalankan sekali di Supabase > SQL Editor jika database SUDAH dibuat dengan schema.sql lama

-- Akses lihat untuk semua anggota tanpa login (hanya data 'kas'; nomor WA & riwayat tetap khusus Bendahara)
grant select on public.app_state to anon;
create policy "baca publik" on public.app_state for select to anon using (id = 'kas');
