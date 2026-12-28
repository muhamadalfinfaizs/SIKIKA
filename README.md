# SIKIKA — Sistem Informasi Manajemen Penyewaan Kamar Kos (Kost Ika)

Aplikasi web manajemen penyewaan kamar kos untuk **Kost Ika** (**SIKIKA**), mencakup portal pengelola dan katalog booking pelanggan berbasis Supabase.

> **Catatan Kapasitas Mitra:** Pada kondisi riil saat ini, Kost Ika mengelola **6 unit kamar** (`kamar_01` s.d. `kamar_06`). Namun secara arsitektur dan basis data, aplikasi **tidak membatasi jumlah unit**—pengelola tetap dapat menambah kamar ke-7, ke-13, dan seterusnya sewaktu-waktu melalui menu **Data Kamar**.

---

## Teknologi yang Digunakan

* **Frontend:** HTML5, Tailwind CSS v3.4.17 (build lokal `css/tailwind.css` + `css/styles.css` + `css/booking.css`), dan Vanilla JavaScript (ES6 Modules).
* **Backend / BaaS:** Supabase PostgreSQL dengan Row Level Security (RLS), fungsi RPC transaksional (`SECURITY DEFINER` / `SECURITY INVOKER`), dan Supabase Realtime (`postgres_changes`).
* **Autentikasi:** Supabase Auth (email/kata sandi) serta login berbasis username melalui Supabase Edge Function `sikika-login` (Deno).
* **Storage:** Supabase Storage bucket `sikika-foto-kamar` (publik) dan `sikika-bukti-bayar` (privat dengan signed URL).
* **Cetak / PDF:** `window.print()` dengan aturan `@media print` untuk kuitansi sewa dan rekap laporan bulanan.

---

## Struktur Direktori

```text
Project-Kost ika/
├── index.html                        # Dasbor dan halaman pengelola (Login, Sidebar 6 Menu, Modal, Print Area)
├── katalog.html                      # Katalog dan halaman booking pelanggan
├── README.md                         # Dokumentasi arsitektur, instalasi, akun uji, & panduan setup
├── tailwind.config.cjs               # Konfigurasi build Tailwind CSS lokal
├── supabase/
│   ├── migrations/                   # SQL berurutan (01–03) untuk skema, transaksi, RLS, dan aturan akses
│   ├── seed.sql                      # Contoh seed awal 6 kamar riil Kost Ika, profil kos, & rekening contoh
│   └── functions/sikika-login/       # Edge Function login username (Admin & Pelanggan)
├── css/
│   ├── tailwind.css                  # CSS hasil build yang disajikan oleh server web
│   ├── tailwind.input.css            # Sumber build Tailwind
│   ├── styles.css                    # Styling dasbor, status kamar, & aturan @media print
│   └── booking.css                   # Tata letak katalog pelanggan, dialog booking, & galeri foto
└── js/
    ├── supabase-config.js            # Project URL dan Publishable key
    ├── vendor/                       # SDK Supabase untuk browser (@supabase/supabase-js@2.120.1) dan lisensinya
    ├── bootstrap.js                  # Loader modul pengelola dengan penanganan timeout
    ├── main.js                       # Entry point pengelola, bootstrapper, & sinkronisasi view
    ├── customer.js                   # Entry point portal katalog & booking pelanggan
    ├── core/
    │   ├── state.js                  # State reaktif terpusat dan metadata navigasi
    │   ├── ui.js                     # Komponen UI umum (Toast, Modal Dialog, Switch Menu)
    │   ├── utils.js                  # Format Rupiah/tanggal, durasi/jatuh tempo, & normalisasi NIK
    │   └── events.js                 # Pengikat event DOM (submit form, filter, & delegasi klik)
    ├── services/
    │   ├── database-client.js        # Koneksi Supabase dan notifikasi perubahan data
    │   ├── auth-service.js           # Layanan login username/email, sesi, & logout
    │   ├── booking-service.js        # Layanan katalog, pengajuan booking, bukti bayar, & foto kamar
    │   ├── realtime-service.js       # Langganan perubahan Postgres & sinkronisasi data
    │   ├── kamar-service.js          # Pengelolaan data kamar dan tarif (dinamis, mendukung > 6 / > 12 unit)
    │   ├── penghuni-service.js       # CRUD identitas penghuni (NIK 16 digit & WA 10–14 digit)
    │   └── transaksi-service.js      # Transaksi sewa, check-out, & profil kos
    └── views/
        ├── dasbor-view.js            # Render dasbor status kamar & pengingat jatuh tempo
        ├── kamar-view.js             # Render tabel master kamar
        ├── penghuni-view.js          # Render tabel & filter/cari penghuni
        ├── sewa-modal.js             # Modal check-in, perpanjangan, & check-out
        ├── edit-modals.js            # Modal edit kamar, profil kos, rekening, & pelunasan
        ├── lease-history.js          # Modal kelola sewa aktif & riwayat sewa per penghuni
        ├── booking-admin.js          # Panel pengelola untuk kelola booking, verifikasi bukti, & check-in
        ├── customer-account.js       # Dialog akun pelanggan, profil, & daftar Booking Saya
        ├── catalog-photos.js         # Galeri pratinjau foto kamar pada katalog pelanggan
        ├── room-photo-editor.js      # Editor unggah & hapus hingga 4 foto kamar pengelola
        ├── laporan-view.js           # Render laporan bulanan & log riwayat sewa
        └── print-profil-view.js      # Render profil kos, cetak kuitansi, & cetak laporan
```

