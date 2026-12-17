-- Dijalankan manual di SQL Editor setelah migrasi Kost Ika.
-- Data presentasi ini dibuat pada database tanpa kamar, penghuni, dan transaksi.

begin;

lock table public.kamar, public.penghuni, public.transaksi_sewa
  in share row exclusive mode;

do $$
declare
  mulai date := (now() at time zone 'Asia/Jakarta')::date;
  akhir date := (mulai + interval '1 month')::date;
  penyewa_id text := 'penghuni_demo_presentasi';
begin
  if exists (select 1 from public.kamar)
    or exists (select 1 from public.penghuni)
    or exists (select 1 from public.transaksi_sewa) then
    raise exception 'Data presentasi hanya dapat dimasukkan saat ketiga tabel tersebut masih kosong.';
  end if;

  insert into public.kamar (id, nomor_kamar, lantai, tipe, fasilitas, harga_sewa)
  values
    ('kamar_01', 'Kamar 01', 1, 'Kamar Mandi Dalam', 'Kasur, lemari, meja, Wi-Fi', 850000),
    ('kamar_02', 'Kamar 02', 1, 'Standar', 'Kasur, lemari, kipas, Wi-Fi', 650000),
    ('kamar_03', 'Kamar 03', 1, 'Standar', 'Kasur, lemari, meja, Wi-Fi', 700000),
    ('kamar_04', 'Kamar 04', 2, 'Kamar Mandi Dalam', 'Kasur, lemari, meja, Wi-Fi', 900000),
    ('kamar_05', 'Kamar 05', 2, 'Standar', 'Kasur, lemari, kipas, Wi-Fi', 650000),
    ('kamar_06', 'Kamar 06', 2, 'Kamar Mandi Dalam', 'Kasur, lemari, meja, Wi-Fi', 850000);

  insert into public.penghuni (
    id, nama_lengkap, nik, no_whatsapp, asal_kota, kontak_darurat, kamar_id, status_penghuni
  )
  values (
    penyewa_id, 'Dina Pratama (Demo)', '0000000000000001', '00000000000',
    'Bandar Lampung', 'Kontak simulasi', 'kamar_01', 'Aktif'
  );

  update public.kamar
    set status = 'Terisi', penghuni_aktif_id = penyewa_id, tgl_akhir_sewa = akhir
    where id = 'kamar_01';

  insert into public.transaksi_sewa (
    kamar_id, nomor_kamar, penghuni_id, nama_penghuni, tgl_mulai, tgl_akhir,
    durasi_bulan, nominal_bayar, status_bayar, status_sewa
  )
  select id, nomor_kamar, penyewa_id, 'Dina Pratama (Demo)', mulai, akhir,
    1, harga_sewa, 'Lunas', 'Berjalan'
  from public.kamar
  where id = 'kamar_01';
end
$$;

commit;

select
  count(*) filter (where status = 'Kosong') as kamar_kosong,
  count(*) filter (where status = 'Terisi') as kamar_terisi,
  (select count(*) from public.penghuni) as penghuni,
  (select count(*) from public.transaksi_sewa where status_sewa = 'Berjalan') as sewa_aktif
from public.kamar;
