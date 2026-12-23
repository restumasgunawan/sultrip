-- SULTRIP perbaikan K15 (Kecil):
-- 1. Hapus kolom passenger_age di booking_seats (sudah diputuskan tidak dipakai).
-- 2. JANGAN hapus tabel reviews atau notifications karena dipakai fungsi live di Supabase
--    (beri_ulasan, ulasan_saya, rating_jadwal, notif_pesanan, notif_verifikasi).
-- 3. Daftar pembersihan opsional lain di bagian bawah sengaja dikomentari agar aman.
-- Jalankan setelah supabase/025_batas_percobaan_pesan.sql.

alter table public.booking_seats
  drop column if exists passenger_age;

-- Opsional: hapus fungsi duplikat yang ditemukan saat cek K8
-- (pastikan tidak ada kode lama yang memanggilnya sebelum membuka komentar):
-- drop function if exists public.detail_jadwal(uuid);
-- drop function if exists public.detail_perjalanan_pesan(uuid);

-- Opsional: tabel berikut belum dipakai oleh frontend saat ini,
-- biarkan dulu bila akan dipakai untuk fitur berikutnya:
-- - public.payments (pembayaran saat ini langsung ke driver)
-- - public.admin_logs (audit log admin)