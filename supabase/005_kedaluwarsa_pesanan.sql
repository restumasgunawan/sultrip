alter table public.bookings
drop constraint if exists bookings_status_check;

alter table public.bookings
add constraint bookings_status_check
check (status in ('pending', 'approved', 'rejected', 'cancelled', 'completed', 'expired'));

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
    update public.bookings
    set status = 'expired', updated_at = now()
    where id = rec.id;

    delete from public.booking_seats
    where booking_id = rec.id;

    update public.trips
    set available_seats = available_seats + rec.total_passengers, updated_at = now()
    where id = rec.trip_id;
  end loop;
end;
$$;

create or replace function public.pesanan_saya()
returns table (
  id uuid,
  kode text,
  sopir text,
  hp_sopir text,
  kendaraan text,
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
    case when b.status = 'approved' then p.phone end,
    v.brand || ' ' || v.model ||
      case when b.status = 'approved' then ' · ' || v.plate_number else '' end,
    a.name || ' → ' || z.name,
    t.departure_time,
    (select string_agg(s.seat_number, ', ')
     from public.booking_seats s where s.booking_id = b.id),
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

create or replace function public.pesanan_masuk()
returns table (
  id uuid,
  kode text,
  penumpang text,
  hp text,
  alamat text,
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
    a.name || ' → ' || z.name,
    t.departure_time,
    (select string_agg(s.seat_number || ' (' || s.passenger_gender || ')', ', ')
     from public.booking_seats s where s.booking_id = b.id),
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
revoke execute on function public.pesanan_saya() from public, anon;
revoke execute on function public.pesanan_masuk() from public, anon;

grant execute on function public.pesanan_saya() to authenticated;
grant execute on function public.pesanan_masuk() to authenticated;