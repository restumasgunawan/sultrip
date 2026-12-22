-- SULTRIP: perbaikan alur pemesanan (P1, P2, P7, P8, P9, P10).
-- Jalankan file ini di SQL Editor Supabase setelah migrasi 001-015.

-- 1. Tambah kolom alamat tujuan (P2) dan riwayat kursi (P10) di tabel bookings
alter table public.bookings
  add column if not exists dropoff_address text;

alter table public.bookings
  add column if not exists seat_history text;

-- Isi riwayat kursi untuk pesanan lama yang datanya masih ada di booking_seats
update public.bookings b
set seat_history = sub.kursi
from (
  select
    booking_id,
    string_agg(seat_number || ' (' || coalesce(passenger_gender, '-') || ')', ', ' order by
      case when seat_number ~ '^\d+$' then seat_number::int else 9999 end,
      seat_number
    ) as kursi
  from public.booking_seats
  group by booking_id
) sub
where b.id = sub.booking_id
  and b.seat_history is null;

-- 2. Fungsi detail_perjalanan untuk menampilkan info lengkap di halaman Pilih Kursi (P1, P5, P9, P11)
-- Bisa diakses oleh tamu (anon) maupun pengguna yang sudah masuk (authenticated).
drop function if exists public.detail_perjalanan(uuid);

create function public.detail_perjalanan(p_trip uuid)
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
    and t.departure_time > now();
$$;

revoke execute on function public.detail_perjalanan(uuid) from public;
grant execute on function public.detail_perjalanan(uuid) to anon, authenticated;

-- 3. Perbarui fungsi pesan_kursi (P2 alamat tujuan, P7 pesan kursi bentrok, P8 boleh tambah kursi/pesan ulang, P10 simpan seat_history)
drop function if exists public.pesan_kursi(uuid, jsonb, text, text);
drop function if exists public.pesan_kursi(uuid, jsonb, text, text, text);

