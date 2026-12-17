-- SULTRIP langkah 3.4: driver yang ditolak bisa memperbaiki data dan mendaftar ulang.
-- Status 'rejected' dikirim ulang sebagai 'pending', data profil dan kendaraan diperbarui.
-- Status 'pending' dan 'approved' tidak bisa dikirim ulang.
-- Dibuat dengan create or replace, jadi izin fungsi tetap sama.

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
    select 1 from public.profiles where phone = trim(p_hp) and id <> uid
  ) then
    raise exception 'Nomor HP ini sudah dipakai akun lain';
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

-- Izin diulang untuk jaga-jaga. Hasilnya sama dengan 001.
revoke execute on function public.daftar_driver(text,text,text,text,text,text,text,int) from public, anon;
grant execute on function public.daftar_driver(text,text,text,text,text,text,text,int) to authenticated;
