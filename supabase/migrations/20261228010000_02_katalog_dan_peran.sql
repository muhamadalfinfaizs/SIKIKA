begin;

-- 03_katalog_booking
alter table public.kamar add column foto_paths text[] not null default '{}'
  check (cardinality(foto_paths) <= 4);

create table public.booking_kamar (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete set null,
  kamar_id text not null references public.kamar(id),
  nomor_kamar text not null,
  nama text not null,
  whatsapp text not null,
  tgl_mulai date not null,
  tgl_akhir date not null,
  durasi_bulan integer not null check (durasi_bulan in (1, 3, 6, 12)),
  total numeric not null check (total > 0),
  status text not null default 'Diajukan' check (status in (
    'Diajukan', 'Menunggu pembayaran', 'Periksa pembayaran', 'Lunas', 'Check-in', 'Ditolak', 'Dibatalkan'
  )),
  instruksi_bayar text,
  bukti_path text,
  catatan text,
  transaksi_id text references public.transaksi_sewa(id),
  dibuat timestamptz not null default now()
);

create unique index booking_kamar_ditahan on public.booking_kamar (kamar_id)
  where status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas');
create unique index booking_customer_terbuka on public.booking_kamar (customer_id, kamar_id)
  where status in ('Diajukan', 'Menunggu pembayaran', 'Periksa pembayaran', 'Lunas');

alter table public.booking_kamar enable row level security;
revoke all on public.booking_kamar from public, anon, authenticated;
grant select on public.booking_kamar to authenticated;
create policy booking_baca on public.booking_kamar for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.kost_ika_is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('sikika-foto-kamar', 'sikika-foto-kamar', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('sikika-bukti-bayar', 'sikika-bukti-bayar', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy foto_kamar_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'sikika-foto-kamar' and (select public.kost_ika_is_admin()));
create policy foto_kamar_admin_baca on storage.objects for select to authenticated
  using (bucket_id = 'sikika-foto-kamar' and (select public.kost_ika_is_admin()));
create policy foto_kamar_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'sikika-foto-kamar' and (select public.kost_ika_is_admin())
    and not exists (select 1 from public.kamar k where name = any(k.foto_paths)));

create policy bukti_bayar_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'sikika-bukti-bayar'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (select 1 from public.booking_kamar b
      where b.customer_id = (select auth.uid()) and b.id::text = split_part(name, '/', 2)
        and b.status = 'Menunggu pembayaran'));
create policy bukti_bayar_baca on storage.objects for select to authenticated
  using (bucket_id = 'sikika-bukti-bayar'
    and (split_part(name, '/', 1) = (select auth.uid())::text
      or ((select public.kost_ika_is_admin())
        and exists (select 1 from public.booking_kamar b where b.bukti_path = name))));
create policy bukti_bayar_hapus_draf on storage.objects for delete to authenticated
  using (bucket_id = 'sikika-bukti-bayar'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and not exists (select 1 from public.booking_kamar b where b.bukti_path = name));

create function public.sikika_katalog()
returns table (id text, nomor_kamar text, lantai integer, tipe text, fasilitas text,
  harga_sewa numeric, foto_paths text[], tersedia boolean)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.nomor_kamar, k.lantai, k.tipe, k.fasilitas, k.harga_sewa, k.foto_paths,
    k.status = 'Kosong' and not exists (
      select 1 from public.booking_kamar b where b.kamar_id = k.id
        and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
    )
  from public.kamar k where k.harga_sewa is not null
  order by k.nomor_kamar, k.id;
$$;

