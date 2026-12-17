grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

drop policy if exists "baca notifikasi sendiri" on public.notifications;
create policy "baca notifikasi sendiri" on public.notifications for select
  to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "tandai notifikasi sendiri" on public.notifications;
create policy "tandai notifikasi sendiri" on public.notifications for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.notif_pesanan()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_driver uuid;
  v_penerima uuid;
  v_judul text;
begin
  select r.driver_id into v_driver
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  where t.id = new.trip_id;

  if tg_op = 'INSERT' then
    v_penerima := v_driver;
    v_judul := 'Pesanan baru';
  elsif new.status = old.status then
    return new;
  elsif new.status = 'cancelled' and auth.uid() = new.passenger_id then
    v_penerima := v_driver;
    v_judul := 'Pesanan dibatalkan penumpang';
  else
    v_penerima := new.passenger_id;
    v_judul := case new.status
      when 'approved' then 'Pesanan disetujui'
      when 'rejected' then 'Pesanan ditolak'
      when 'cancelled' then 'Perjalanan dibatalkan sopir'
      when 'completed' then 'Perjalanan selesai, beri ulasan'
      when 'expired' then 'Pesanan kedaluwarsa'
    end;
  end if;

  if v_judul is not null then
    insert into public.notifications (user_id, title, message, type, related_booking_id)
    values (v_penerima, v_judul, 'Kode pesanan ' || new.booking_code, 'booking', new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists notif_pesanan on public.bookings;
create trigger notif_pesanan
after insert or update of status on public.bookings
for each row execute function public.notif_pesanan();

create or replace function public.notif_verifikasi()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> old.status and new.status in ('approved', 'rejected') then
    insert into public.notifications (user_id, title, message, type)
    values (new.driver_id,
      case when new.status = 'approved' then 'Pendaftaran sopir disetujui' else 'Pendaftaran sopir ditolak' end,
      coalesce('Alasan: ' || new.rejection_reason, 'Kamu sudah bisa membuat jadwal.'),
      'verification');
  end if;
  return new;
end;
$$;

drop trigger if exists notif_verifikasi on public.driver_verifications;
create trigger notif_verifikasi
after update of status on public.driver_verifications
for each row execute function public.notif_verifikasi();
