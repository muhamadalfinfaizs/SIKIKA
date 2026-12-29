-- Ekspor logis SIKIKA untuk pengumpulan PPL.
-- Jalankan sekali pada proyek Supabase baru, sebagai alternatif migrasi + seed terpisah.
-- Memuat skema, kebijakan, fungsi aplikasi dan data demo enam kamar.
-- Akun Auth, foto, dan bukti transfer disiapkan terpisah.
-- Dibentuk dari migrasi dan seed versi repositori, dengan urutan asli.

-- supabase/migrations/20261228000000_01_fondasi_sewa.sql

begin;

-- 01_kost_ika
create schema if not exists kost_ika_private;
revoke all on schema kost_ika_private from public, anon, authenticated;

create table kost_ika_private.admin (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade
);

create function public.kost_ika_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from kost_ika_private.admin
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.kost_ika_is_admin() from public, anon, authenticated;
grant execute on function public.kost_ika_is_admin() to authenticated;

create table public.kamar (
  id text primary key check (id ~ '^kamar_(0[1-9]|[1-9][0-9]+)$'),
  nomor_kamar text not null check (length(btrim(nomor_kamar)) > 0),
  lantai integer check (lantai > 0),
  tipe text not null default '',
  fasilitas text not null default '',
  harga_sewa numeric check (harga_sewa > 0),
  status text not null default 'Kosong' check (status in ('Kosong', 'Terisi')),
  penghuni_aktif_id text unique,
  tgl_akhir_sewa date,
  check (
    (status = 'Kosong' and penghuni_aktif_id is null and tgl_akhir_sewa is null)
    or (status = 'Terisi' and penghuni_aktif_id is not null and tgl_akhir_sewa is not null)
  )
);

create unique index kamar_nomor_unik on public.kamar (lower(btrim(nomor_kamar)));

create table public.penghuni (
  id text primary key default gen_random_uuid()::text,
  nama_lengkap text not null check (length(btrim(nama_lengkap)) > 0),
  nik text not null unique check (nik ~ '^[0-9]{16}$'),
  no_whatsapp text not null check (no_whatsapp ~ '^[0-9]{10,14}$'),
  asal_kota text not null,
  kontak_darurat text not null,
  kamar_id text unique references public.kamar(id),
  status_penghuni text not null default 'Nonaktif/Checkout',
  check (
    (status_penghuni = 'Aktif' and kamar_id is not null)
    or (status_penghuni = 'Nonaktif/Checkout' and kamar_id is null)
  )
);

alter table public.kamar
  add constraint kamar_penghuni_aktif_id_fkey
  foreign key (penghuni_aktif_id) references public.penghuni(id);

create table public.transaksi_sewa (
  id text primary key default gen_random_uuid()::text,
  kamar_id text not null references public.kamar(id),
  nomor_kamar text not null,
  penghuni_id text references public.penghuni(id) on delete set null,
  nama_penghuni text not null,
  tgl_mulai date not null,
  tgl_akhir date not null check (tgl_akhir > tgl_mulai),
  durasi_bulan integer not null check (durasi_bulan > 0),
  nominal_bayar numeric not null check (nominal_bayar > 0),
  status_bayar text not null check (status_bayar in ('Lunas', 'Belum Lunas')),
  status_sewa text not null default 'Berjalan' check (status_sewa in ('Berjalan', 'Selesai')),
  created_at timestamptz not null default now(),
  check (status_sewa = 'Selesai' or penghuni_id is not null)
);

create unique index transaksi_kamar_berjalan
  on public.transaksi_sewa (kamar_id) where status_sewa = 'Berjalan';
create index transaksi_waktu on public.transaksi_sewa (created_at desc, id desc);

create table public.profil_kos (
  id text primary key check (id = 'pengaturan_utama'),
  nama_kos text not null,
  nama_pengelola text not null,
  no_whatsapp_pengelola text not null check (no_whatsapp_pengelola ~ '^[0-9]{10,14}$'),
  alamat_kos text not null
);

alter table public.kamar enable row level security;
alter table public.penghuni enable row level security;
alter table public.transaksi_sewa enable row level security;
alter table public.profil_kos enable row level security;

revoke all on public.kamar, public.penghuni, public.transaksi_sewa, public.profil_kos
  from public, anon, authenticated;
grant select, insert, update on public.kamar, public.penghuni, public.transaksi_sewa, public.profil_kos
  to authenticated;
grant delete on public.penghuni to authenticated;

