-- SULTRIP langkah 3.1: pesan error berbahasa Indonesia untuk nomor HP yang sudah dipakai.
-- Dibuat dengan create or replace, jadi nama, parameter, dan izin fungsi tetap sama.
-- File 001 sampai 005 tidak diubah.

create or replace function public.daftar_driver(
  p_nama text, p_hp text, p_jenis text, p_merek text,
  p_model text, p_plat text, p_warna text, p_kursi int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;
  if exists (select 1 from public.driver_verifications where driver_id = uid) then
    raise exception 'Kamu sudah pernah mendaftar';
  end if;
  if p_kursi is null or p_kursi not between 1 and 20 then
    raise exception 'Jumlah kursi harus 1 sampai 20';
  end if;
  if exists (
    select 1 from public.profiles
    where phone = trim(p_hp) and id <> uid
  ) then
    raise exception 'Nomor HP ini sudah dipakai akun lain';
  end if;

  update public.profiles
  set full_name = trim(p_nama), phone = trim(p_hp), updated_at = now()
  where id = uid;

  insert into public.vehicles
    (driver_id, vehicle_type, brand, model, plate_number, color, seat_capacity)
  values
    (uid, trim(p_jenis), trim(p_merek), trim(p_model),
     upper(trim(p_plat)), trim(p_warna), p_kursi);

  insert into public.driver_verifications (driver_id) values (uid);
end;
$$;

create or replace function public.pesan_kursi(
  p_trip uuid, p_kursi jsonb, p_alamat text, p_hp text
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
  v_booking uuid;
  v_kode text := 'ST-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;

  select t.available_seats, r.base_price, r.driver_id
  into v_sisa, v_harga, v_driver
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  where t.id = p_trip and t.status = 'scheduled' and t.departure_time > now()
  for update of t;

  if not found then raise exception 'Jadwal tidak tersedia'; end if;
  if v_driver = uid then raise exception 'Tidak bisa memesan jadwal sendiri'; end if;

  v_jumlah := coalesce(jsonb_array_length(p_kursi), 0);
  if v_jumlah < 1 or v_jumlah > v_sisa then raise exception 'Jumlah kursi tidak valid'; end if;
  if coalesce(trim(p_alamat), '') = '' or coalesce(trim(p_hp), '') = '' then
    raise exception 'Alamat jemput dan nomor HP wajib diisi';
  end if;

  select v_sisa + count(*) into v_total from public.booking_seats where trip_id = p_trip;
  if exists (
    select 1 from jsonb_array_elements(p_kursi) k
    where coalesce((k->>'nomor')::int, 0) not between 1 and v_total
       or coalesce(k->>'gender', '') not in ('Laki-laki', 'Perempuan')
  ) then raise exception 'Lengkapi gender untuk setiap kursi'; end if;

  if exists (
    select 1 from public.bookings
    where trip_id = p_trip and passenger_id = uid and status in ('pending', 'approved')
  ) then raise exception 'Kamu sudah punya pesanan di jadwal ini'; end if;

  if exists (
    select 1 from public.profiles
    where phone = trim(p_hp) and id <> uid
  ) then
    raise exception 'Nomor HP ini sudah dipakai akun lain';
  end if;

  update public.profiles set phone = trim(p_hp), updated_at = now() where id = uid;

  insert into public.bookings
    (booking_code, trip_id, passenger_id, total_passengers, total_price, pickup_address)
  values (v_kode, p_trip, uid, v_jumlah, v_harga * v_jumlah, trim(p_alamat))
  returning id into v_booking;

  insert into public.booking_seats (booking_id, trip_id, seat_number, passenger_gender, price)
  select v_booking, p_trip, ((k->>'nomor')::int)::text, k->>'gender', v_harga
  from jsonb_array_elements(p_kursi) k;

  update public.trips
  set available_seats = available_seats - v_jumlah, updated_at = now()
  where id = p_trip;

  return v_kode;
end;
$$;

-- Izin diulang untuk jaga-jaga. Hasilnya sama dengan 001.
revoke execute on function public.daftar_driver(text,text,text,text,text,text,text,int) from public, anon;
revoke execute on function public.pesan_kursi(uuid,jsonb,text,text) from public, anon;
grant execute on function public.daftar_driver(text,text,text,text,text,text,text,int) to authenticated;
grant execute on function public.pesan_kursi(uuid,jsonb,text,text) to authenticated;
