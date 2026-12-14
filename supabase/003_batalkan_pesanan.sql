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
  set status = 'cancelled', updated_at = now()
  where id = p_booking;

  delete from public.booking_seats
  where booking_id = p_booking;

  update public.trips
  set available_seats = available_seats + v_jumlah, updated_at = now()
  where id = v_trip;
end;
$$;

revoke execute on function public.batalkan_pesanan(uuid) from public, anon;
grant execute on function public.batalkan_pesanan(uuid) to authenticated;