create policy kamar_admin on public.kamar to authenticated
  using ((select public.kost_ika_is_admin())) with check ((select public.kost_ika_is_admin()));
create policy penghuni_admin on public.penghuni to authenticated
  using ((select public.kost_ika_is_admin())) with check ((select public.kost_ika_is_admin()));
create policy transaksi_sewa_admin on public.transaksi_sewa to authenticated
  using ((select public.kost_ika_is_admin())) with check ((select public.kost_ika_is_admin()));
create policy profil_kos_admin on public.profil_kos to authenticated
  using ((select public.kost_ika_is_admin())) with check ((select public.kost_ika_is_admin()));

create function public.kost_ika_catat_sewa(
  p_mode text,
  p_kamar_id text,
  p_penghuni_id text,
  p_tgl_mulai date,
  p_tgl_akhir date,
  p_durasi_bulan integer,
  p_nominal_bayar numeric,
  p_status_bayar text
)
returns public.transaksi_sewa
language plpgsql
security invoker
set search_path = ''
as $$
declare
  ruang public.kamar;
  penyewa public.penghuni;
  hasil public.transaksi_sewa;
begin
  if not public.kost_ika_is_admin() then
    raise exception 'Akun ini tidak memiliki akses pengelola.';
  end if;

  select * into ruang from public.kamar where id = p_kamar_id for update;
  if not found then raise exception 'Kamar tidak ditemukan.'; end if;

  if p_mode = 'checkin' then
    if ruang.status <> 'Kosong' then raise exception 'Kamar sudah terisi.'; end if;
  elsif p_mode = 'perpanjang' then
    if ruang.status <> 'Terisi' or ruang.penghuni_aktif_id <> p_penghuni_id then
      raise exception 'Penghuni aktif kamar sudah berubah.';
    end if;
    if p_tgl_mulai < ruang.tgl_akhir_sewa then
      raise exception 'Perpanjangan harus dimulai pada atau setelah akhir masa sewa aktif.';
    end if;
  else
    raise exception 'Jenis transaksi tidak valid.';
  end if;

  if ruang.harga_sewa is null then raise exception 'Tarif kamar belum diisi.'; end if;

  select * into penyewa from public.penghuni where id = p_penghuni_id for update;
  if not found then raise exception 'Penghuni tidak ditemukan.'; end if;

  if penyewa.kamar_id is not null and penyewa.kamar_id <> ruang.id then
    raise exception 'Penghuni masih menempati kamar lain.';
  end if;

  update public.transaksi_sewa set status_sewa = 'Selesai'
    where kamar_id = ruang.id and status_sewa = 'Berjalan';

  insert into public.transaksi_sewa (
    kamar_id, nomor_kamar, penghuni_id, nama_penghuni, tgl_mulai, tgl_akhir,
    durasi_bulan, nominal_bayar, status_bayar
  ) values (
    ruang.id, ruang.nomor_kamar, penyewa.id, penyewa.nama_lengkap, p_tgl_mulai, p_tgl_akhir,
    p_durasi_bulan, p_nominal_bayar, p_status_bayar
  ) returning * into hasil;

  update public.kamar set
    status = 'Terisi', penghuni_aktif_id = penyewa.id, tgl_akhir_sewa = p_tgl_akhir
    where id = ruang.id;

  update public.penghuni set kamar_id = ruang.id, status_penghuni = 'Aktif'
    where id = penyewa.id;

  return hasil;
end;
$$;

