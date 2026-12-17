create or replace function public.cari_perjalanan(p_asal text, p_tujuan text, p_tanggal date)
returns table (id uuid, sopir text, kendaraan text, warna text,
  berangkat timestamptz, harga numeric, kursi int)
language sql stable security definer set search_path = '' as $$
  select t.id, p.full_name, v.brand || ' ' || v.model, v.color,
         t.departure_time, r.base_price, t.available_seats
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  join public.locations a on a.id = r.origin_id
  join public.locations b on b.id = r.destination_id
  where a.name = p_asal and b.name = p_tujuan
    and (t.departure_time at time zone 'Asia/Makassar')::date
        = p_tanggal
    and t.departure_time > now()
    and t.status = 'scheduled'
    and t.available_seats > 0
    and r.is_active and v.is_active and p.role = 'driver'
  order by t.departure_time;
$$;

create or replace function public.pesan_kursi(
  p_trip uuid, p_kursi jsonb, p_alamat text, p_hp text
)
returns text language plpgsql security definer set search_path = '' as $$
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

  if (select count(distinct k->>'nomor') from jsonb_array_elements(p_kursi) k) <> v_jumlah then
    raise exception 'Ada nomor kursi yang dipilih dua kali';
  end if;
  if exists (
    select 1 from public.booking_seats s
    join jsonb_array_elements(p_kursi) k on s.seat_number = ((k->>'nomor')::int)::text
    where s.trip_id = p_trip
  ) then raise exception 'Kursi sudah terisi, pilih kursi lain'; end if;

  if exists (
    select 1 from public.bookings
    where trip_id = p_trip and passenger_id = uid and status in ('pending', 'approved')
  ) then raise exception 'Kamu sudah punya pesanan di jadwal ini'; end if;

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

create or replace function public.daftar_driver(
  p_nama text, p_hp text, p_jenis text, p_merek text,
  p_model text, p_plat text, p_warna text, p_kursi int
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;
  if exists (select 1 from public.driver_verifications where driver_id = uid and status <> 'rejected') then
    raise exception 'Kamu sudah pernah mendaftar';
  end if;
  if p_kursi is null or p_kursi not between 1 and 20 then
    raise exception 'Jumlah kursi harus 1 sampai 20';
  end if;

  update public.profiles
  set full_name = trim(p_nama), phone = trim(p_hp), updated_at = now()
  where id = uid;

  update public.vehicles
  set vehicle_type = trim(p_jenis), brand = trim(p_merek), model = trim(p_model),
      plate_number = upper(trim(p_plat)), color = trim(p_warna),
      seat_capacity = p_kursi, updated_at = now()
  where driver_id = uid;

  if not found then
    insert into public.vehicles
      (driver_id, vehicle_type, brand, model, plate_number, color, seat_capacity)
    values
      (uid, trim(p_jenis), trim(p_merek), trim(p_model),
       upper(trim(p_plat)), trim(p_warna), p_kursi);
  end if;

  insert into public.driver_verifications (driver_id) values (uid)
  on conflict (driver_id) do update
  set status = 'pending', rejection_reason = null, verified_at = null,
      verified_by = null, updated_at = now();
end;
$$;

create or replace function public.selesaikan_jadwal(p_trip uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_status text;
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  select t.status
  into v_status
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  where t.id = p_trip
    and r.driver_id = uid
  for update of t;

  if not found then
    raise exception 'Jadwal tidak ditemukan';
  end if;

  if v_status <> 'scheduled' then
    raise exception 'Jadwal ini tidak dapat diselesaikan';
  end if;

  if exists (select 1 from public.trips where id = p_trip and departure_time > now()) then
    raise exception 'Jadwal belum berangkat';
  end if;

  update public.trips
  set status = 'completed', updated_at = now()
  where id = p_trip;

  update public.bookings
  set status = 'completed', updated_at = now()
  where trip_id = p_trip
    and status = 'approved';

  delete from public.booking_seats
  where booking_id in (
    select id from public.bookings
    where trip_id = p_trip and status = 'pending'
  );

  update public.bookings
  set status = 'rejected', updated_at = now()
  where trip_id = p_trip
    and status = 'pending';
end;
$$;

-- Role mengikuti status verifikasi secara otomatis
create or replace function public.sinkron_role_driver()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
  set role = case when new.status = 'approved' then 'driver' else 'passenger' end,
      updated_at = now()
  where id = new.driver_id and role <> 'admin';
  return new;
end;
$$;

drop trigger if exists sinkron_role_driver on public.driver_verifications;
create trigger sinkron_role_driver
after insert or update of status on public.driver_verifications
for each row execute function public.sinkron_role_driver();

update public.profiles p
set role = case when v.status = 'approved' then 'driver' else 'passenger' end
from public.driver_verifications v
where v.driver_id = p.id and p.role <> 'admin';