create function public.pesan_kursi(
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
  v_booking uuid;
  v_riwayat_kursi text;
  v_kode text := 'ST-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  select t.available_seats, r.base_price, r.driver_id
  into v_sisa, v_harga, v_driver
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  where t.id = p_trip and t.status = 'scheduled' and t.departure_time > now()
  for update of t;

  if not found then
    raise exception 'Jadwal tidak tersedia';
  end if;

  if v_driver = uid then
    raise exception 'Tidak bisa memesan jadwal sendiri';
  end if;

  v_jumlah := coalesce(jsonb_array_length(p_kursi), 0);
  if v_jumlah < 1 then
    raise exception 'Pilih minimal satu kursi';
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

  -- Cek apakah kursi sudah keburu dipesan orang lain (P7)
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

  if exists (
    select 1 from public.profiles
    where phone = trim(p_hp) and id <> uid
  ) then
    raise exception 'Nomor HP ini sudah dipakai akun lain';
  end if;

  select string_agg(((k->>'nomor')::int)::text || ' (' || (k->>'gender') || ')', ', ' order by (k->>'nomor')::int)
  into v_riwayat_kursi
  from jsonb_array_elements(p_kursi) k;

  update public.profiles
  set phone = trim(p_hp), updated_at = now()
  where id = uid;

  -- P8: penumpang boleh menambah kursi / membuat pesanan tambahan di jadwal yang sama
  -- selama kursi yang dipilih masih kosong.
  insert into public.bookings (
    booking_code, trip_id, passenger_id, total_passengers,
    total_price, pickup_address, dropoff_address, seat_history
  )
  values (
    v_kode, p_trip, uid, v_jumlah,
    v_harga * v_jumlah, trim(p_alamat), trim(p_alamat_tujuan), v_riwayat_kursi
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

-- 4. Simpan riwayat kursi sebelum menghapus booking_seats di semua aksi perubahan status (P10)
create or replace function public.jawab_pesanan(p_booking uuid, p_setuju boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip uuid;
  v_jumlah int;
begin
  if p_setuju is null then
    raise exception 'Pilihan tidak valid';
  end if;

  select b.trip_id, b.total_passengers
  into v_trip, v_jumlah
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  where b.id = p_booking
    and r.driver_id = auth.uid()
    and b.status = 'pending'
    and t.departure_time > now()
  for update of b, t;

  if not found then
    raise exception 'Pesanan tidak bisa dijawab';
  end if;

  update public.bookings
  set status = case when p_setuju then 'approved' else 'rejected' end,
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

  if not p_setuju then
    delete from public.booking_seats where booking_id = p_booking;
    update public.trips
    set available_seats = available_seats + v_jumlah, updated_at = now()
    where id = v_trip;
  end if;
end;
$$;

create or replace function public.batalkan_pesanan(p_booking uuid)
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
  v_trip_status text;
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  select b.trip_id, b.total_passengers, t.departure_time, b.status, t.status
  into v_trip, v_jumlah, v_berangkat, v_status, v_trip_status
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  where b.id = p_booking
    and b.passenger_id = uid
  for update of b, t;

  if not found then
    raise exception 'Pesanan tidak ditemukan';
  end if;

  if v_status not in ('pending', 'approved') then
    raise exception 'Pesanan ini tidak dapat dibatalkan';
  end if;

  if v_trip_status <> 'scheduled' then
    raise exception 'Jadwal perjalanan sudah tidak aktif';
  end if;

  if v_berangkat <= now() + interval '3 hours' then
    raise exception 'Pembatalan paling lambat 3 jam sebelum berangkat';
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
  set available_seats = available_seats + v_jumlah, updated_at = now()
  where id = v_trip;
end;
$$;

create or replace function public.batalkan_jadwal(p_trip uuid)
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
    raise exception 'Jadwal ini tidak dapat dibatalkan';
  end if;

  update public.trips
  set status = 'cancelled', updated_at = now()
  where id = p_trip;

  update public.bookings b
  set status = 'cancelled',
      seat_history = coalesce(
        b.seat_history,
        (
          select string_agg(s.seat_number || ' (' || coalesce(s.passenger_gender, '-') || ')', ', ' order by
            case when s.seat_number ~ '^\d+$' then s.seat_number::int else 9999 end,
            s.seat_number
          )
          from public.booking_seats s
          where s.booking_id = b.id
        )
      ),
      updated_at = now()
  where b.trip_id = p_trip
    and b.status in ('pending', 'approved');

  delete from public.booking_seats
  where trip_id = p_trip;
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
  v_berangkat timestamptz;
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
  end if;

  select t.status, t.departure_time
  into v_status, v_berangkat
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

  if v_berangkat > now() then
    raise exception 'Jadwal baru bisa diselesaikan setelah jam berangkat';
  end if;

  update public.trips
  set status = 'completed', updated_at = now()
  where id = p_trip;

  update public.bookings
  set status = 'completed', updated_at = now()
  where trip_id = p_trip
    and status = 'approved';

  update public.bookings b
  set status = 'rejected',
      seat_history = coalesce(
        b.seat_history,
        (
          select string_agg(s.seat_number || ' (' || coalesce(s.passenger_gender, '-') || ')', ', ' order by
            case when s.seat_number ~ '^\d+$' then s.seat_number::int else 9999 end,
            s.seat_number
          )
          from public.booking_seats s
          where s.booking_id = b.id
        )
      ),
      updated_at = now()
  where b.trip_id = p_trip
    and b.status = 'pending';

  delete from public.booking_seats
  where booking_id in (
    select id from public.bookings
    where trip_id = p_trip and status = 'rejected'
  );
end;
$$;

create or replace function public.tandai_kedaluwarsa()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec record;
begin
  for rec in
    select b.id, b.trip_id, b.total_passengers
    from public.bookings b
    join public.trips t on t.id = b.trip_id
    where b.status = 'pending'
      and t.departure_time <= now()
    for update of b, t
  loop
    update public.bookings b
    set status = 'expired',
        seat_history = coalesce(
          b.seat_history,
          (
            select string_agg(s.seat_number || ' (' || coalesce(s.passenger_gender, '-') || ')', ', ' order by
              case when s.seat_number ~ '^\d+$' then s.seat_number::int else 9999 end,
              s.seat_number
            )
            from public.booking_seats s
            where s.booking_id = b.id
          )
        ),
        updated_at = now()
    where b.id = rec.id;

    delete from public.booking_seats
    where booking_id = rec.id;

    update public.trips
    set available_seats = available_seats + rec.total_passengers, updated_at = now()
    where id = rec.trip_id;
  end loop;
end;
$$;

-- 5. Perbarui pesanan_saya agar menampilkan riwayat kursi, alamat jemput, dan alamat tujuan (P2, P10)
drop function if exists public.pesanan_saya();

create function public.pesanan_saya()
returns table (
  id uuid,
  kode text,
  sopir text,
  hp_sopir text,
  kendaraan text,
  rute text,
  berangkat timestamptz,
  kursi text,
  alamat_jemput text,
  alamat_tujuan text,
  total numeric,
  status text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.tandai_kedaluwarsa();

  return query
  select
    b.id,
    b.booking_code,
    p.full_name,
    case when b.status = 'approved' then p.phone end,
    v.brand || ' ' || v.model ||
      case when b.status = 'approved' then ' · ' || v.plate_number else '' end,
    a.name || ' → ' || z.name,
    t.departure_time,
    coalesce(
      (
        select string_agg(s.seat_number || ' (' || coalesce(s.passenger_gender, '-') || ')', ', ' order by
          case when s.seat_number ~ '^\d+$' then s.seat_number::int else 9999 end,
          s.seat_number
        )
        from public.booking_seats s
        where s.booking_id = b.id
      ),
      b.seat_history
    ),
    b.pickup_address,
    b.dropoff_address,
    b.total_price,
    b.status
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  join public.locations a on a.id = r.origin_id
  join public.locations z on z.id = r.destination_id
  where b.passenger_id = auth.uid()
  order by b.booked_at desc;
end;
$$;

-- 6. Perbarui pesanan_masuk agar driver menerima alamat tujuan & riwayat kursi tetap utuh (P2, P10)
drop function if exists public.pesanan_masuk();

create function public.pesanan_masuk()
returns table (
  id uuid,
  kode text,
  penumpang text,
  hp text,
  alamat text,
  alamat_tujuan text,
  rute text,
  berangkat timestamptz,
  kursi text,
  total numeric,
  status text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.tandai_kedaluwarsa();

  return query
  select
    b.id,
    b.booking_code,
    p.full_name,
    case when b.status in ('pending', 'approved') then p.phone end,
    case when b.status in ('pending', 'approved') then b.pickup_address end,
    case when b.status in ('pending', 'approved') then b.dropoff_address end,
    a.name || ' → ' || z.name,
    t.departure_time,
    coalesce(
      (
        select string_agg(s.seat_number || ' (' || coalesce(s.passenger_gender, '-') || ')', ', ' order by
          case when s.seat_number ~ '^\d+$' then s.seat_number::int else 9999 end,
          s.seat_number
        )
        from public.booking_seats s
        where s.booking_id = b.id
      ),
      b.seat_history
    ),
    b.total_price,
    b.status
  from public.bookings b
  join public.profiles p on p.id = b.passenger_id
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  join public.locations a on a.id = r.origin_id
  join public.locations z on z.id = r.destination_id
  where r.driver_id = auth.uid()
  order by (b.status = 'pending') desc, t.departure_time;
end;
$$;

revoke execute on function public.tandai_kedaluwarsa() from public, anon, authenticated;
revoke execute on function public.jawab_pesanan(uuid, boolean) from public, anon;
revoke execute on function public.batalkan_pesanan(uuid) from public, anon;
revoke execute on function public.batalkan_jadwal(uuid) from public, anon;
revoke execute on function public.selesaikan_jadwal(uuid) from public, anon;
revoke execute on function public.pesanan_saya() from public, anon;
revoke execute on function public.pesanan_masuk() from public, anon;

grant execute on function public.jawab_pesanan(uuid, boolean) to authenticated;
grant execute on function public.batalkan_pesanan(uuid) to authenticated;
grant execute on function public.batalkan_jadwal(uuid) to authenticated;
grant execute on function public.selesaikan_jadwal(uuid) to authenticated;
grant execute on function public.pesanan_saya() to authenticated;
grant execute on function public.pesanan_masuk() to authenticated;
