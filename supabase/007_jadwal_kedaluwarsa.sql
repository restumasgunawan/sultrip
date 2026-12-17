-- Jalankan proses kedaluwarsa otomatis setiap 5 menit
create extension if not exists pg_cron;

select cron.schedule(
  'tandai-kedaluwarsa',
  '*/5 * * * *',
  'select public.tandai_kedaluwarsa()'
);
