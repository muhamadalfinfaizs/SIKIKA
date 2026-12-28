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
