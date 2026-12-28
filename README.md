# SIKIKA — Sistem Informasi Manajemen Penyewaan Kamar Kos (Kost Ika)

Aplikasi web manajemen penyewaan 12 unit kamar kos untuk **Kost Ika** (**SIKIKA**), mencakup portal pengelola dan katalog booking pelanggan berbasis Supabase.

---

## Struktur Direktori

```text
Project-Kost ika/
├── index.html                        # Dasbor dan halaman pengelola (Login, Sidebar 6 Menu, Modal, Print Area)
├── katalog.html                      # Katalog dan halaman booking pelanggan
├── README.md                         # Dokumentasi arsitektur & panduan setup
├── tailwind.config.cjs               # Konfigurasi build Tailwind CSS lokal
├── supabase/
│   ├── migrations/                   # SQL berurutan (01–05) untuk skema, transaksi, RLS, dan aturan akses
│   └── functions/sikika-login/       # Edge Function login username (Admin & Pelanggan)
├── css/
│   ├── tailwind.css                  # CSS hasil build yang disajikan oleh server web
│   ├── tailwind.input.css            # Sumber build Tailwind
│   ├── styles.css                    # Styling dasbor, status kamar, & aturan @media print
│   └── booking.css                   # Tata letak katalog pelanggan, dialog booking, & galeri foto
└── js/
    ├── supabase-config.js            # Project URL dan Publishable key
    ├── vendor/                       # SDK Supabase untuk browser dan lisensinya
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
    │   ├── kamar-service.js          # Pengelolaan data kamar dan tarif (maks. 12 unit)
    │   ├── penghuni-service.js       # CRUD identitas penghuni (NIK 16 digit & WA 10–14 digit)
    │   └── transaksi-service.js      # Transaksi sewa, check-out, & profil kos
    └── views/
        ├── dasbor-view.js            # Render dasbor 12 kamar & pengingat jatuh tempo
        ├── kamar-view.js             # Render tabel master 12 kamar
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

## Jalankan dengan Supabase

Dari folder proyek, jalankan `python -m http.server 8080 --bind 127.0.0.1`, lalu buka [portal pengelola](http://127.0.0.1:8080/) atau [katalog pelanggan](http://127.0.0.1:8080/katalog.html). Server lokal menyajikan HTML, CSS, dan JavaScript. Kedua portal menyimpan data operasional di proyek Supabase yang dikonfigurasi.

Akses data dan login memerlukan internet. Supabase Auth menyimpan sesi masuk di browser. Untuk menghentikan server Python, tekan **Ctrl+C**.

### Membangun ulang CSS

Jalankan perintah ini setelah mengubah kelas Tailwind dalam HTML atau JavaScript. Perintah ini memerlukan Node.js dan akses npm saat Tailwind CLI belum tersedia di cache. Aplikasi langsung menyajikan CSS hasil build (`css/tailwind.css`), sehingga perintah ini tidak perlu dijalankan hanya untuk membuka web.

```powershell
npx.cmd --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i css/tailwind.input.css -o css/tailwind.css --minify
```

## Hubungkan Supabase

1. Buat proyek Supabase dengan **Enable Data API** dan **Enable RLS on new tables automatically** aktif. Migrasi memberi hak Data API secara eksplisit untuk setiap tabel, jadi opsi **Grant API access to new tables automatically** bisa dimatikan untuk proyek ini.
2. Buka **SQL Editor**, lalu jalankan berkas di [folder migrasi](supabase/migrations) sesuai urutan `01` hingga `05`, masing-masing satu kali. Untuk database SIKIKA yang sudah terpasang, mulai dari migrasi berikutnya yang belum dijalankan.
3. Buka **Authentication → Users**, buat satu akun pengelola dengan email terkonfirmasi, lalu salin **User UID**. Di **SQL Editor**, jalankan perintah berikut dengan UID tersebut.

   ```sql
   insert into kost_ika_private.admin (user_id, username)
   values ('UID-PENGELOLA-DARI-SUPABASE'::uuid, 'admin');
   ```

4. Ambil **Project URL** dan **Publishable key** (`sb_publishable_…`) dari panel **Connect** atau **Settings → API Keys**. Isi keduanya di [konfigurasi Supabase](js/supabase-config.js). Simpan kata sandi database dan kunci rahasia di luar kode aplikasi.
5. Jalankan server dari VS Code, buka [Kost Ika](http://localhost:8080/), lalu masuk dengan akun pengelola Supabase.

SDK browser yang disertakan berasal dari distribusi resmi `@supabase/supabase-js@2.120.1`.

## Katalog, booking, dan pembayaran

- Buka [katalog pelanggan](http://127.0.0.1:8080/katalog.html). Pelanggan mendaftar dengan username dan email. Setelah email terkonfirmasi, pelanggan dapat masuk dengan salah satunya. Daftarkan URL katalog yang dipakai pada **Authentication → URL Configuration → Redirect URLs**. [Pengaturan redirect Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
- Setelah migrasi, deploy Edge Function username dengan `supabase functions deploy sikika-login --use-api --no-verify-jwt`. Fungsi ini menerima login sebelum sesi dibuat dan meneruskan verifikasi kata sandi ke Supabase Auth. Pencarian username dilakukan di server sesuai portal pengelola atau pelanggan.
- Di **Data Kamar**, pilih tipe dan lantai dari saran yang tersedia atau ketik nilai baru di kolom yang sama. Unggah satu hingga empat foto langsung saat menambah atau mengedit kamar. Katalog publik menampilkan kamar yang sudah memiliki foto unggahan.
- Gunakan ikon sampah di **Data Kamar** untuk menghapus kamar kosong yang belum terhubung dengan penghuni, booking, atau riwayat sewa.
- Simpan bank, nomor rekening, dan nama pemilik sekali di **Profil Kos → Rekening pembayaran**. Saat pengelola memilih **Booking → Terima booking**, salinan rekening muncul di dialog **Profil → Booking Saya** bersama tombol **Unggah bukti**. Perubahan rekening berlaku untuk booking yang diterima berikutnya.
- Setelah pelanggan mengirim bukti, buka **Booking → Periksa bukti**, cocokkan foto dan nominal dengan dana yang diterima, lalu pilih **Verifikasi lunas**. Simpan check-in saat pelanggan datang atau buka kembali lewat **Catat check-in**. Check-in lebih awal menandai kamar terisi dengan periode sewa sesuai booking.
- Pada tanggal akhir sewa pukul 00.00 WIB, booking yang belum check-in melepas kamar untuk pemesanan berikutnya. Pembayaran dan check-in ditutup. Jika pelanggan sudah transfer, pengelola tetap dapat memeriksa bukti dan mencatat penyelesaian di menu **Booking**.
- Pengelola masuk dengan username yang didaftarkan di `kost_ika_private.admin` (default **admin**) atau email akun pengelola. Pelanggan memakai akun sendiri di katalog. Hak pengelola diberikan melalui anggota `kost_ika_private.admin`. Supabase memeriksa peran dan kepemilikan booking pada setiap operasi.
- Bukti transfer disimpan privat. Pemesan dapat mengunggah bukti untuk booking miliknya, sementara pengelola meninjau bukti dari panel Booking.
- **Booking Saya** memisahkan booking aktif dan riwayat. Pelanggan bisa menghapus entri dari tampilan riwayat pribadinya. Pengelola masih bisa melihat catatan booking tersebut.
- Pilih **Riwayat Sewa** dari **Data Penghuni** untuk melihat periode sewa per orang, termasuk penghuni yang sudah check-out. Di **Riwayat & Laporan**, filter bulan dan tahun berlaku untuk rekap dan cetak laporan, sedangkan tabel daftar transaksi juga dapat disaring per kamar maupun status sewa (`Sewa berjalan` / `Sewa selesai`).

---

## Ringkasan Fitur & Modul

| Fitur | Modul Layanan (`js/services/`) | Modul Tampilan (`js/views/`) |
| :--- | :--- | :--- |
| Autentikasi Login Admin & Logout | `auth-service.js` | `main.js` |
| Dasbor Status Kamar Kosong & Terisi (12 Kamar) | `realtime-service.js` | `dasbor-view.js` |
| Manajemen Data Master Kamar (maks. 12 Kamar & Foto) | `kamar-service.js`, `booking-service.js` | `kamar-view.js`, `edit-modals.js`, `room-photo-editor.js` |
| Pencatatan Identitas Penghuni (NIK 16 digit & WA) | `penghuni-service.js` | `penghuni-view.js`, `sewa-modal.js` |
| Transaksi Sewa (Check-In / Perpanjangan / Check-Out) | `transaksi-service.js` | `sewa-modal.js`, `lease-history.js` |
| Pengingat Jatuh Tempo ($\le$ 7 Hari) | `core/utils.js` | `dasbor-view.js` |
| Pencarian Instan & Filter Penghuni / Status Kamar | `realtime-service.js` | `penghuni-view.js`, `dasbor-view.js` |
| Portal Katalog & Booking Pelanggan | `booking-service.js`, `auth-service.js` | `customer-account.js`, `catalog-photos.js`, `booking-admin.js` |
| Riwayat Sewa & Rekap Laporan Bulanan | `realtime-service.js` | `laporan-view.js`, `print-profil-view.js` |
| Profil Pengelola Kos, Rekening, & Cetak Kuitansi | `transaksi-service.js`, `booking-service.js` | `print-profil-view.js`, `edit-modals.js` |
