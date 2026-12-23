-- SULTRIP perbaikan K9 (Sedang):
-- Validasi format dan batas panjang teks pada daftar_driver dan pesan_kursi:
-- 1. Nomor HP wajib format nomor Indonesia yang valid (mis. 08xxxxxxxxxx / +628xxxxxxxxxx).
-- 2. Nama, jenis/merek/model/warna mobil, dan alamat wajib tidak kosong & dibatasi panjangnya.
-- 3. Nomor polisi dinormalisasi tanpa spasi & huruf besar (DD 1234 AB == DD1234AB).
-- 4. Seluruh logika K2, K3, K4, K7, 014, dan P1-P11 tetap dipertahankan.
-- Jalankan setelah supabase/021_tutup_akses_kontak_lewat.sql.

-- 1. daftar_driver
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
  v_nama text := trim(coalesce(p_nama, ''));
  v_hp text := regexp_replace(trim(coalesce(p_hp, '')), '[\s\-()]', '', 'g');
  v_jenis text := trim(coalesce(p_jenis, ''));
  v_merek text := trim(coalesce(p_merek, ''));
  v_model text := trim(coalesce(p_model, ''));
  v_warna text := trim(coalesce(p_warna, ''));
  v_plat text := regexp_replace(upper(trim(coalesce(p_plat, ''))), '\s+', '', 'g');
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;

  -- K9: validasi kelengkapan, format, dan batas panjang teks
  if char_length(v_nama) < 3 or char_length(v_nama) > 100 then
    raise exception 'Nama lengkap harus 3 sampai 100 karakter';
  end if;

  if v_hp !~ '^(\+?62|0)[0-9]{8,13}$' then
    raise exception 'Format nomor HP tidak valid. Gunakan angka seperti 081234567890';
  end if;

  if char_length(v_jenis) < 2 or char_length(v_jenis) > 50
     or char_length(v_merek) < 2 or char_length(v_merek) > 50
     or char_length(v_model) < 2 or char_length(v_model) > 50
     or char_length(v_warna) < 2 or char_length(v_warna) > 50 then
    raise exception 'Jenis, merek, model, dan warna kendaraan harus 2 sampai 50 karakter';
  end if;

  if v_plat !~ '^[A-Z0-9]{4,12}$' then
    raise exception 'Format nomor polisi tidak valid (contoh: DD1234AB)';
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

  -- Cek plat setelah dinormalisasi tanpa spasi
  if exists (
    select 1 from public.vehicles
    where regexp_replace(upper(plate_number), '\s+', '', 'g') = v_plat
      and driver_id <> uid
  ) then
    raise exception 'Nomor polisi ini sudah terdaftar';
  end if;

  update public.profiles
  set full_name = v_nama, phone = v_hp, updated_at = now()
  where id = uid;

  if v_status = 'rejected' then
    select id into v_kendaraan
    from public.vehicles where driver_id = uid
    order by created_at desc limit 1;

    update public.vehicles
    set vehicle_type = v_jenis, brand = v_merek, model = v_model,
        plate_number = v_plat, color = v_warna,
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
      (uid, v_jenis, v_merek, v_model, v_plat, v_warna, p_kursi);

    insert into public.driver_verifications (driver_id) values (uid);
  end if;
end;
$$;

-- 2. pesan_kursi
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
  v_alamat text := trim(coalesce(p_alamat, ''));
  v_alamat_tujuan text := trim(coalesce(p_alamat_tujuan, ''));
  v_hp text := regexp_replace(trim(coalesce(p_hp, '')), '[\s\-()]', '', 'g');
  v_kode text := 'ST-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
begin
  if uid is null then
    raise exception 'Kamu belum masuk';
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

revoke execute on function public.daftar_driver(text,text,text,text,text,text,text,int) from public, anon;
revoke execute on function public.pesan_kursi(uuid, jsonb, text, text, text) from public, anon;
grant execute on function public.daftar_driver(text,text,text,text,text,text,text,int) to authenticated;
grant execute on function public.pesan_kursi(uuid, jsonb, text, text, text) to authenticated;