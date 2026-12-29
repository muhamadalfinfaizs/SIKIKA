# SIKIKA — Sistem Informasi Manajemen Penyewaan Kamar Kos

SIKIKA adalah aplikasi web Kelompok Entitas (IF 23 C) untuk Kost Ika. Pengelola mencatat kamar, penghuni, pembayaran, dan periode sewa. Pelanggan melihat katalog, mengajukan booking, dan mengirim bukti transfer.

Dokumentasi proyek menetapkan **6 unit kamar Kost Ika**. Data awal menyediakan enam kamar, dan pengelola dapat menambah unit lewat menu **Data Kamar**. Jumlah pada dasbor mengikuti data di Supabase yang sedang dipakai.

[Board Scrum Kelompok Entitas](https://trello.com/b/HHrM9kGM/websitekosan)

## Fitur

| Pengelola | Pelanggan |
| --- | --- |
| Dasbor kamar kosong, dipesan, dan terisi, dengan pengingat jatuh tempo H-7 | Katalog publik berisi tarif, fasilitas, foto, dan ketersediaan |
| Data kamar dan foto, identitas penghuni, serta pencarian dan filter | Registrasi dan login dengan username atau email |
| Check-in, perpanjangan, dan check-out | Pengajuan booking, instruksi transfer, dan unggah bukti pembayaran |
| Persetujuan booking, verifikasi transfer manual, dan check-in dari booking | Pelacakan booking aktif dan riwayat melalui **Booking Saya** |
| Riwayat sewa, rekap bulanan, kuitansi, dan pengaturan rekening | |

## Menjalankan Aplikasi

- [Portal pengelola](https://sikika-eight.vercel.app/) melayani pengelolaan kamar, data penghuni, dan transaksi sewa. Masuk dengan akun pengelola.
- [Katalog pelanggan](https://sikika-eight.vercel.app/katalog.html) menampilkan informasi kamar untuk publik. Masuk dengan akun pelanggan untuk mengajukan booking.

Vercel menyajikan kedua halaman web. Kedua portal memakai proyek Supabase Cloud yang ditetapkan di [js/supabase-config.js](js/supabase-config.js).

### Akun Uji

| Portal | Username | Kata sandi uji |
| --- | --- | --- |
| Pengelola | `Alfin` | `12345678` |

Akun pengelola di atas tersedia pada proyek Supabase demo. Untuk menguji fitur pelanggan, buat akun melalui katalog. Deployment demo mengonfirmasi email secara otomatis, sehingga pelanggan bisa langsung masuk dengan email atau username.

Katalog demo menampilkan enam kamar. Foto Kamar 05 dan 06 diberi label ilustrasi sementara. Unggah foto melalui **Data Kamar → Edit kamar** setelah menyiapkan data awal.

## Instalasi Supabase Baru

1. Buat proyek Supabase dan aktifkan Data API. Skema, hak akses, dan kebijakan Row Level Security (RLS) ditetapkan di migrasi.
2. Di **SQL Editor**, jalankan setiap migrasi secara berurutan pada basis data baru.

   | Urutan | Berkas |
   | --- | --- |
   | 1 | [Fondasi sewa](supabase/migrations/20261228000000_01_fondasi_sewa.sql) |
   | 2 | [Katalog dan peran](supabase/migrations/20261228010000_02_katalog_dan_peran.sql) |
   | 3 | [Login dan aturan booking](supabase/migrations/20261228020000_03_login_dan_aturan_booking.sql) |
   | 4 | [Label foto ilustrasi](supabase/migrations/20261229040000_04_label_foto_ilustrasi.sql) |

   Jalankan [seed.sql](supabase/seed.sql) untuk membuat enam kamar awal serta contoh profil dan rekening. Impor ini mengisi data simulasi. Foto kamar, pengguna Auth, dan bukti transfer dikelola terpisah lewat aplikasi atau Supabase.

   Untuk impor dalam satu langkah, jalankan [ekspor SQL skema dan data demo](supabase/export-sikika-demo.sql) sebagai pengganti empat migrasi dan `seed.sql` di atas.
3. Di **Authentication → Users**, buat satu akun pengelola dengan email terkonfirmasi. Salin **User UID**, lalu jalankan SQL berikut dengan UID tersebut.

   ```sql
   insert into kost_ika_private.admin (user_id, username)
   values ('UID-PENGELOLA-DARI-SUPABASE'::uuid, 'Alfin');
   ```

4. Instal [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started). Dari folder repo, masuk ke CLI dan deploy fungsi login menggunakan **Reference ID** proyek tujuan.

   ```powershell
   supabase login
   supabase functions deploy sikika-login --project-ref PROJECT_REF --use-api --no-verify-jwt
   ```

5. Di **Authentication → URL Configuration**, isi **Site URL** dengan domain web dan tambahkan URL lengkap katalog ke **Redirect URLs** untuk konfirmasi email pelanggan. Pada deployment SIKIKA, alamatnya `https://sikika-eight.vercel.app` dan `https://sikika-eight.vercel.app/katalog.html`. [Panduan Redirect URLs Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
6. Isi `url` dan `publishableKey` di [js/supabase-config.js](js/supabase-config.js) dengan Project URL dan kunci `sb_publishable_…` proyek. Simpan kata sandi database, secret key, dan service-role key di luar repositori. [Panduan API keys Supabase](https://supabase.com/docs/guides/getting-started/api-keys)
7. Deploy frontend ke Vercel. Masuk sebagai pengelola, lengkapi profil kos dan rekening pembayaran, lalu unggah 1–4 foto per kamar dari **Data Kamar → Edit kamar**. Daftar akun pelanggan melalui katalog dan konfirmasi emailnya.

### Deployment Frontend di Vercel

Impor repositori di Vercel. Gunakan branch produksi `master`, preset **Other**, dan direktori root `.`. Isi **Build Command** dengan perintah berikut dan tetapkan **Output Directory** ke `dist`.

```sh
mkdir -p dist && cp index.html katalog.html dist/ && cp -R css js dist/
```

Hasil deployment memuat HTML, CSS, dan JavaScript. Migrasi, seed, dan fungsi login tetap tersedia di folder [supabase/](supabase/) untuk instalasi backend.

## Alur Booking dan Pembayaran

1. Di katalog, masuk sebagai pelanggan, pilih kamar tersedia, lalu tentukan tanggal mulai dan durasi. Pengajuan tampil di **Booking Saya** dengan status **Diajukan**.
2. Di portal pengelola, buka **Booking** dan terima pengajuan. Sistem menahan kamar dan menyalin rekening ke pengajuan pelanggan.
3. Di **Booking Saya**, unggah bukti transfer. Pengelola memeriksa bukti dan mencocokkan nominal, lalu memilih **Verifikasi lunas**.
4. Pengelola memilih **Catat check-in** untuk membuat transaksi sewa dan mengubah status kamar menjadi **Terisi**. Gunakan **Data Penghuni → Riwayat Sewa** untuk perpanjangan atau check-out.
5. Di **Riwayat & Laporan**, pilih bulan dan tahun untuk rekap transaksi. Filter kamar dan status sewa mempersempit daftar transaksi. Cetak kuitansi untuk transaksi lunas atau simpan sebagai PDF dari dialog cetak browser.

Bukti transfer tersimpan privat. Pemesan hanya dapat mengakses buktinya sendiri, dan pengelola memeriksanya melalui tautan bertanda tangan. Pada akhir periode sewa pukul 00.00 WIB, booking yang belum check-in melepas kamar dan menutup pembayaran maupun check-in. Pengelola tetap dapat meninjau bukti yang sudah dikirim.

## Teknologi dan Struktur

| Bagian | Teknologi dan berkas |
| --- | --- |
| Hosting frontend | Vercel ([SIKIKA](https://sikika-eight.vercel.app/)) |
| Frontend statis | HTML5 ([index.html](index.html), [katalog.html](katalog.html)), Tailwind CSS 3.4.17, dan JavaScript ES Modules ([js/](js/)) |
| Basis data | Supabase PostgreSQL, RLS, fungsi RPC transaksional, dan Realtime ([migrasi](supabase/migrations/)) |
| Autentikasi | Supabase Auth dan Edge Function Deno/TypeScript [sikika-login](supabase/functions/sikika-login/index.ts) |
| Storage | Bucket publik `sikika-foto-kamar` dan bucket privat `sikika-bukti-bayar` |
| Cetak | `window.print()` dan CSS `@media print` untuk kuitansi dan rekap bulanan |
| SDK browser | [supabase-js 2.120.1](js/vendor/), disimpan di repo agar frontend dapat dimuat tanpa CDN SDK |

`js/main.js` menjalankan portal pengelola dan `js/customer.js` menjalankan katalog. Logika data berada di `js/services/`, komponen tampilan di `js/views/`, dan state serta utilitas di `js/core/`.

### Build CSS Opsional

Jika mengubah kelas Tailwind, jalankan perintah berikut dengan Node.js dan npm. File CSS hasil build sudah disertakan di repositori.

```powershell
npx.cmd --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i css/tailwind.input.css -o css/tailwind.css --minify
```

## Tim

| Nama | NPM | Peran Scrum |
| --- | --- | --- |
| Adan Zaelany | 23312137 | Product Owner |
| Alfa Salam Alfianto | 23312196 | Scrum Master |
| Muhamad Alfin Faizs | 23312174 | Developer |