---

## Cara Menjalankan Aplikasi

Dari folder proyek, jalankan server HTTP statis lokal lalu buka [portal pengelola](http://127.0.0.1:8080/) atau [katalog pelanggan](http://127.0.0.1:8080/katalog.html):

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Server lokal menyajikan HTML, CSS, dan JavaScript. Kedua portal menyimpan dan menyinkronkan data operasional di proyek Supabase yang dikonfigurasi pada [js/supabase-config.js](js/supabase-config.js). Akses data dan login memerlukan koneksi internet. Untuk menghentikan server lokal, tekan **Ctrl+C**.

### Akun Uji (Demo)

Akun berikut dapat digunakan untuk menguji kedua portal pada proyek Supabase uji yang telah dikonfigurasi:

| Portal | Peran | Username | Kata Sandi |
| :--- | :--- | :--- | :--- |
| [Portal Pengelola](http://127.0.0.1:8080/) | Admin / Pengelola Kos | `Alfin` | `12345678` |
| [Katalog Pelanggan](http://127.0.0.1:8080/katalog.html) | Pelanggan / Pemesan | `Dori` | `12345678` |

### Membangun Ulang CSS (Opsional)

Jalankan perintah ini hanya setelah mengubah kelas Tailwind dalam HTML atau JavaScript (memerlukan Node.js dan akses npm saat Tailwind CLI belum ada di cache). Aplikasi langsung menyajikan `css/tailwind.css`, sehingga langkah ini tidak diperlukan untuk sekadar menjalankan web.

```powershell
npx.cmd --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i css/tailwind.input.css -o css/tailwind.css --minify
```

---

## Cara Instalasi & Setup Supabase (Jika Menjalankan Proyek Baru)

1. Buat proyek Supabase dengan **Enable Data API** dan **Enable RLS on new tables automatically** aktif. Migrasi memberi hak Data API secara eksplisit untuk setiap tabel, jadi opsi **Grant API access to new tables automatically** bisa dimatikan.
2. Buka **SQL Editor**, lalu jalankan berkas di [folder migrasi](supabase/migrations) sesuai urutan `01` hingga `03`, masing-masing satu kali.
3. *(Opsional)* Jalankan [supabase/seed.sql](supabase/seed.sql) di **SQL Editor** untuk mengisi contoh awal **6 kamar riil Kost Ika**, profil kos, dan rekening contoh. Setelah itu, unggah minimal 1 foto asli per kamar dari menu **Data Kamar → Edit kamar** agar kamar tampil di katalog publik.
4. Buka **Authentication → Users**, buat akun pengelola dengan email terkonfirmasi, salin **User UID**, lalu daftarkan ke `kost_ika_private.admin`:

   ```sql
   insert into kost_ika_private.admin (user_id, username)
   values ('UID-PENGELOLA-DARI-SUPABASE'::uuid, 'Alfin');
   ```

5. Deploy Edge Function login username dari CLI Supabase:

   ```powershell
   supabase functions deploy sikika-login --use-api --no-verify-jwt
   ```

6. Daftarkan URL portal pelanggan (`http://127.0.0.1:8080/katalog.html` dan URL hosting bila dipublikasikan) pada **Authentication → URL Configuration → Redirect URLs**. [Pengaturan redirect Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
7. Ambil **Project URL** dan **Publishable key** (`sb_publishable_…`) dari **Settings → API Keys**, lalu isi keduanya di [js/supabase-config.js](js/supabase-config.js). Simpan kata sandi database dan kunci rahasia di luar kode aplikasi.

SDK browser yang disertakan berasal dari distribusi resmi `@supabase/supabase-js@2.120.1`.

---

## Alur Katalog, Booking, dan Pembayaran

* Buka [katalog pelanggan](http://127.0.0.1:8080/katalog.html). Pelanggan mendaftar dengan username dan email. Setelah email terkonfirmasi, pelanggan dapat masuk dengan salah satunya.
* Edge Function `sikika-login` menerima login username sebelum sesi dibuat, melakukan pencarian email di server sesuai portal pengelola atau pelanggan, dan meneruskan verifikasi kata sandi ke Supabase Auth.
* Di **Data Kamar**, pilih tipe dan lantai dari saran yang tersedia atau ketik nilai baru di kolom yang sama. Unggah 1 hingga 4 foto langsung saat menambah atau mengedit kamar. Katalog publik menampilkan kamar yang sudah memiliki foto unggahan.
* Gunakan ikon sampah di **Data Kamar** untuk menghapus kamar kosong yang belum terhubung dengan penghuni, booking, atau riwayat sewa.
* Simpan bank, nomor rekening, dan nama pemilik sekali di **Profil Kos → Rekening pembayaran**. Saat pengelola memilih **Booking → Terima booking**, salinan rekening muncul di dialog **Profil → Booking Saya** bersama tombol **Unggah bukti**. Perubahan rekening berlaku untuk booking yang diterima berikutnya.
* Setelah pelanggan mengirim bukti, buka **Booking → Periksa bukti**, cocokkan foto dan nominal dengan dana yang diterima, lalu pilih **Verifikasi lunas**. Simpan check-in saat pelanggan datang atau buka kembali lewat **Catat check-in**. Check-in lebih awal menandai kamar terisi dengan periode sewa sesuai booking.
* Pada tanggal akhir sewa pukul 00.00 WIB, booking yang belum check-in melepas kamar untuk pemesanan berikutnya. Pembayaran dan check-in ditutup. Jika pelanggan sudah transfer, pengelola tetap dapat memeriksa bukti dan mencatat penyelesaian di menu **Booking**.
* Bukti transfer disimpan privat di bucket `sikika-bukti-bayar`. Pemesan hanya dapat mengunggah dan membaca bukti miliknya, sementara pengelola meninjau bukti melalui signed URL dari panel Booking.
* **Booking Saya** memisahkan booking aktif dan riwayat. Pelanggan bisa menghapus entri dari tampilan riwayat pribadinya tanpa menghapus catatan booking di sisi pengelola.
* Pilih **Riwayat Sewa** dari **Data Penghuni** untuk melihat periode sewa per orang, termasuk penghuni yang sudah check-out. Di **Riwayat & Laporan**, filter bulan dan tahun berlaku untuk rekap dan cetak laporan, sedangkan tabel daftar transaksi juga dapat disaring per kamar maupun status sewa (`Sewa berjalan` / `Sewa selesai`).

---

## Ringkasan Fitur & Modul

| Fitur | Modul Layanan (`js/services/`) | Modul Tampilan (`js/views/`) |
| :--- | :--- | :--- |
| Autentikasi Login Admin & Logout | `auth-service.js` | `main.js` |
| Dasbor Status Kamar Kosong, Dipesan, & Terisi (6 Kamar Riil, Dinamis) | `realtime-service.js` | `dasbor-view.js` |
| Manajemen Data Master Kamar & Foto (Fleksibel > 6 / > 12 Unit) | `kamar-service.js`, `booking-service.js` | `kamar-view.js`, `edit-modals.js`, `room-photo-editor.js` |
| Pencatatan Identitas Penghuni (NIK 16 digit & WA) | `penghuni-service.js` | `penghuni-view.js`, `sewa-modal.js` |
| Transaksi Sewa (Check-In / Perpanjangan / Check-Out) | `transaksi-service.js` | `sewa-modal.js`, `lease-history.js` |
| Pengingat Jatuh Tempo ($\le$ 7 Hari) | `core/utils.js` | `dasbor-view.js` |
| Pencarian Instan & Filter Penghuni / Status Kamar | `realtime-service.js` | `penghuni-view.js`, `dasbor-view.js` |
| Portal Katalog & Booking Pelanggan | `booking-service.js`, `auth-service.js` | `customer-account.js`, `catalog-photos.js`, `booking-admin.js` |
| Riwayat Sewa & Rekap Laporan Bulanan | `realtime-service.js` | `laporan-view.js`, `print-profil-view.js` |
| Profil Pengelola Kos, Rekening, & Cetak Kuitansi | `transaksi-service.js`, `booking-service.js` | `print-profil-view.js`, `edit-modals.js` |
