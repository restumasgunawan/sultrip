-- SULTRIP perbaikan K11 (Sedang):
-- Batasi tampilan jenis kelamin penumpang di denah_kursi().
-- Akun lain hanya melihat kursi terisi (true/false), bukan jenis kelamin penumpang lain.
-- Driver pemilik jadwal dan penumpang pemilik kursi tetap bisa melihat gender kursi terkait.
-- Tetap menjaga K4 (cek status aktif driver, rute, dan kendaraan).
-- Jalankan setelah supabase/023_validasi_buat_jadwal.sql.

create or replace function public.denah_kursi(p_trip uuid)
returns table (nomor int, terisi boolean, gender text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    n,
    s.id is not null,
    case
      when s.id is null then null
      when r.driver_id = auth.uid() or bk.passenger_id = auth.uid() then s.passenger_gender
      else null
    end
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  cross join lateral generate_series(
    1,
    t.available_seats + (select count(*)::int from public.booking_seats b where b.trip_id = t.id)
  ) as n
  left join public.booking_seats s on s.trip_id = t.id and s.seat_number = n::text
  left join public.bookings bk on bk.id = s.booking_id
  where t.id = p_trip
    and t.status = 'scheduled'
    and t.departure_time > now()
    and r.is_active
    and v.is_active
    and p.role = 'driver'
  order by n;
$$;

revoke execute on function public.denah_kursi(uuid) from public, anon;
grant execute on function public.denah_kursi(uuid) to authenticated;