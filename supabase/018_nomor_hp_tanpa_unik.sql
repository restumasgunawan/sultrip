-- SULTRIP perbaikan K3 (dan sekaligus K7):
-- 1. Hapus constraint UNIQUE pada profiles.phone karena nomor HP belum diverifikasi OTP.
--    Pemilik asli tidak lagi terblokir oleh orang lain, dan keluarga bisa memakai 1 nomor.
-- 2. Simpan snapshot nomor kontak penumpang di bookings.contact_phone agar perubahan
--    nomor di pesanan baru tidak mengubah nomor pada pesanan lama (K7).
-- 3. Pertahankan logika daftar ulang driver dari 014 dan batas kursi/kedaluwarsa dari 017.
-- Jalankan setelah supabase/017_batas_kursi_dan_kedaluwarsa.sql.

-- 1. Lepas constraint/index unik pada profiles.phone
alter table public.profiles
  drop constraint if exists profiles_phone_key;

drop index if exists public.profiles_phone_key;

-- 2. Tambah kolom contact_phone pada bookings dan isi untuk pesanan lama
alter table public.bookings
  add column if not exists contact_phone text;

update public.bookings b
set contact_phone = p.phone
from public.profiles p
where b.passenger_id = p.id
  and b.contact_phone is null
  and p.phone is not null;

-- 3. Perbarui daftar_driver (tanpa blokir nomor HP unik, logika 014 tetap utuh)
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
  v_status text;
  v_kendaraan uuid;
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;

  if coalesce(trim(p_nama), '') = '' or coalesce(trim(p_hp), '') = ''
     or coalesce(trim(p_plat), '') = '' then
    raise exception 'Nama, nomor HP, dan nomor polisi wajib diisi';
  end if;
  if p_kursi is null or p_kursi not between 1 and 20 then
    raise exception 'Jumlah kursi harus 1 sampai 20';
  end if;

  select status into v_status
  from public.driver_verifications where driver_id = uid;

  if v_status = 'pending' then
    raise exception 'Pendaftaranmu masih menunggu persetujuan admin';
  end if;
  if v_status = 'approved' then
    raise exception 'Kamu sudah terdaftar sebagai driver';
  end if;

  if exists (
    select 1 from public.vehicles
    where plate_number = upper(trim(p_plat)) and driver_id <> uid
  ) then
    raise exception 'Nomor polisi ini sudah terdaftar';
  end if;

  update public.profiles
  set full_name = trim(p_nama), phone = trim(p_hp), updated_at = now()
  where id = uid;

  if v_status = 'rejected' then
    select id into v_kendaraan
    from public.vehicles where driver_id = uid
    order by created_at desc limit 1;

    update public.vehicles
    set vehicle_type = trim(p_jenis), brand = trim(p_merek), model = trim(p_model),
        plate_number = upper(trim(p_plat)), color = trim(p_warna),
        seat_capacity = p_kursi, is_active = true, updated_at = now()
    where id = v_kendaraan;

    update public.driver_verifications
    set status = 'pending', rejection_reason = null,
        verified_at = null, verified_by = null, updated_at = now()
    where driver_id = uid;
  else
    insert into public.vehicles
      (driver_id, vehicle_type, brand, model, plate_number, color, seat_capacity)
    values
      (uid, trim(p_jenis), trim(p_merek), trim(p_model),
       upper(trim(p_plat)), trim(p_warna), p_kursi);

    insert into public.driver_verifications (driver_id) values (uid);
  end if;
end;
$$;

-- 4. Perbarui pesan_kursi (tanpa blokir nomor HP unik, simpan snapshot ke bookings.contact_phone,
--    dan hanya isi profiles.phone jika masih kosong agar tidak menimpa nomor utama akun)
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

  -- Isi profiles.phone otomatis hanya jika profil belum punya nomor HP
  update public.profiles
  set phone = trim(p_hp), updated_at = now()
  where id = uid
    and coalesce(trim(phone), '') = '';

  -- Simpan snapshot nomor kontak di pesanan (K7)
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

-- 5. Perbarui pesanan_masuk agar membaca nomor kontak dari bookings.contact_phone (K7)
create or replace function public.pesanan_masuk()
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
    case when b.status in ('pending', 'approved') then coalesce(b.contact_phone, p.phone) end,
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

revoke execute on function public.daftar_driver(text,text,text,text,text,text,text,int) from public, anon;
revoke execute on function public.pesan_kursi(uuid, jsonb, text, text, text) from public, anon;
revoke execute on function public.pesanan_masuk() from public, anon;

grant execute on function public.daftar_driver(text,text,text,text,text,text,text,int) to authenticated;
grant execute on function public.pesan_kursi(uuid, jsonb, text, text, text) to authenticated;
grant execute on function public.pesanan_masuk() to authenticated;