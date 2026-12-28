-- SULTRIP: audit fixes applied to production on 2026-12-28.
-- Fix pending-booking expiry before trip completion, secure trigger helpers,
-- remove duplicate profile policies, and index unindexed foreign keys.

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

  -- Expire pending bookings first; helper preserves seat history and releases seats.
  perform public.tandai_kedaluwarsa();

  update public.trips
  set status = 'completed', updated_at = now()
  where id = p_trip;

  update public.bookings
  set status = 'completed', updated_at = now()
  where trip_id = p_trip
    and status = 'approved';
end;
$$;

-- Internal trigger/event-trigger helpers must not be callable as public RPCs.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.kunci_nama_driver() from public, anon, authenticated;
revoke execute on function public.notif_pesanan() from public, anon, authenticated;
revoke execute on function public.notif_verifikasi() from public, anon, authenticated;
revoke execute on function public.sinkron_role_driver() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- Keep the equivalent Indonesian profile policies; remove duplicate English copies.
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;

-- Foreign-key indexes for joins, deletes, and referential checks.
create index if not exists idx_admin_logs_admin_id on public.admin_logs(admin_id);
create index if not exists idx_booking_seats_booking_id on public.booking_seats(booking_id);
create index if not exists idx_bookings_passenger_id on public.bookings(passenger_id);
create index if not exists idx_bookings_trip_id on public.bookings(trip_id);
create index if not exists idx_driver_routes_destination_id on public.driver_routes(destination_id);
create index if not exists idx_driver_routes_driver_id on public.driver_routes(driver_id);
create index if not exists idx_driver_routes_origin_id on public.driver_routes(origin_id);
create index if not exists idx_driver_routes_vehicle_id on public.driver_routes(vehicle_id);
create index if not exists idx_driver_verifications_verified_by on public.driver_verifications(verified_by);
create index if not exists idx_notifications_related_booking_id on public.notifications(related_booking_id);
create index if not exists idx_notifications_user_id on public.notifications(user_id);
create index if not exists idx_payments_booking_id on public.payments(booking_id);
create index if not exists idx_reviews_driver_id on public.reviews(driver_id);
create index if not exists idx_reviews_passenger_id on public.reviews(passenger_id);
create index if not exists idx_trips_route_id on public.trips(route_id);
create index if not exists idx_vehicles_driver_id on public.vehicles(driver_id);
