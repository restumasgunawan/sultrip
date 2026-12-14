create or replace function public.pesanan_saya()
returns table (
  id uuid, kode text, sopir text, hp_sopir text, kendaraan text,
  rute text, berangkat timestamptz, kursi text, total numeric, status text
)
language sql stable security definer
set search_path = ''
as $$
  select b.id, b.booking_code, p.full_name,
    case when b.status = 'approved' then p.phone end,
    v.brand || ' ' || v.model ||
      case when b.status = 'approved' then ' · ' || v.plate_number else '' end,
    a.name || ' → ' || z.name, t.departure_time,
    (select string_agg(s.seat_number, ', ')
     from public.booking_seats s where s.booking_id = b.id),
    b.total_price, b.status
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  join public.locations a on a.id = r.origin_id
  join public.locations z on z.id = r.destination_id
  where b.passenger_id = auth.uid()
  order by b.booked_at desc;
$$;

revoke execute on function public.pesanan_saya() from public, anon;
grant execute on function public.pesanan_saya() to authenticated;