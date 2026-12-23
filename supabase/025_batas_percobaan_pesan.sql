-- SULTRIP perbaikan K14 (Sedang):
-- Tambah batas percobaan (rate limit) di fungsi pesan_kursi() untuk mencegah spam:
-- 1. Maksimal 2 pesanan baru per menit per akun.
-- 2. Maksimal 10 pesanan baru per jam per akun (termasuk yang dibatalkan/ditolak).
-- Seluruh logika K2, K3, K4, K7, K9, dan P1-P11 tetap dipertahankan.
-- Jalankan setelah supabase/024_privasi_gender_denah_kursi.sql.

create or replace function public.pesan_kursi(
  p_trip uuid,
  p_kursi jsonb,
  p_alamat text,
  p_alamat_tujuan text,
  p_hp text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_sisa int;
  v_total int;
  v_harga numeric;
  v_driver uuid;
  v_jumlah int;
  v_jumlah_unik int;
  v_kursi_aktif_trip int;
  v_pending_aktif int;
  v_pesan_menit int;
  v_pesan_jam int;
  v_booking uuid;
  v_riwayat_kursi text;
  v_alamat text := trim(coalesce(p_alamat, ''));
  v_alamat_tujuan text := trim(coalesce(p_alamat_tujuan, ''));
  v_hp text := regexp_replace(trim(coalesce(p_hp, '')), '[\s\-()]', '', 'g');
  v_kode text := 'ST-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  -- K14: rate limit anti-spam per akun
  select count(*)::int into v_pesan_menit
  from public.bookings
  where passenger_id = uid
    and booked_at >= now() - interval '1 minute';

  if v_pesan_menit >= 2 then
    raise exception 'Terlalu cepat membuat pesanan. Tunggu 1 menit lalu coba lagi.';
  end if;

  select count(*)::int into v_pesan_jam
  from public.bookings
  where passenger_id = uid
    and booked_at >= now() - interval '1 hour';

  if v_pesan_jam >= 10 then
    raise exception 'Batas pembuatan pesanan per jam tercapai. Coba lagi nanti.';
  end if;

  -- K9: validasi format HP dan batas panjang alamat
  if char_length(v_alamat) < 5 or char_length(v_alamat) > 300 then
    raise exception 'Alamat jemput harus 5 sampai 300 karakter';
  end if;

  if char_length(v_alamat_tujuan) < 5 or char_length(v_alamat_tujuan) > 300 then
    raise exception 'Alamat tujuan harus 5 sampai 300 karakter';
  end if;

  if v_hp !~ '^(\+?62|0)[0-9]{8,13}$' then
    raise exception 'Format nomor HP tidak valid. Gunakan angka seperti 081234567890';
  end if;

  -- K2: bersihkan pesanan menunggu yang kedaluwarsa sebelum cek sisa kursi
  perform public.tandai_kedaluwarsa();

  -- K4: wajib pastikan driver, rute, dan kendaraan masih aktif
  select t.available_seats, r.base_price, r.driver_id
  into v_sisa, v_harga, v_driver
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  where t.id = p_trip
    and t.status = 'scheduled'
    and t.departure_time > now()
    and r.is_active
    and v.is_active
    and p.role = 'driver'
  for update of t;

  if not found then
    raise exception 'Jadwal tidak tersedia atau sudah dinonaktifkan';
  end if;

  if v_driver = uid then
    raise exception 'Tidak bisa memesan jadwal sendiri';
  end if;

  v_jumlah := coalesce(jsonb_array_length(p_kursi), 0);
  if v_jumlah < 1 then
    raise exception 'Pilih minimal satu kursi';
  end if;

  -- K2: batas maksimal 4 kursi aktif per penumpang untuk satu jadwal
  select coalesce(sum(total_passengers), 0)::int
  into v_kursi_aktif_trip
  from public.bookings
  where trip_id = p_trip
    and passenger_id = uid
    and status in ('pending', 'approved');

  if v_kursi_aktif_trip + v_jumlah > 4 then
    if v_kursi_aktif_trip > 0 then
      raise exception 'Maksimal 4 kursi per orang untuk satu jadwal. Kamu sudah memesan % kursi di jadwal ini.', v_kursi_aktif_trip;
    end if;
    raise exception 'Maksimal 4 kursi per orang untuk satu jadwal.';
  end if;

  -- K2: batas maksimal 3 pesanan menunggu persetujuan di semua jadwal
  select count(*)::int
  into v_pending_aktif
  from public.bookings
  where passenger_id = uid
    and status = 'pending';

  if v_pending_aktif >= 3 then
    raise exception 'Kamu masih memiliki % pesanan yang menunggu persetujuan. Tunggu driver menjawab atau batalkan dulu sebelum memesan lagi.', v_pending_aktif;
  end if;

  if v_jumlah > v_sisa then
    raise exception 'Jumlah kursi yang dipilih melebihi sisa kursi tersedia';
  end if;

  select v_sisa + count(*)::int into v_total
  from public.booking_seats
  where trip_id = p_trip;

  if exists (
    select 1 from jsonb_array_elements(p_kursi) k
    where coalesce((k->>'nomor')::int, 0) not between 1 and v_total
       or coalesce(k->>'gender', '') not in ('Laki-laki', 'Perempuan')
  ) then
    raise exception 'Lengkapi gender untuk setiap kursi';
  end if;

  select count(distinct (k->>'nomor')::int) into v_jumlah_unik
  from jsonb_array_elements(p_kursi) k;

  if v_jumlah_unik <> v_jumlah then
    raise exception 'Nomor kursi tidak boleh ganda';
  end if;

  -- P7: cek kursi bentrok
  if exists (
    select 1 from public.booking_seats s
    where s.trip_id = p_trip
      and s.seat_number in (
        select ((k->>'nomor')::int)::text
        from jsonb_array_elements(p_kursi) k
      )
  ) then
    raise exception 'Kursi yang kamu pilih sudah dipesan penumpang lain. Silakan pilih kursi lain.';
  end if;

  select string_agg(((k->>'nomor')::int)::text || ' (' || (k->>'gender') || ')', ', ' order by (k->>'nomor')::int)
  into v_riwayat_kursi
  from jsonb_array_elements(p_kursi) k;

  -- K3: isi profiles.phone otomatis hanya jika profil belum punya nomor HP
  update public.profiles
  set phone = v_hp, updated_at = now()
  where id = uid
    and coalesce(trim(phone), '') = '';

  -- K7: simpan snapshot nomor kontak di pesanan
  insert into public.bookings (
    booking_code, trip_id, passenger_id, total_passengers,
    total_price, pickup_address, dropoff_address, contact_phone, seat_history
  )
  values (
    v_kode, p_trip, uid, v_jumlah,
    v_harga * v_jumlah, v_alamat, v_alamat_tujuan, v_hp, v_riwayat_kursi
  )
  returning id into v_booking;

  begin
    insert into public.booking_seats (booking_id, trip_id, seat_number, passenger_gender, price)
    select v_booking, p_trip, ((k->>'nomor')::int)::text, k->>'gender', v_harga
    from jsonb_array_elements(p_kursi) k;
  exception
    when unique_violation then
      raise exception 'Kursi yang kamu pilih sudah dipesan penumpang lain. Silakan pilih kursi lain.';
  end;

  update public.trips
  set available_seats = available_seats - v_jumlah, updated_at = now()
  where id = p_trip;

  return v_kode;
end;
$$;

revoke execute on function public.pesan_kursi(uuid, jsonb, text, text, text) from public, anon;
grant execute on function public.pesan_kursi(uuid, jsonb, text, text, text) to authenticated;