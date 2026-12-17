-- SULTRIP langkah 5.0: perbaikan wajib sebelum uji coba.
-- Jadwal hanya bisa diselesaikan setelah jam berangkat.
-- Sebelumnya jadwal minggu depan pun bisa ditandai selesai dan pesanan menunggu ikut ditolak.
-- create or replace, jadi izin fungsi tidak berubah.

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
