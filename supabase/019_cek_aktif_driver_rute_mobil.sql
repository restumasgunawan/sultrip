-- SULTRIP perbaikan K4 (Tinggi):
-- Pastikan detail_perjalanan, denah_kursi, dan pesan_kursi memeriksa bahwa
-- rute (r.is_active), kendaraan (v.is_active), dan driver (p.role = 'driver') masih aktif.
-- Driver/rute/kendaraan yang dinonaktifkan tidak bisa lagi dipesan lewat tautan lama.
-- Jalankan setelah supabase/018_nomor_hp_tanpa_unik.sql.

-- 1. detail_perjalanan
create or replace function public.detail_perjalanan(p_trip uuid)
returns table (
  id uuid,
  asal text,
  tujuan text,
  berangkat timestamptz,
  harga numeric,
  sisa_kursi int,
  total_kursi int,
  sopir text,
  kendaraan text,
  jenis_kendaraan text,
  warna text,
  adalah_driver_sendiri boolean,
  sudah_pesan boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    a.name as asal,
    b.name as tujuan,
    t.departure_time as berangkat,
    r.base_price as harga,
    t.available_seats as sisa_kursi,
    (t.available_seats + (select count(*)::int from public.booking_seats bs where bs.trip_id = t.id)) as total_kursi,
    p.full_name as sopir,
    v.brand || ' ' || v.model as kendaraan,
    v.vehicle_type as jenis_kendaraan,
    v.color as warna,
    coalesce(r.driver_id = auth.uid(), false) as adalah_driver_sendiri,
    coalesce(exists (
      select 1 from public.bookings bk
      where bk.trip_id = t.id
        and bk.passenger_id = auth.uid()
        and bk.status in ('pending', 'approved')
    ), false) as sudah_pesan
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  join public.locations a on a.id = r.origin_id
  join public.locations b on b.id = r.destination_id
  where t.id = p_trip
    and t.status = 'scheduled'
    and t.departure_time > now()
    and r.is_active
    and v.is_active
    and p.role = 'driver';
$$;

-- 2. denah_kursi
create or replace function public.denah_kursi(p_trip uuid)
returns table (nomor int, terisi boolean, gender text)
language sql
stable
security definer
set search_path = ''
as $$
  select n, s.id is not null, s.passenger_gender
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  cross join lateral generate_series(
    1,
    t.available_seats + (select count(*)::int from public.booking_seats b where b.trip_id = t.id)
  ) as n
  left join public.booking_seats s on s.trip_id = t.id and s.seat_number = n::text
  where t.id = p_trip
    and t.status = 'scheduled'
    and t.departure_time > now()
    and r.is_active
    and v.is_active
    and p.role = 'driver'
  order by n;
$$;

-- 3. pesan_kursi (menjaga seluruh logika K2, K3, K7, P1-P11)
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
  v_booking uuid;
  v_riwayat_kursi text;
  v_kode text := 'ST-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  -- Bersihkan pesanan menunggu yang sudah kedaluwarsa sebelum cek ketersediaan kursi (K2)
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

  -- K2: Batas maksimal 4 kursi aktif per penumpang untuk satu jadwal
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

  -- K2: Batas maksimal 3 pesanan menunggu persetujuan di semua jadwal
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

  if coalesce(trim(p_alamat), '') = ''
     or coalesce(trim(p_alamat_tujuan), '') = ''
     or coalesce(trim(p_hp), '') = '' then
    raise exception 'Alamat jemput, alamat tujuan, dan nomor HP wajib diisi';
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

  -- P7: Cek kursi bentrok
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

  -- K3: Isi profiles.phone otomatis hanya jika profil belum punya nomor HP
  update public.profiles
  set phone = trim(p_hp), updated_at = now()
  where id = uid
    and coalesce(trim(phone), '') = '';

  -- K7: Simpan snapshot nomor kontak di pesanan
  insert into public.bookings (
    booking_code, trip_id, passenger_id, total_passengers,
    total_price, pickup_address, dropoff_address, contact_phone, seat_history
  )
  values (
    v_kode, p_trip, uid, v_jumlah,
    v_harga * v_jumlah, trim(p_alamat), trim(p_alamat_tujuan), trim(p_hp), v_riwayat_kursi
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

revoke execute on function public.detail_perjalanan(uuid) from public;
revoke execute on function public.denah_kursi(uuid) from public, anon;
revoke execute on function public.pesan_kursi(uuid, jsonb, text, text, text) from public, anon;

grant execute on function public.detail_perjalanan(uuid) to anon, authenticated;
grant execute on function public.denah_kursi(uuid) to authenticated;
grant execute on function public.pesan_kursi(uuid, jsonb, text, text, text) to authenticated;