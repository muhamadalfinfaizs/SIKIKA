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
