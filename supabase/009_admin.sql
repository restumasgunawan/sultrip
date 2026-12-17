create or replace function public.daftar_verifikasi()
returns table (driver_id uuid, nama text, hp text, email text, kendaraan text,
  plat text, kursi int, status text, didaftar timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Halaman ini khusus admin';
  end if;

  return query
  select d.driver_id, p.full_name, p.phone, u.email::text,
    concat_ws(' ', v.brand, v.model, v.color), v.plate_number, v.seat_capacity,
    d.status, d.updated_at
  from public.driver_verifications d
  join public.profiles p on p.id = d.driver_id
  join auth.users u on u.id = d.driver_id
  left join public.vehicles v on v.driver_id = d.driver_id and v.is_active
  order by (d.status = 'pending') desc, d.updated_at desc;
end;
$$;

create or replace function public.jawab_verifikasi(p_driver uuid, p_setuju boolean, p_alasan text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles where id = uid and role = 'admin') then
    raise exception 'Halaman ini khusus admin';
  end if;
  if p_setuju is null then raise exception 'Pilihan tidak valid'; end if;
  if not p_setuju and coalesce(trim(p_alasan), '') = '' then
    raise exception 'Alasan penolakan wajib diisi';
  end if;

  update public.driver_verifications
  set status = case when p_setuju then 'approved' else 'rejected' end,
      rejection_reason = case when p_setuju then null else trim(p_alasan) end,
      verified_at = now(), verified_by = uid, updated_at = now()
  where driver_id = p_driver and status = 'pending';

  if not found then raise exception 'Pendaftaran ini sudah diproses'; end if;

  insert into public.admin_logs (admin_id, action, target_table, target_id, description)
  values (uid, case when p_setuju then 'setujui_driver' else 'tolak_driver' end,
    'driver_verifications', p_driver, p_alasan);
end;
$$;

revoke execute on function public.daftar_verifikasi() from public, anon;
revoke execute on function public.jawab_verifikasi(uuid, boolean, text) from public, anon;
grant execute on function public.daftar_verifikasi() to authenticated;
grant execute on function public.jawab_verifikasi(uuid, boolean, text) to authenticated;