create function public.sikika_ajukan_booking(
  p_kamar text, p_nama text, p_whatsapp text, p_mulai date, p_bulan integer, p_tarif numeric
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  k public.kamar;
  hasil uuid;
  customer uuid := auth.uid();
begin
  if customer is null then raise exception 'Masuk untuk mengajukan booking.'; end if;
  if nullif(btrim(p_nama), '') is null or length(btrim(p_nama)) > 100
    or p_whatsapp is null or btrim(p_whatsapp) !~ '^[0-9]{10,14}$' then
    raise exception 'Masukkan nama dan nomor WhatsApp yang valid.';
  end if;
  if p_mulai is null or p_mulai < (now() at time zone 'Asia/Jakarta')::date
    or p_bulan is null or p_bulan not in (1, 3, 6, 12) then
    raise exception 'Pilih tanggal mulai dan durasi yang valid.';
  end if;
  select * into k from public.kamar where id = p_kamar for update;
  if not found or k.status <> 'Kosong' or k.harga_sewa is null or exists (
    select 1 from public.booking_kamar b where b.kamar_id = k.id
      and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
  ) then raise exception 'Kamar ini sudah tidak tersedia.'; end if;
  if p_tarif is distinct from k.harga_sewa then
    raise exception 'Tarif kamar berubah. Muat ulang katalog sebelum melanjutkan.';
  end if;

  insert into public.booking_kamar (customer_id, kamar_id, nomor_kamar, nama, whatsapp,
    tgl_mulai, tgl_akhir, durasi_bulan, total)
  values (customer, k.id, k.nomor_kamar, btrim(p_nama), btrim(p_whatsapp),
    p_mulai, (p_mulai + make_interval(months => p_bulan))::date, p_bulan, k.harga_sewa * p_bulan)
  returning id into hasil;
  return hasil;
exception when unique_violation then
  raise exception 'Anda sudah punya booking yang masih aktif untuk kamar ini.';
end;
$$;

create function public.sikika_kirim_bukti(p_booking uuid, p_path text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  customer uuid := auth.uid();
begin
  if customer is null or p_path is null
    or split_part(p_path, '/', 1) <> customer::text
    or split_part(p_path, '/', 2) <> p_booking::text
    or not exists (select 1 from storage.objects where bucket_id = 'sikika-bukti-bayar'
      and name = p_path and owner_id = customer::text) then raise exception 'Bukti bayar tidak ditemukan.'; end if;
  update public.booking_kamar set bukti_path = p_path, status = 'Periksa pembayaran', catatan = null
    where id = p_booking and customer_id = customer and status = 'Menunggu pembayaran';
  if not found then raise exception 'Booking ini sedang tidak menerima bukti bayar.'; end if;
end;
$$;

create function public.sikika_kelola_booking(p_booking uuid, p_aksi text, p_catatan text default null, p_bukti text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  b public.booking_kamar;
  k public.kamar;
  catatan_baru text := nullif(btrim(p_catatan), '');
begin
  if not public.kost_ika_is_admin() then raise exception 'Akses pengelola diperlukan.'; end if;
  if length(catatan_baru) > 1000 then raise exception 'Gunakan maksimal 1.000 karakter.'; end if;
  select * into b from public.booking_kamar where id = p_booking for update;
  if not found then raise exception 'Booking tidak ditemukan.'; end if;
  if p_aksi in ('lunas', 'ulangi') and b.bukti_path is distinct from p_bukti then
    raise exception 'Bukti pembayaran sudah berubah. Periksa bukti terbaru.';
  end if;
  if p_aksi = 'terima' and b.status = 'Diajukan' then
    if catatan_baru is null then raise exception 'Isi tujuan transfer dan nama penerima.'; end if;
    if b.customer_id is null then raise exception 'Akun pemesan sudah dihapus.'; end if;
    if b.tgl_akhir <= (now() at time zone 'Asia/Jakarta')::date then
      raise exception 'Periode booking sudah lewat.';
    end if;
    select * into k from public.kamar where id = b.kamar_id for update;
    if k.status <> 'Kosong' or exists (select 1 from public.booking_kamar
      where kamar_id = k.id and status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')) then
      raise exception 'Kamar sudah terisi atau ditahan untuk booking lain.';
    end if;
    update public.booking_kamar set status = 'Menunggu pembayaran', instruksi_bayar = catatan_baru,
      catatan = null where id = b.id;
  elsif p_aksi = 'lunas' and b.status = 'Periksa pembayaran' and b.bukti_path is not null then
    update public.booking_kamar set status = 'Lunas', catatan = null where id = b.id;
  elsif p_aksi = 'ulangi' and b.status = 'Periksa pembayaran' then
    if catatan_baru is null then raise exception 'Jelaskan apa yang perlu diperbaiki.'; end if;
    update public.booking_kamar set status = 'Menunggu pembayaran', catatan = catatan_baru,
      bukti_path = null where id = b.id;
  elsif p_aksi = 'tolak' and b.status in ('Diajukan','Menunggu pembayaran','Periksa pembayaran') then
    if catatan_baru is null then raise exception 'Berikan alasan penolakan.'; end if;
    update public.booking_kamar set status = 'Ditolak', catatan = catatan_baru where id = b.id;
  elsif p_aksi = 'batal_lunas' and b.status = 'Lunas' then
    if catatan_baru is null then raise exception 'Isi alasan pembatalan dan informasi pengembalian dana.'; end if;
    update public.booking_kamar set status = 'Dibatalkan', catatan = catatan_baru where id = b.id;
  else
    raise exception 'Status booking berubah. Muat ulang daftar booking.';
  end if;
end;
$$;

create function public.sikika_batalkan_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.booking_kamar set status = 'Dibatalkan'
    where id = p_booking and customer_id = auth.uid() and status = 'Diajukan';
  if not found then raise exception 'Booking yang sudah diproses hanya bisa dibatalkan oleh pengelola.'; end if;
end;
$$;

create function public.sikika_jaga_kamar_booking()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.status = 'Kosong' and new.status = 'Terisi' and exists (
    select 1 from public.booking_kamar where kamar_id = new.id
      and status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
  ) then raise exception 'Kamar ditahan untuk booking pelanggan. Kelola dari menu Booking.'; end if;
  return new;
end;
$$;
create trigger kamar_jaga_booking before update of status on public.kamar
  for each row execute function public.sikika_jaga_kamar_booking();

create function public.sikika_checkin_booking(p_booking uuid, p_nik text, p_kota text, p_darurat text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  b public.booking_kamar;
  identitas public.penghuni;
  sewa public.transaksi_sewa;
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.kost_ika_is_admin() then raise exception 'Akses pengelola diperlukan.'; end if;
  select * into b from public.booking_kamar where id = p_booking for update;
  if not found or b.status <> 'Lunas' then raise exception 'Verifikasi pembayaran terlebih dahulu.'; end if;
  if hari_ini < b.tgl_mulai or hari_ini >= b.tgl_akhir then
    raise exception 'Check-in hanya dapat dicatat selama periode sewa yang dipesan.';
  end if;
  perform 1 from public.kamar where id = b.kamar_id for update;
  update public.booking_kamar set status = 'Check-in' where id = b.id;
  select * into identitas from public.penghuni where nik = btrim(p_nik);
  if found then
    if identitas.no_whatsapp <> b.whatsapp then
      raise exception 'NIK sudah terdaftar dengan nomor WhatsApp lain. Periksa identitas penghuni.';
    end if;
    sewa := public.kost_ika_catat_sewa('checkin', b.kamar_id, identitas.id,
      b.tgl_mulai, b.tgl_akhir, b.durasi_bulan, b.total, 'Lunas');
  else
    sewa := public.kost_ika_checkin_baru(b.kamar_id, b.nama, p_nik, b.whatsapp, p_kota, p_darurat,
      b.tgl_mulai, b.tgl_akhir, b.durasi_bulan, b.total, 'Lunas');
  end if;
  update public.booking_kamar set transaksi_id = sewa.id where id = b.id;
end;
$$;

revoke all on function public.sikika_katalog(), public.sikika_ajukan_booking(text,text,text,date,integer,numeric),
  public.sikika_kirim_bukti(uuid,text), public.sikika_kelola_booking(uuid,text,text,text),
  public.sikika_batalkan_booking(uuid), public.sikika_jaga_kamar_booking(),
  public.sikika_checkin_booking(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.sikika_katalog() to anon, authenticated;
grant execute on function public.sikika_ajukan_booking(text,text,text,date,integer,numeric),
  public.sikika_kirim_bukti(uuid,text), public.sikika_kelola_booking(uuid,text,text,text),
  public.sikika_batalkan_booking(uuid), public.sikika_checkin_booking(uuid,text,text,text) to authenticated;

alter publication supabase_realtime add table public.booking_kamar;

-- 04_foto_ilustrasi_kamar
alter table public.kamar add column foto_ilustrasi boolean not null default true;

drop function public.sikika_katalog();
create function public.sikika_katalog()
returns table (
  id text, nomor_kamar text, lantai integer, tipe text, fasilitas text,
  harga_sewa numeric, foto_paths text[], tersedia boolean, foto_ilustrasi boolean
)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.nomor_kamar, k.lantai, k.tipe, k.fasilitas, k.harga_sewa, k.foto_paths,
    k.status = 'Kosong' and not exists (
      select 1 from public.booking_kamar b where b.kamar_id = k.id
        and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
    ), k.foto_ilustrasi
  from public.kamar k where k.harga_sewa is not null
  order by k.nomor_kamar, k.id;
$$;

revoke all on function public.sikika_katalog() from public, anon, authenticated;
grant execute on function public.sikika_katalog() to anon, authenticated;

-- 05_rekening_dan_peran
create table public.rekening_kos (
  pengaturan_utama boolean primary key default true check (pengaturan_utama),
  bank text not null check (length(btrim(bank)) between 1 and 100),
  nomor text not null check (nomor ~ '^[0-9]{1,32}$'),
  atas_nama text not null check (length(btrim(atas_nama)) between 1 and 100)
);

alter table public.rekening_kos enable row level security;
revoke all on public.rekening_kos from public, anon, authenticated;
grant select, insert, update on public.rekening_kos to authenticated;
create policy rekening_admin on public.rekening_kos to authenticated
  using ((select public.kost_ika_is_admin())) with check ((select public.kost_ika_is_admin()));
alter publication supabase_realtime add table public.rekening_kos;

create function public.sikika_is_customer()
returns boolean language sql stable security invoker set search_path = ''
as $$
  select auth.uid() is not null and not public.kost_ika_is_admin();
$$;

revoke all on function public.sikika_is_customer() from public, anon, authenticated;
grant execute on function public.sikika_is_customer() to authenticated;

alter policy bukti_bayar_tambah on storage.objects
  with check (bucket_id = 'sikika-bukti-bayar'
    and (select public.sikika_is_customer())
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (select 1 from public.booking_kamar b
      where b.customer_id = (select auth.uid()) and b.id::text = split_part(name, '/', 2)
        and b.status = 'Menunggu pembayaran'));

alter policy bukti_bayar_hapus_draf on storage.objects
  using (bucket_id = 'sikika-bukti-bayar'
    and (select public.sikika_is_customer())
    and split_part(name, '/', 1) = (select auth.uid())::text
    and not exists (select 1 from public.booking_kamar b where b.bukti_path = name));

create or replace function public.sikika_ajukan_booking(
  p_kamar text, p_nama text, p_whatsapp text, p_mulai date, p_bulan integer, p_tarif numeric
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  k public.kamar;
  hasil uuid;
  customer uuid := auth.uid();
begin
  if not public.sikika_is_customer() then raise exception 'Akses akun pelanggan diperlukan.'; end if;
  if nullif(btrim(p_nama), '') is null or length(btrim(p_nama)) > 100
    or p_whatsapp is null or btrim(p_whatsapp) !~ '^[0-9]{10,14}$' then
    raise exception 'Masukkan nama dan nomor WhatsApp yang valid.';
  end if;
  if p_mulai is null or p_mulai < (now() at time zone 'Asia/Jakarta')::date
    or p_bulan is null or p_bulan not in (1, 3, 6, 12) then
    raise exception 'Pilih tanggal mulai dan durasi yang valid.';
  end if;
  select * into k from public.kamar where id = p_kamar for update;
  if not found or k.status <> 'Kosong' or k.harga_sewa is null or exists (
    select 1 from public.booking_kamar b where b.kamar_id = k.id
      and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
  ) then raise exception 'Kamar ini sudah tidak tersedia.'; end if;
  if p_tarif is distinct from k.harga_sewa then
    raise exception 'Tarif kamar berubah. Muat ulang katalog sebelum melanjutkan.';
  end if;

  insert into public.booking_kamar (customer_id, kamar_id, nomor_kamar, nama, whatsapp,
    tgl_mulai, tgl_akhir, durasi_bulan, total)
  values (customer, k.id, k.nomor_kamar, btrim(p_nama), btrim(p_whatsapp),
    p_mulai, (p_mulai + make_interval(months => p_bulan))::date, p_bulan, k.harga_sewa * p_bulan)
  returning id into hasil;
  return hasil;
exception when unique_violation then
  raise exception 'Anda sudah punya booking yang masih aktif untuk kamar ini.';
end;
$$;

create or replace function public.sikika_kirim_bukti(p_booking uuid, p_path text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  customer uuid := auth.uid();
begin
  if not public.sikika_is_customer() then raise exception 'Akses akun pelanggan diperlukan.'; end if;
  if p_path is null
    or split_part(p_path, '/', 1) <> customer::text
    or split_part(p_path, '/', 2) <> p_booking::text
    or not exists (select 1 from storage.objects where bucket_id = 'sikika-bukti-bayar'
      and name = p_path and owner_id = customer::text) then raise exception 'Bukti bayar tidak ditemukan.'; end if;
  update public.booking_kamar set bukti_path = p_path, status = 'Periksa pembayaran', catatan = null
    where id = p_booking and customer_id = customer and status = 'Menunggu pembayaran';
  if not found then raise exception 'Booking ini sedang tidak menerima bukti bayar.'; end if;
end;
$$;

create or replace function public.sikika_batalkan_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.sikika_is_customer() then raise exception 'Akses akun pelanggan diperlukan.'; end if;
  update public.booking_kamar set status = 'Dibatalkan'
    where id = p_booking and customer_id = auth.uid() and status = 'Diajukan';
  if not found then raise exception 'Booking yang sudah diproses hanya bisa dibatalkan oleh pengelola.'; end if;
end;
$$;

create or replace function public.sikika_kelola_booking(p_booking uuid, p_aksi text, p_catatan text default null, p_bukti text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  b public.booking_kamar;
  k public.kamar;
  tujuan_transfer text;
  catatan_baru text := nullif(btrim(p_catatan), '');
begin
  if not public.kost_ika_is_admin() then raise exception 'Akses pengelola diperlukan.'; end if;
  if length(catatan_baru) > 1000 then raise exception 'Gunakan maksimal 1.000 karakter.'; end if;
  select * into b from public.booking_kamar where id = p_booking for update;
  if not found then raise exception 'Booking tidak ditemukan.'; end if;
  if p_aksi in ('lunas', 'ulangi') and b.bukti_path is distinct from p_bukti then
    raise exception 'Bukti pembayaran sudah berubah. Periksa bukti terbaru.';
  end if;
  if p_aksi = 'terima' and b.status = 'Diajukan' then
    select format(E'Bank: %s\nNomor rekening: %s\nAtas nama: %s', bank, nomor, atas_nama)
    into tujuan_transfer from public.rekening_kos where pengaturan_utama;
    if not found then raise exception 'Isi rekening pembayaran di Profil Kos sebelum menerima booking.'; end if;
    if b.customer_id is null then raise exception 'Akun pemesan sudah dihapus.'; end if;
    if b.tgl_akhir <= (now() at time zone 'Asia/Jakarta')::date then
      raise exception 'Periode booking sudah lewat.';
    end if;
    select * into k from public.kamar where id = b.kamar_id for update;
    if k.status <> 'Kosong' or exists (select 1 from public.booking_kamar
      where kamar_id = k.id and status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')) then
      raise exception 'Kamar sudah terisi atau ditahan untuk booking lain.';
    end if;
    update public.booking_kamar set status = 'Menunggu pembayaran', instruksi_bayar = tujuan_transfer,
      catatan = null where id = b.id;
  elsif p_aksi = 'lunas' and b.status = 'Periksa pembayaran' and b.bukti_path is not null then
    update public.booking_kamar set status = 'Lunas', catatan = null where id = b.id;
  elsif p_aksi = 'ulangi' and b.status = 'Periksa pembayaran' then
    if catatan_baru is null then raise exception 'Jelaskan apa yang perlu diperbaiki.'; end if;
    update public.booking_kamar set status = 'Menunggu pembayaran', catatan = catatan_baru,
      bukti_path = null where id = b.id;
  elsif p_aksi = 'tolak' and b.status in ('Diajukan','Menunggu pembayaran','Periksa pembayaran') then
    if catatan_baru is null then raise exception 'Berikan alasan penolakan.'; end if;
    update public.booking_kamar set status = 'Ditolak', catatan = catatan_baru where id = b.id;
  elsif p_aksi = 'batal_lunas' and b.status = 'Lunas' then
    if catatan_baru is null then raise exception 'Isi alasan pembatalan dan informasi pengembalian dana.'; end if;
    update public.booking_kamar set status = 'Dibatalkan', catatan = catatan_baru where id = b.id;
  else
    raise exception 'Status booking berubah. Muat ulang daftar booking.';
  end if;
end;
$$;

-- 06_username_pelanggan
create table kost_ika_private.customer_username (
  username text primary key check (username ~ '^[a-z0-9_]{3,30}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade
);

revoke all on kost_ika_private.customer_username from public, anon, authenticated;

create function kost_ika_private.sync_customer_username()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  chosen text := nullif(lower(btrim(new.raw_user_meta_data->>'username')), '');
  registered text;
begin
  if tg_op = 'UPDATE'
    and new.raw_user_meta_data->>'username' is not distinct from old.raw_user_meta_data->>'username' then
    return new;
  end if;

  select username into registered from kost_ika_private.customer_username where user_id = new.id;
  if found then
    if chosen is distinct from registered then raise exception 'Username pelanggan sudah terdaftar.'; end if;
    return new;
  end if;

  if chosen is null then return new; end if;
  if chosen !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'Username harus terdiri dari 3–30 huruf, angka, atau garis bawah.';
  end if;
  if exists (select 1 from kost_ika_private.admin where user_id = new.id) then
    raise exception 'Username ini hanya tersedia untuk akun pelanggan.';
  end if;

  insert into kost_ika_private.customer_username (username, user_id) values (chosen, new.id);
  return new;
end;
$$;

revoke all on function kost_ika_private.sync_customer_username() from public, anon, authenticated;
create trigger sikika_customer_username
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function kost_ika_private.sync_customer_username();

create function public.sikika_auth_email_username(p_username text)
returns text language sql stable security definer set search_path = ''
as $$
  select u.email from kost_ika_private.customer_username n
  join auth.users u on u.id = n.user_id
  where n.username = lower(btrim(p_username))
    and not exists (select 1 from kost_ika_private.admin a where a.user_id = u.id);
$$;

revoke all on function public.sikika_auth_email_username(text) from public, anon, authenticated;
grant execute on function public.sikika_auth_email_username(text) to service_role;

commit;
