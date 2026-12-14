-- SULTRIP: struktur database per 14 Desember 2026
-- Disusun dari riwayat percakapan, bukan diekspor langsung dari Supabase.
-- JANGAN dijalankan di proyek yang sekarang: semuanya sudah ada di sana.
-- Gunakan hanya untuk membangun ulang di proyek Supabase yang masih kosong.
-- Perubahan berikutnya ditulis di file baru (002_..., 003_...).

-- ========== 1. TABEL ==========
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  gender text check (gender in ('Laki-laki','Perempuan')),
  birth_date date,
  phone text unique,
  role text not null default 'passenger' check (role in ('passenger','driver','admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  province text not null,
  location_type text not null check (location_type in ('city','regency')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, province)
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_type text not null,
  brand text not null,
  model text not null,
  plate_number text not null unique,
  color text,
  seat_capacity integer not null check (seat_capacity > 0),
  vehicle_photo text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.driver_routes (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  origin_id uuid not null references public.locations(id),
  destination_id uuid not null references public.locations(id),
  estimated_duration_minutes integer,
  base_price numeric(12,2) not null check (base_price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (origin_id <> destination_id)
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.driver_routes(id),
  departure_time timestamptz not null,
  arrival_time timestamptz,
  available_seats integer not null check (available_seats >= 0),
  status text not null default 'scheduled'
    check (status in ('scheduled','ongoing','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique,
  trip_id uuid not null references public.trips(id),
  passenger_id uuid not null references public.profiles(id),
  total_passengers integer not null default 1 check (total_passengers > 0),
  total_price numeric(12,2) not null check (total_price >= 0),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','cancelled','completed')),
  pickup_address text,
  notes text,
  booked_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.booking_seats (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  trip_id uuid not null references public.trips(id),
  seat_number text not null,
  passenger_gender text check (passenger_gender in ('Laki-laki','Perempuan')),
  passenger_age integer check (passenger_age >= 0 and passenger_age <= 120),
  price numeric(12,2) not null check (price >= 0),
  created_at timestamptz not null default now(),
  unique (trip_id, seat_number)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id),
  payment_method text not null,
  payment_reference text,
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'pending'
    check (status in ('pending','paid','failed','refunded')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'general',
  related_booking_id uuid references public.bookings(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id),
  passenger_id uuid not null references public.profiles(id),
  driver_id uuid not null references public.profiles(id),
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id),
  action text not null,
  target_table text,
  target_id uuid,
  description text,
  created_at timestamptz not null default now()
);

create table public.driver_verifications (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null unique references public.profiles(id) on delete cascade,
  identity_document_path text,
  driving_license_path text,
  vehicle_document_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  rejection_reason text,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.locations enable row level security;
alter table public.vehicles enable row level security;
alter table public.driver_routes enable row level security;
alter table public.trips enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_seats enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table public.reviews enable row level security;
alter table public.admin_logs enable row level security;
alter table public.driver_verifications enable row level security;

-- ========== 2. AKSES DAN KEBIJAKAN ==========
grant select on public.locations to anon, authenticated;
create policy "baca lokasi aktif" on public.locations for select
  to anon, authenticated using (is_active = true);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, gender, birth_date, phone, avatar_url)
  on public.profiles to authenticated;
create policy "baca profil sendiri" on public.profiles for select
  to authenticated using ((select auth.uid()) = id);
create policy "ubah profil sendiri" on public.profiles for update
  to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

grant select on public.vehicles, public.driver_verifications to authenticated;
create policy "baca kendaraan sendiri" on public.vehicles for select
  to authenticated using ((select auth.uid()) = driver_id);
create policy "baca verifikasi sendiri" on public.driver_verifications for select
  to authenticated using ((select auth.uid()) = driver_id);

-- ========== 3. FUNGSI ==========
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.daftar_driver(
  p_nama text, p_hp text, p_jenis text, p_merek text,
  p_model text, p_plat text, p_warna text, p_kursi int
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;
  if exists (select 1 from public.driver_verifications where driver_id = uid) then
    raise exception 'Kamu sudah pernah mendaftar';
  end if;
  if p_kursi is null or p_kursi not between 1 and 20 then
    raise exception 'Jumlah kursi harus 1 sampai 20';
  end if;

  update public.profiles
  set full_name = trim(p_nama), phone = trim(p_hp), updated_at = now()
  where id = uid;

  insert into public.vehicles
    (driver_id, vehicle_type, brand, model, plate_number, color, seat_capacity)
  values
    (uid, trim(p_jenis), trim(p_merek), trim(p_model),
     upper(trim(p_plat)), trim(p_warna), p_kursi);

  insert into public.driver_verifications (driver_id) values (uid);
end;
$$;

create or replace function public.buat_jadwal(
  p_asal text, p_tujuan text, p_waktu timestamp, p_harga numeric, p_kursi int
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_mobil uuid;
  v_kapasitas int;
  v_asal uuid;
  v_tujuan uuid;
  v_rute uuid;
  v_waktu timestamptz := p_waktu at time zone 'Asia/Makassar';
begin
  if not exists (select 1 from public.profiles where id = uid and role = 'driver') then
    raise exception 'Hanya driver yang sudah disetujui';
  end if;

  select id, seat_capacity into v_mobil, v_kapasitas
  from public.vehicles where driver_id = uid and is_active limit 1;
  select id into v_asal from public.locations where name = p_asal and is_active;
  select id into v_tujuan from public.locations where name = p_tujuan and is_active;

  if v_mobil is null then raise exception 'Kendaraan tidak ditemukan'; end if;
  if v_asal is null or v_tujuan is null or v_asal = v_tujuan then
    raise exception 'Asal dan tujuan tidak valid';
  end if;
  if v_waktu is null or v_waktu <= now() then
    raise exception 'Waktu berangkat harus di masa depan';
  end if;
  if p_harga is null or p_harga <= 0 then raise exception 'Harga tidak valid'; end if;
  if p_kursi is null or p_kursi not between 1 and v_kapasitas then
    raise exception 'Kursi harus 1 sampai %', v_kapasitas;
  end if;
  if exists (
    select 1 from public.trips t
    join public.driver_routes r on r.id = t.route_id
    where r.driver_id = uid and t.departure_time = v_waktu and t.status <> 'cancelled'
  ) then
    raise exception 'Sudah ada jadwal di waktu tersebut';
  end if;

  select id into v_rute from public.driver_routes
  where driver_id = uid and vehicle_id = v_mobil and origin_id = v_asal
    and destination_id = v_tujuan and base_price = p_harga
  limit 1;

  if v_rute is null then
    insert into public.driver_routes (driver_id, vehicle_id, origin_id, destination_id, base_price)
    values (uid, v_mobil, v_asal, v_tujuan, p_harga)
    returning id into v_rute;
  end if;

  insert into public.trips (route_id, departure_time, available_seats)
  values (v_rute, v_waktu, p_kursi);
end;
$$;

create or replace function public.jadwal_saya()
returns table (id uuid, asal text, tujuan text, berangkat timestamptz, harga numeric, kursi int)
language sql stable security definer set search_path = '' as $$
  select t.id, a.name, b.name, t.departure_time, r.base_price, t.available_seats
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.locations a on a.id = r.origin_id
  join public.locations b on b.id = r.destination_id
  where r.driver_id = auth.uid()
  order by t.departure_time;
$$;

create or replace function public.cari_perjalanan(p_asal text, p_tujuan text, p_tanggal date)
returns table (id uuid, sopir text, kendaraan text, warna text,
  berangkat timestamptz, harga numeric, kursi int)
language sql stable security definer set search_path = '' as $$
  select t.id, p.full_name, v.brand || ' ' || v.model, v.color,
         t.departure_time, r.base_price, t.available_seats
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  join public.profiles p on p.id = r.driver_id
  join public.vehicles v on v.id = r.vehicle_id
  join public.locations a on a.id = r.origin_id
  join public.locations b on b.id = r.destination_id
  where a.name = p_asal and b.name = p_tujuan
    and (t.departure_time at time zone 'Asia/Makassar')::date
        between p_tanggal - 7 and p_tanggal + 7
    and t.departure_time > now()
    and t.status = 'scheduled'
    and t.available_seats > 0
    and r.is_active and v.is_active and p.role = 'driver'
  order by
    abs((t.departure_time at time zone 'Asia/Makassar')::date - p_tanggal),
    t.departure_time;
$$;

create or replace function public.denah_kursi(p_trip uuid)
returns table (nomor int, terisi boolean, gender text)
language sql stable security definer set search_path = '' as $$
  select n, s.id is not null, s.passenger_gender
  from public.trips t
  cross join lateral generate_series(
    1,
    t.available_seats + (select count(*)::int from public.booking_seats b where b.trip_id = t.id)
  ) as n
  left join public.booking_seats s on s.trip_id = t.id and s.seat_number = n::text
  where t.id = p_trip and t.status = 'scheduled' and t.departure_time > now()
  order by n;
$$;

create or replace function public.pesan_kursi(
  p_trip uuid, p_kursi jsonb, p_alamat text, p_hp text
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_sisa int;
  v_total int;
  v_harga numeric;
  v_driver uuid;
  v_jumlah int;
  v_booking uuid;
  v_kode text := 'ST-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
begin
  if uid is null then raise exception 'Kamu belum masuk'; end if;

  select t.available_seats, r.base_price, r.driver_id
  into v_sisa, v_harga, v_driver
  from public.trips t
  join public.driver_routes r on r.id = t.route_id
  where t.id = p_trip and t.status = 'scheduled' and t.departure_time > now()
  for update of t;

  if not found then raise exception 'Jadwal tidak tersedia'; end if;
  if v_driver = uid then raise exception 'Tidak bisa memesan jadwal sendiri'; end if;

  v_jumlah := coalesce(jsonb_array_length(p_kursi), 0);
  if v_jumlah < 1 or v_jumlah > v_sisa then raise exception 'Jumlah kursi tidak valid'; end if;
  if coalesce(trim(p_alamat), '') = '' or coalesce(trim(p_hp), '') = '' then
    raise exception 'Alamat jemput dan nomor HP wajib diisi';
  end if;

  select v_sisa + count(*) into v_total from public.booking_seats where trip_id = p_trip;
  if exists (
    select 1 from jsonb_array_elements(p_kursi) k
    where coalesce((k->>'nomor')::int, 0) not between 1 and v_total
       or coalesce(k->>'gender', '') not in ('Laki-laki', 'Perempuan')
  ) then raise exception 'Lengkapi gender untuk setiap kursi'; end if;

  if exists (
    select 1 from public.bookings
    where trip_id = p_trip and passenger_id = uid and status in ('pending', 'approved')
  ) then raise exception 'Kamu sudah punya pesanan di jadwal ini'; end if;

  update public.profiles set phone = trim(p_hp), updated_at = now() where id = uid;

  insert into public.bookings
    (booking_code, trip_id, passenger_id, total_passengers, total_price, pickup_address)
  values (v_kode, p_trip, uid, v_jumlah, v_harga * v_jumlah, trim(p_alamat))
  returning id into v_booking;

  insert into public.booking_seats (booking_id, trip_id, seat_number, passenger_gender, price)
  select v_booking, p_trip, ((k->>'nomor')::int)::text, k->>'gender', v_harga
  from jsonb_array_elements(p_kursi) k;

  update public.trips
  set available_seats = available_seats - v_jumlah, updated_at = now()
  where id = p_trip;

  return v_kode;
end;
$$;

create or replace function public.pesanan_masuk()
returns table (id uuid, kode text, penumpang text, hp text, alamat text,
  rute text, berangkat timestamptz, kursi text, total numeric, status text)
language sql stable security definer set search_path = '' as $$
  select b.id, b.booking_code, p.full_name,
    case when b.status in ('pending', 'approved') then p.phone end,
    case when b.status in ('pending', 'approved') then b.pickup_address end,
    a.name || ' → ' || z.name, t.departure_time,
    (select string_agg(s.seat_number || ' (' || s.passenger_gender || ')', ', ')
     from public.booking_seats s where s.booking_id = b.id),
    b.total_price, b.status
  from public.bookings b
  join public.profiles p on p.id = b.passenger_id
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  join public.locations a on a.id = r.origin_id
  join public.locations z on z.id = r.destination_id
  where r.driver_id = auth.uid()
  order by (b.status = 'pending') desc, t.departure_time;
$$;

create or replace function public.jawab_pesanan(p_booking uuid, p_setuju boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_trip uuid;
  v_jumlah int;
begin
  if p_setuju is null then raise exception 'Pilihan tidak valid'; end if;

  select b.trip_id, b.total_passengers into v_trip, v_jumlah
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  join public.driver_routes r on r.id = t.route_id
  where b.id = p_booking and r.driver_id = auth.uid()
    and b.status = 'pending' and t.departure_time > now()
  for update of b, t;

  if not found then raise exception 'Pesanan tidak bisa dijawab'; end if;

  update public.bookings
  set status = case when p_setuju then 'approved' else 'rejected' end, updated_at = now()
  where id = p_booking;

  if not p_setuju then
    delete from public.booking_seats where booking_id = p_booking;
    update public.trips
    set available_seats = available_seats + v_jumlah, updated_at = now()
    where id = v_trip;
  end if;
end;
$$;

-- ========== 4. IZIN FUNGSI ==========
revoke execute on function public.daftar_driver(text,text,text,text,text,text,text,int) from public, anon;
revoke execute on function public.buat_jadwal(text,text,timestamp,numeric,int) from public, anon;
revoke execute on function public.jadwal_saya() from public, anon;
revoke execute on function public.cari_perjalanan(text,text,date) from public;
revoke execute on function public.denah_kursi(uuid) from public, anon;
revoke execute on function public.pesan_kursi(uuid,jsonb,text,text) from public, anon;
revoke execute on function public.pesanan_masuk() from public, anon;
revoke execute on function public.jawab_pesanan(uuid,boolean) from public, anon;

grant execute on function public.daftar_driver(text,text,text,text,text,text,text,int) to authenticated;
grant execute on function public.buat_jadwal(text,text,timestamp,numeric,int) to authenticated;
grant execute on function public.jadwal_saya() to authenticated;
grant execute on function public.cari_perjalanan(text,text,date) to anon, authenticated;
grant execute on function public.denah_kursi(uuid) to authenticated;
grant execute on function public.pesan_kursi(uuid,jsonb,text,text) to authenticated;
grant execute on function public.pesanan_masuk() to authenticated;
grant execute on function public.jawab_pesanan(uuid,boolean) to authenticated;

-- ========== 5. DATA AWAL ==========
insert into public.locations (name, province, location_type) values
  ('Makassar','Sulawesi Selatan','city'),
  ('Parepare','Sulawesi Selatan','city'),
  ('Palopo','Sulawesi Selatan','city'),
  ('Maros','Sulawesi Selatan','regency'),
  ('Barru','Sulawesi Selatan','regency'),
  ('Mamuju','Sulawesi Barat','regency'),
  ('Majene','Sulawesi Barat','regency'),
  ('Polewali Mandar','Sulawesi Barat','regency'),
  ('Palu','Sulawesi Tengah','city'),
  ('Poso','Sulawesi Tengah','regency'),
  ('Kendari','Sulawesi Tenggara','city'),
  ('Baubau','Sulawesi Tenggara','city'),
  ('Manado','Sulawesi Utara','city'),
  ('Bitung','Sulawesi Utara','city'),
  ('Gorontalo','Gorontalo','city')
on conflict (name, province) do nothing;
