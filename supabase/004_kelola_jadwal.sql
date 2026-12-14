drop function if exists public.jadwal_saya();

create function public.jadwal_saya()
returns table (
  id uuid,
  asal text,
  tujuan text,
  berangkat timestamptz,
  harga numeric,
  kursi int,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, a.name, b.name, t.departure_time, r.base_price, t.available_seats, t.status
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.locations a on a.id = r.origin_id
  join public.locations b on b.id = r.destination_id
  where r.driver_id = auth.uid()
  order by (t.status = 'scheduled') desc, t.departure_time;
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

  update public.bookings
  set status = 'cancelled', updated_at = now()
  where trip_id = p_trip
    and status in ('pending', 'approved');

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

revoke execute on function public.jadwal_saya() from public, anon;
revoke execute on function public.batalkan_jadwal(uuid) from public, anon;
revoke execute on function public.selesaikan_jadwal(uuid) from public, anon;

grant execute on function public.jadwal_saya() to authenticated;
grant execute on function public.batalkan_jadwal(uuid) to authenticated;
grant execute on function public.selesaikan_jadwal(uuid) to authenticated;