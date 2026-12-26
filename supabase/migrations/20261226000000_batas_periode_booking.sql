begin;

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
    ), k.foto_ilustrasi
  from public.kamar k where k.harga_sewa is not null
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

commit;
