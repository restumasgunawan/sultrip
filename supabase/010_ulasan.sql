create or replace function public.beri_ulasan(p_booking uuid, p_rating int, p_komentar text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_driver uuid;
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Rating harus 1 sampai 5';
  end if;
  if length(p_komentar) > 500 then raise exception 'Ulasan maksimal 500 karakter'; end if;

  select r.driver_id into v_driver
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  where b.id = p_booking and b.passenger_id = uid and b.status = 'completed';

  if not found then raise exception 'Hanya perjalanan selesai yang bisa diulas'; end if;

  insert into public.reviews (booking_id, passenger_id, driver_id, rating, comment)
  values (p_booking, uid, v_driver, p_rating, nullif(trim(p_komentar), ''))
  on conflict (booking_id) do nothing;

  if not found then raise exception 'Perjalanan ini sudah kamu ulas'; end if;
end;
$$;

create or replace function public.ulasan_saya()
returns table (booking_id uuid, rating int)
language sql stable security definer set search_path = '' as $$
  select v.booking_id, v.rating from public.reviews v where v.passenger_id = auth.uid();
$$;

create or replace function public.rating_jadwal(p_trips uuid[])
returns table (trip_id uuid, rata numeric, jumlah int)
language sql stable security definer set search_path = '' as $$
  select t.id, round(avg(v.rating), 1), count(*)::int
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.reviews v on v.driver_id = r.driver_id
  where t.id = any(p_trips)
  group by t.id;
$$;

revoke execute on function public.beri_ulasan(uuid, int, text) from public, anon;
revoke execute on function public.ulasan_saya() from public, anon;
revoke execute on function public.rating_jadwal(uuid[]) from public;
grant execute on function public.beri_ulasan(uuid, int, text) to authenticated;
grant execute on function public.ulasan_saya() to authenticated;
grant execute on function public.rating_jadwal(uuid[]) to anon, authenticated;