create function public.kost_ika_checkout(
  p_kamar_id text, p_penghuni_id text, p_tgl_akhir date
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  ruang public.kamar;
begin
  if not public.kost_ika_is_admin() then
    raise exception 'Akun ini tidak memiliki akses pengelola.';
  end if;

  select * into ruang from public.kamar where id = p_kamar_id for update;
  if not found or ruang.status <> 'Terisi' then raise exception 'Kamar sudah kosong.'; end if;
  if ruang.penghuni_aktif_id is distinct from p_penghuni_id
    or ruang.tgl_akhir_sewa is distinct from p_tgl_akhir then
    raise exception 'Data sewa sudah berubah. Buka ulang konfirmasi check-out.';
  end if;

  update public.penghuni set kamar_id = null, status_penghuni = 'Nonaktif/Checkout'
    where id = ruang.penghuni_aktif_id;

  update public.transaksi_sewa set status_sewa = 'Selesai'
    where kamar_id = ruang.id and status_sewa = 'Berjalan';

  update public.kamar set status = 'Kosong', penghuni_aktif_id = null, tgl_akhir_sewa = null
    where id = ruang.id;
end;
$$;

revoke all on function public.kost_ika_catat_sewa(text, text, text, date, date, integer, numeric, text)
  from public, anon, authenticated;
revoke all on function public.kost_ika_checkout(text, text, date) from public, anon, authenticated;
grant execute on function public.kost_ika_catat_sewa(text, text, text, date, date, integer, numeric, text)
  to authenticated;
grant execute on function public.kost_ika_checkout(text, text, date) to authenticated;

alter publication supabase_realtime add table
  public.kamar, public.penghuni, public.transaksi_sewa, public.profil_kos;

-- 02_checkin_penghuni_baru
create function public.kost_ika_checkin_baru(
  p_kamar_id text,
  p_nama_lengkap text,
  p_nik text,
  p_no_whatsapp text,
  p_asal_kota text,
  p_kontak_darurat text,
  p_tgl_mulai date,
  p_tgl_akhir date,
  p_durasi_bulan integer,
  p_nominal_bayar numeric,
  p_status_bayar text
)
returns public.transaksi_sewa
language plpgsql
security invoker
set search_path = ''
as $$
declare
  penghuni_baru_id text;
begin
  if not public.kost_ika_is_admin() then
    raise exception 'Akun ini tidak memiliki akses pengelola.';
  end if;

  if nullif(btrim(p_nama_lengkap), '') is null
    or nullif(btrim(p_asal_kota), '') is null
    or nullif(btrim(p_kontak_darurat), '') is null then
    raise exception 'Lengkapi nama, asal kota, dan kontak darurat.';
  end if;
  if p_nik is null or btrim(p_nik) !~ '^[0-9]{16}$' then
    raise exception 'NIK wajib berupa 16 digit angka.';
  end if;
  if p_no_whatsapp is null or btrim(p_no_whatsapp) !~ '^[0-9]{10,14}$' then
    raise exception 'Nomor WhatsApp wajib berupa 10 hingga 14 digit angka.';
  end if;

  insert into public.penghuni (nama_lengkap, nik, no_whatsapp, asal_kota, kontak_darurat)
  values (btrim(p_nama_lengkap), btrim(p_nik), btrim(p_no_whatsapp), btrim(p_asal_kota), btrim(p_kontak_darurat))
  on conflict (nik) do nothing
  returning id into penghuni_baru_id;

  if penghuni_baru_id is null then
    raise exception 'NIK sudah terdaftar. Buka data penghuni tersebut untuk mencatat check-in.';
  end if;

  return public.kost_ika_catat_sewa(
    'checkin', p_kamar_id, penghuni_baru_id, p_tgl_mulai, p_tgl_akhir,
    p_durasi_bulan, p_nominal_bayar, p_status_bayar
  );
end;
$$;

revoke all on function public.kost_ika_checkin_baru(text, text, text, text, text, text, date, date, integer, numeric, text)
  from public, anon, authenticated;
grant execute on function public.kost_ika_checkin_baru(text, text, text, text, text, text, date, date, integer, numeric, text)
  to authenticated;

commit;

-- supabase/migrations/20261228010000_02_katalog_dan_peran.sql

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

-- supabase/migrations/20261228020000_03_login_dan_aturan_booking.sql

begin;

-- 07_username_pengelola
alter table kost_ika_private.customer_username
  add constraint customer_username_admin_reserved check (username <> 'admin');

drop function public.sikika_auth_email_username(text);

create function public.sikika_auth_email_username(p_username text, p_portal text default 'pelanggan')
returns text language sql stable security definer set search_path = ''
as $$
  select case p_portal
    when 'pengelola' then (
      select u.email
      from kost_ika_private.admin a
      join auth.users u on u.id = a.user_id
      where lower(btrim(p_username)) = 'admin'
    )
    when 'pelanggan' then (
      select u.email
      from kost_ika_private.customer_username n
      join auth.users u on u.id = n.user_id
      where n.username = lower(btrim(p_username))
        and not exists (select 1 from kost_ika_private.admin a where a.user_id = u.id)
    )
  end;
$$;

revoke all on function public.sikika_auth_email_username(text, text) from public, anon, authenticated;
grant execute on function public.sikika_auth_email_username(text, text) to service_role;

-- 08_checkin_awal_booking
create or replace function public.sikika_checkin_booking(p_booking uuid, p_nik text, p_kota text, p_darurat text)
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
  if hari_ini >= b.tgl_akhir then
    raise exception 'Periode sewa booking sudah berakhir.';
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

-- 09_username_admin
alter table kost_ika_private.admin
  add column if not exists username text not null default 'admin';

create or replace function kost_ika_private.normalize_admin_username()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.username := lower(btrim(coalesce(nullif(new.username, ''), 'admin')));
  if new.username !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'Username pengelola harus terdiri dari 3-30 huruf, angka, atau garis bawah.';
  end if;
  if exists (select 1 from kost_ika_private.customer_username where username = new.username) then
    raise exception 'Username tersebut sudah dipakai akun pelanggan.';
  end if;
  return new;
end;
$$;

revoke all on function kost_ika_private.normalize_admin_username() from public, anon, authenticated;

drop trigger if exists sikika_admin_username on kost_ika_private.admin;
create trigger sikika_admin_username
  before insert or update of username on kost_ika_private.admin
  for each row execute function kost_ika_private.normalize_admin_username();

alter table kost_ika_private.admin
  drop constraint if exists admin_username_format;
alter table kost_ika_private.admin
  add constraint admin_username_format check (username ~ '^[a-z0-9_]{3,30}$');

create or replace function kost_ika_private.sync_customer_username()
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
  if chosen = 'admin' or exists (select 1 from kost_ika_private.admin where username = chosen) then
    raise exception 'Username ini dicadangkan untuk pengelola.';
  end if;

  insert into kost_ika_private.customer_username (username, user_id) values (chosen, new.id);
  return new;
end;
$$;

create or replace function public.sikika_auth_email_username(p_username text, p_portal text default 'pelanggan')
returns text language sql stable security definer set search_path = ''
as $$
  select case p_portal
    when 'pengelola' then (
      select u.email
      from kost_ika_private.admin a
      join auth.users u on u.id = a.user_id
      where lower(btrim(p_username)) = a.username
    )
    when 'pelanggan' then (
      select u.email
      from kost_ika_private.customer_username n
      join auth.users u on u.id = n.user_id
      where n.username = lower(btrim(p_username))
        and not exists (select 1 from kost_ika_private.admin a where a.user_id = u.id)
    )
  end;
$$;

-- 10_batas_periode_booking
-- Keep the unique constraints on live reservations. Retain the payment status,
-- proof and notes of expired bookings for reconciliation.
alter table public.booking_kamar add column reservasi_dilepas boolean not null default false;
drop index public.booking_kamar_ditahan;
drop index public.booking_customer_terbuka;
create unique index booking_kamar_ditahan on public.booking_kamar (kamar_id)
  where not reservasi_dilepas and status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas');
create unique index booking_customer_terbuka on public.booking_kamar (customer_id, kamar_id)
  where not reservasi_dilepas and status in ('Diajukan', 'Menunggu pembayaran', 'Periksa pembayaran', 'Lunas');

-- The booking RPCs lock the room before inserting or accepting a reservation.
-- Release expired index entries for that room only when a new claim needs them.
create function kost_ika_private.lepas_reservasi_lama()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.booking_kamar set reservasi_dilepas = true
  where kamar_id = new.kamar_id and id <> new.id and not reservasi_dilepas
    and tgl_akhir <= (now() at time zone 'Asia/Jakarta')::date
    and status in ('Diajukan', 'Menunggu pembayaran', 'Periksa pembayaran', 'Lunas');
  return new;
end;
$$;
revoke all on function kost_ika_private.lepas_reservasi_lama() from public, anon, authenticated;
create trigger booking_lepas_reservasi before insert or update of status on public.booking_kamar
  for each row when (new.status in ('Diajukan', 'Menunggu pembayaran'))
  execute function kost_ika_private.lepas_reservasi_lama();

create or replace function public.sikika_katalog()
returns table (
  id text, nomor_kamar text, lantai integer, tipe text, fasilitas text,
  harga_sewa numeric, foto_paths text[], tersedia boolean, foto_ilustrasi boolean
)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.nomor_kamar, k.lantai, k.tipe, k.fasilitas, k.harga_sewa, k.foto_paths,
    k.status = 'Kosong' and not exists (
      select 1 from public.booking_kamar b where b.kamar_id = k.id
        and b.tgl_akhir > (now() at time zone 'Asia/Jakarta')::date
        and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
    ), false
  from public.kamar k
  where k.harga_sewa is not null and cardinality(k.foto_paths) > 0
  order by k.nomor_kamar, k.id;
$$;

create or replace function public.sikika_jaga_kamar_booking()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.status = 'Kosong' and new.status = 'Terisi' and exists (
    select 1 from public.booking_kamar where kamar_id = new.id
      and tgl_akhir > (now() at time zone 'Asia/Jakarta')::date
      and status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
  ) then raise exception 'Kamar ditahan untuk booking pelanggan. Kelola dari menu Booking.'; end if;
  return new;
end;
$$;

alter policy bukti_bayar_tambah on storage.objects
  with check (bucket_id = 'sikika-bukti-bayar'
    and (select public.sikika_is_customer())
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (select 1 from public.booking_kamar b
      where b.customer_id = (select auth.uid()) and b.id::text = split_part(name, '/', 2)
        and b.tgl_akhir > (now() at time zone 'Asia/Jakarta')::date
        and b.status = 'Menunggu pembayaran'));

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
      and b.tgl_akhir > (now() at time zone 'Asia/Jakarta')::date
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
    where id = p_booking and customer_id = customer and status = 'Menunggu pembayaran'
      and tgl_akhir > (now() at time zone 'Asia/Jakarta')::date;
  if not found then raise exception 'Periode booking telah berakhir atau status pembayaran sudah berubah.'; end if;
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
  if p_aksi in ('terima', 'lunas', 'ulangi') and b.tgl_akhir <= (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Periode booking sudah berakhir. Periksa pembayaran dan selesaikan booking.';
  end if;
  if p_aksi in ('lunas', 'ulangi', 'tolak') and b.bukti_path is distinct from p_bukti then
    raise exception 'Bukti pembayaran sudah berubah. Periksa bukti terbaru.';
  end if;
  if p_aksi = 'terima' and b.status = 'Diajukan' then
    select format(E'Bank: %s\nNomor rekening: %s\nAtas nama: %s', bank, nomor, atas_nama)
    into tujuan_transfer from public.rekening_kos where pengaturan_utama;
    if not found then raise exception 'Isi rekening pembayaran di Profil Kos sebelum menerima booking.'; end if;
    if b.customer_id is null then raise exception 'Akun pemesan sudah dihapus.'; end if;
    select * into k from public.kamar where id = b.kamar_id for update;
    if k.status <> 'Kosong' or exists (select 1 from public.booking_kamar
      where kamar_id = k.id and tgl_akhir > (now() at time zone 'Asia/Jakarta')::date
        and status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')) then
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

-- 11_foto_dan_hapus_kamar
alter table public.kamar alter column foto_ilustrasi set default false;

create function kost_ika_private.jaga_foto_kamar()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(cardinality(new.foto_paths), 0) = 0 then
    raise exception 'Tambahkan minimal satu foto kamar untuk katalog.';
  end if;

  if exists (
    select 1 from unnest(new.foto_paths) as f(path)
    where f.path is null
      or split_part(f.path, '/', 1) <> new.id
      or f.path !~ '^kamar_(0[1-9]|[1-9][0-9]+)/[a-f0-9-]+\.(jpg|png|webp)$'
      or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'sikika-foto-kamar' and o.name = f.path
      )
  ) then
    raise exception 'Salah satu foto kamar belum terunggah atau tidak valid.';
  end if;

  return new;
end;
$$;

revoke all on function kost_ika_private.jaga_foto_kamar() from public, anon, authenticated;

create trigger kamar_jaga_foto
  before insert or update of foto_paths on public.kamar
  for each row execute function kost_ika_private.jaga_foto_kamar();

create function public.sikika_hapus_kamar(p_kamar text)
returns text[] language plpgsql security definer set search_path = ''
as $$
declare
  foto_dihapus text[];
begin
  if not public.kost_ika_is_admin() then
    raise exception 'Akses pengelola diperlukan.';
  end if;

  delete from public.kamar
  where id = p_kamar and status = 'Kosong'
  returning foto_paths into foto_dihapus;

  if not found then
    raise exception 'Kamar sudah tidak tersedia atau masih terisi.';
  end if;
  return foto_dihapus;
exception when foreign_key_violation then
  raise exception 'Kamar masih terhubung dengan penghuni, booking, atau riwayat sewa.';
end;
$$;

revoke all on function public.sikika_hapus_kamar(text) from public, anon, authenticated;
grant execute on function public.sikika_hapus_kamar(text) to authenticated;

-- 12_riwayat_booking_pelanggan
alter table public.booking_kamar
  add column if not exists riwayat_disembunyikan boolean not null default false;

create or replace function public.sikika_hapus_riwayat_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.sikika_is_customer() then
    raise exception 'Akses akun pelanggan diperlukan.';
  end if;

  update public.booking_kamar
  set riwayat_disembunyikan = true
  where id = p_booking and customer_id = (select auth.uid())
    and (status in ('Ditolak', 'Dibatalkan')
      or tgl_akhir <= (now() at time zone 'Asia/Jakarta')::date);

  if not found then
    raise exception 'Hanya riwayat booking yang sudah selesai atau dibatalkan yang bisa dihapus.';
  end if;
end;
$$;

revoke all on function public.sikika_hapus_riwayat_booking(uuid) from public, anon, authenticated;
grant execute on function public.sikika_hapus_riwayat_booking(uuid) to authenticated;

commit;

-- supabase/migrations/20261229040000_04_label_foto_ilustrasi.sql

create or replace function public.sikika_katalog()
returns table (
  id text, nomor_kamar text, lantai integer, tipe text, fasilitas text,
  harga_sewa numeric, foto_paths text[], tersedia boolean, foto_ilustrasi boolean
)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.nomor_kamar, k.lantai, k.tipe, k.fasilitas, k.harga_sewa, k.foto_paths,
    k.status = 'Kosong' and not exists (
      select 1 from public.booking_kamar b where b.kamar_id = k.id
        and b.tgl_akhir > (now() at time zone 'Asia/Jakarta')::date
        and b.status in ('Menunggu pembayaran', 'Periksa pembayaran', 'Lunas')
    ), k.foto_ilustrasi
  from public.kamar k
  where k.harga_sewa is not null and cardinality(k.foto_paths) > 0
  order by k.nomor_kamar, k.id;
$$;

-- supabase/seed.sql

-- Seed contoh data awal SIKIKA (6 unit kamar sesuai kondisi riil Kost Ika saat ini).
-- Jalankan opsional setelah migrasi 01–03 selesai.
--
-- Catatan:
-- - Trigger kamar_jaga_foto dijeda sementara agar 6 kamar awal dapat dibuat dengan
--   foto_paths = '{}' sebelum file foto asli diunggah ke bucket sikika-foto-kamar.
-- - Kamar akan muncul di katalog.html setelah pengelola mengunggah minimal 1 foto
--   melalui menu Data Kamar -> Edit kamar di portal pengelola.
-- - Pengelola tetap dapat menambah kamar ke-7, ke-13, dan seterusnya lewat aplikasi.

begin;

insert into public.profil_kos (id, nama_kos, nama_pengelola, no_whatsapp_pengelola, alamat_kos)
values (
  'pengaturan_utama',
  'Kost Ika',
  'Ibu Ika',
  '081234567890',
  'Jl. Contoh Alamat Kost Ika No. 10, Indonesia'
)
on conflict (id) do nothing;

insert into public.rekening_kos (pengaturan_utama, bank, nomor, atas_nama)
values (
  true,
  'BCA',
  '1234567890',
  'Ibu Ika'
)
on conflict (pengaturan_utama) do nothing;

alter table public.kamar disable trigger kamar_jaga_foto;

insert into public.kamar (id, nomor_kamar, lantai, tipe, fasilitas, harga_sewa, status, foto_paths, foto_ilustrasi)
values
  ('kamar_01', 'Kamar 01', 1, 'Standar', 'Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Luar', 650000, 'Kosong', '{}', false),
  ('kamar_02', 'Kamar 02', 1, 'Standar', 'Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Luar', 650000, 'Kosong', '{}', false),
  ('kamar_03', 'Kamar 03', 1, 'Kamar Mandi Dalam', 'Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Dalam', 800000, 'Kosong', '{}', false),
  ('kamar_04', 'Kamar 04', 2, 'Standar', 'Kasur, Lemari, Kipas Angin, Wi-Fi, Kamar Mandi Luar', 650000, 'Kosong', '{}', false),
  ('kamar_05', 'Kamar 05', 2, 'AC', 'Kasur, Lemari, AC, Meja Belajar, Wi-Fi, Kamar Mandi Luar', 950000, 'Kosong', '{}', false),
  ('kamar_06', 'Kamar 06', 2, 'AC + Kamar Mandi Dalam', 'Kasur, Lemari, AC, Meja Belajar, Wi-Fi, Kamar Mandi Dalam', 1150000, 'Kosong', '{}', false)
on conflict (id) do nothing;

alter table public.kamar enable trigger kamar_jaga_foto;

commit;
