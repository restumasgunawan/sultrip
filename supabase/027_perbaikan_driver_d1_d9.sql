-- SULTRIP perbaikan driver D1-D9:
-- 1. ubah_jadwal (D2): driver dapat mengubah waktu berangkat dan harga jadwal aktif
--    yang belum memiliki pesanan aktif (pending/approved), dengan validasi K10.
-- 2. batalkan_pesanan_driver (D4): driver dapat membatalkan pesanan 'approved'
--    sebelum jam berangkat, tetap menyimpan seat_history dan mengembalikan kursi.
-- 3. ubah_kendaraan (D6): driver dapat memperbarui warna/tipe/merek/model kendaraan
--    (plat nomor tetap dikunci agar tidak melewati verifikasi admin).
-- 4. cabut_driver (D3 - khusus admin/SQL Editor): mencabut status driver aktif.

-- 1. Ubah jadwal (D2)
create or replace function public.ubah_jadwal(
  p_trip uuid,
  p_waktu timestamp,
  p_harga numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_route_id uuid;
  v_mobil uuid;
  v_asal uuid;
  v_tujuan uuid;
  v_status text;
  v_rute_baru uuid;
  v_waktu timestamptz := p_waktu at time zone 'Asia/Makassar';
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  select t.route_id, t.status, r.vehicle_id, r.origin_id, r.destination_id
  into v_route_id, v_status, v_mobil, v_asal, v_tujuan
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  where t.id = p_trip
    and r.driver_id = uid
  for update of t;

  if not found then
    raise exception 'Jadwal tidak ditemukan';
  end if;

  if v_status <> 'scheduled' then
    raise exception 'Hanya jadwal terjadwal yang dapat diubah';
  end if;

  if exists (
    select 1 from public.bookings
    where trip_id = p_trip
      and status in ('pending', 'approved')
  ) then
    raise exception 'Jadwal yang sudah memiliki pesanan aktif tidak bisa diubah. Batalkan jadwal atau hubungi penumpang terlebih dahulu.';
  end if;

  if v_waktu is null or v_waktu <= now() then
    raise exception 'Waktu berangkat harus di masa depan';
  end if;

  if v_waktu > now() + interval '90 days' then
    raise exception 'Jadwal hanya bisa dibuat maksimal 90 hari ke depan';
  end if;

  if p_harga is null or p_harga < 10000 or p_harga > 5000000 then
    raise exception 'Harga harus antara Rp10.000 sampai Rp5.000.000';
  end if;

  if exists (
    select 1 from public.trips t
    join public.driver_routes r on r.id = t.route_id
    where (r.driver_id = uid or r.vehicle_id = v_mobil)
      and t.id <> p_trip
      and t.status <> 'cancelled'
      and t.departure_time > v_waktu - interval '2 hours'
      and t.departure_time < v_waktu + interval '2 hours'
  ) then
    raise exception 'Sudah ada jadwal lain dalam rentang 2 jam dari waktu tersebut';
  end if;

  select id into v_rute_baru
  from public.driver_routes
  where driver_id = uid
    and vehicle_id = v_mobil
    and origin_id = v_asal
    and destination_id = v_tujuan
    and base_price = p_harga
  limit 1;

  if v_rute_baru is null then
    insert into public.driver_routes (driver_id, vehicle_id, origin_id, destination_id, base_price)
    values (uid, v_mobil, v_asal, v_tujuan, p_harga)
    returning id into v_rute_baru;
  end if;

  update public.trips
  set route_id = v_rute_baru,
      departure_time = v_waktu,
      updated_at = now()
  where id = p_trip;
end;
$$;

-- 2. Driver membatalkan pesanan yang sudah disetujui sebelum berangkat (D4)
create or replace function public.batalkan_pesanan_driver(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_trip uuid;
  v_jumlah int;
  v_berangkat timestamptz;
  v_status text;
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  select b.trip_id, b.total_passengers, t.departure_time, b.status
  into v_trip, v_jumlah, v_berangkat, v_status
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  where b.id = p_booking
    and r.driver_id = uid
  for update of b, t;

  if not found then
    raise exception 'Pesanan tidak ditemukan';
  end if;

  if v_status <> 'approved' then
    raise exception 'Hanya pesanan yang sudah disetujui yang bisa dibatalkan dengan aksi ini';
  end if;

  if v_berangkat <= now() then
    raise exception 'Pesanan yang sudah melewati waktu berangkat tidak dapat dibatalkan';
  end if;

  update public.bookings
  set status = 'cancelled',
      seat_history = coalesce(
        seat_history,
        (
          select string_agg(s.seat_number || ' (' || coalesce(s.passenger_gender, '-') || ')', ', ' order by
            case when s.seat_number ~ '^\d+$' then s.seat_number::int else 9999 end,
            s.seat_number
          )
          from public.booking_seats s
          where s.booking_id = p_booking
        )
      ),
      updated_at = now()
  where id = p_booking;

  delete from public.booking_seats
  where booking_id = p_booking;

  update public.trips
  set available_seats = available_seats + v_jumlah,
      updated_at = now()
  where id = v_trip;
end;
$$;

-- 3. Ubah data kendaraan milik driver sendiri (D6)
-- Nomor polisi tidak diubah lewat sini agar tetap terverifikasi admin.
create or replace function public.ubah_kendaraan(
  p_jenis text,
  p_merek text,
  p_model text,
  p_warna text,
  p_kursi int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_mobil uuid;
  v_jenis text := trim(coalesce(p_jenis, ''));
  v_merek text := trim(coalesce(p_merek, ''));
  v_model text := trim(coalesce(p_model, ''));
  v_warna text := trim(coalesce(p_warna, ''));
  v_max_kursi_terisi int;
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  if not exists (select 1 from public.profiles where id = uid and role = 'driver') then
    raise exception 'Hanya driver yang sudah disetujui';
  end if;

  select id into v_mobil
  from public.vehicles
  where driver_id = uid and is_active
  order by created_at desc
  limit 1;

  if v_mobil is null then
    raise exception 'Kendaraan aktif tidak ditemukan';
  end if;

  if char_length(v_jenis) < 2 or char_length(v_jenis) > 50
     or char_length(v_merek) < 2 or char_length(v_merek) > 50
     or char_length(v_model) < 2 or char_length(v_model) > 50
     or char_length(v_warna) < 2 or char_length(v_warna) > 50 then
    raise exception 'Jenis, merek, model, dan warna kendaraan harus 2 sampai 50 karakter';
  end if;

  if p_kursi is null or p_kursi not between 1 and 20 then
    raise exception 'Jumlah kursi harus 1 sampai 20';
  end if;

  select coalesce(max(t.available_seats + (select count(*)::int from public.booking_seats bs where bs.trip_id = t.id)), 0)
  into v_max_kursi_terisi
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  where r.vehicle_id = v_mobil
    and t.status = 'scheduled'
    and t.departure_time > now();

  if p_kursi < v_max_kursi_terisi then
    raise exception 'Jumlah kursi tidak boleh kurang dari total kursi di jadwal aktif (% kursi)', v_max_kursi_terisi;
  end if;

  update public.vehicles
  set vehicle_type = v_jenis,
      brand = v_merek,
      model = v_model,
      color = v_warna,
      seat_capacity = p_kursi,
      updated_at = now()
  where id = v_mobil;
end;
$$;

-- 4. Fungsi khusus admin (SQL Editor / service_role) untuk mencabut status driver (D3)
create or replace function public.cabut_driver(p_driver uuid, p_alasan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set role = 'passenger', updated_at = now()
  where id = p_driver;

  update public.vehicles
  set is_active = false, updated_at = now()
  where driver_id = p_driver;

  update public.driver_routes
  set is_active = false, updated_at = now()
  where driver_id = p_driver;

  update public.driver_verifications
  set status = 'rejected',
      rejection_reason = coalesce(nullif(trim(p_alasan), ''), 'Status driver dicabut oleh admin.'),
      verified_at = now(),
      updated_at = now()
  where driver_id = p_driver;
end;
$$;

revoke execute on function public.ubah_jadwal(uuid, timestamp, numeric) from public, anon;
revoke execute on function public.batalkan_pesanan_driver(uuid) from public, anon;
revoke execute on function public.ubah_kendaraan(text, text, text, text, int) from public, anon;
revoke execute on function public.cabut_driver(uuid, text) from public, anon, authenticated;

grant execute on function public.ubah_jadwal(uuid, timestamp, numeric) to authenticated;
grant execute on function public.batalkan_pesanan_driver(uuid) to authenticated;
grant execute on function public.ubah_kendaraan(text, text, text, text, int) to authenticated;
