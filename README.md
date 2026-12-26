# Sistem Informasi Manajemen Penyewaan Kamar Kos (Kost Ika)

Aplikasi web manajemen penyewaan 12 unit kamar kos untuk **Kost Ika** (**SIKIKA**) sesuai spesifikasi **Product Requirements Document (PRD)**. Seluruh kode diorganisasikan secara modular dengan batas ketat **< 500 baris per file** agar mudah diaudit.

---

## Struktur Direktori & Indeks Audit

```text
Project-Kost ika/
├── index.html                        # Dasbor dan halaman pengelola (Login, Sidebar 6 Menu, Modal, Print Area)
├── katalog.html                      # Katalog dan halaman booking pelanggan
├── PRD.MD                            # Dokumen kebutuhan produk (PRD)
├── README.md                         # Dokumentasi arsitektur & panduan penggunaan
├── Run.md                            # Perintah singkat menjalankan server lokal
├── Aturan Commit.md                  # Standar commit, branch, dan audit repositori
├── tailwind.config.cjs               # Konfigurasi build Tailwind CSS lokal
├── supabase/
│   ├── migrations/                   # SQL untuk skema, transaksi, RLS, dan aturan akses
│   ├── functions/sikika-login/       # Edge Function login username (Admin & Pelanggan)
│   └── data-presentasi.sql           # Skrip SQL opsional untuk data presentasi
├── css/
│   ├── tailwind.css                  # CSS hasil build, dipakai langsung saat offline
│   ├── tailwind.input.css            # Sumber build Tailwind
│   ├── styles.css                    # Desain Precision Metric, status kamar, & aturan @media print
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
    │   ├── database-client.js        # Koneksi Supabase dan penyimpanan browser
    │   ├── local-storage.js          # Kunci data lokal dan profil kosong
    │   ├── local-migration.js        # Pembersihan data contoh versi lama
    │   ├── auth-service.js           # [US-01] Layanan Login username/email, Sesi, & Logout
    │   ├── booking-service.js        # Layanan katalog, pengajuan booking, bukti bayar, & foto kamar
    │   ├── realtime-service.js       # Langganan perubahan Postgres dan browser
    │   ├── kamar-service.js          # [US-03] Data kamar dan tarif (maks. 12 unit)
    │   ├── penghuni-service.js       # [US-04] CRUD Identitas Penghuni (NIK 16 & WA 10-14 digit)
    │   └── transaksi-service.js      # [US-05, US-08, US-11] Transaksi Sewa, Check-Out, & Profil Kos
    └── views/
        ├── dasbor-view.js            # [US-02, US-06] Render Dasbor 12 Kamar & Pengingat Jatuh Tempo
        ├── kamar-view.js             # [US-03] Render Tabel Master 12 Kamar
        ├── penghuni-view.js          # [US-04, US-07] Render Tabel & Filter/Cari Penghuni
        ├── sewa-modal.js             # [US-05, US-08] Modal check-in, perpanjangan, & check-out
        ├── edit-modals.js            # Modal edit kamar, profil kos, rekening, & pelunasan
        ├── lease-history.js          # Modal kelola sewa aktif & riwayat sewa per penghuni
        ├── booking-admin.js          # Panel pengelola untuk kelola booking, verifikasi bukti, & check-in
        ├── customer-account.js       # Dialog akun pelanggan, profil, & daftar Booking Saya
        ├── catalog-photos.js         # Galeri pratinjau foto kamar pada katalog pelanggan
        ├── room-photo-editor.js      # Editor unggah & hapus hingga 4 foto kamar pengelola
        ├── laporan-view.js           # [US-09, US-10] Render Laporan Bulanan & Log Riwayat Sewa
        └── print-profil-view.js      # [US-11, US-12] Render Profil Kos, Cetak Kwitansi & Laporan
```

---

## Jalankan dengan Supabase

Dari folder proyek, jalankan `python -m http.server 8080 --bind 127.0.0.1`, lalu buka [portal pengelola](http://127.0.0.1:8080/) atau [katalog pelanggan](http://127.0.0.1:8080/katalog.html). Server lokal menyajikan HTML, CSS, dan JavaScript. Kedua portal menyimpan data operasional di proyek Supabase yang dikonfigurasi.

## Jalankan Offline dari VS Code

Buka folder proyek di VS Code. Di **Terminal → New Terminal**, jalankan (atau lihat [Run.md](Run.md)):

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Buka [mode lokal Kost Ika](http://localhost:8080/?mode=local) di browser. Buat akun pengelola lokal saat pertama membuka aplikasi. Dasbor mulai tanpa data kamar, penghuni, transaksi, dan kontak contoh. Tambahkan kamar melalui **Data Kamar → Tambah kamar**. Isi detail dan tarif kamar. Buka **Data Penghuni → Tambah penghuni** untuk mencatat identitas dan sewa dalam sekali simpan. Tekan **Ctrl+C** di terminal untuk menghentikan server.

CSS sudah tersedia di repo dan font memakai font sistem. Menjalankan aplikasi cukup dengan server HTTP lokal. Jika memakai ekstensi Live Server yang sudah terpasang, gunakan alamat dan port yang sama setiap kali agar browser membaca kumpulan data yang sama.

## Penyimpanan Data Lokal

Akun, kamar, penghuni, transaksi, dan profil tersimpan di `localStorage` browser. Data tetap ada setelah server dimatikan atau tab ditutup. Gunakan profil browser, hostname, dan port yang sama. Sebagai contoh, `localhost:8080` dan `127.0.0.1:8080` punya penyimpanan terpisah. Menghapus data situs juga menghapus data lokal. Belum ada ekspor cadangan atau unggah foto pada mode lokal.

Untuk kebutuhan foto offline di browser, IndexedDB dapat menyimpan file gambar. Jika data perlu menjadi berkas yang dapat dicadangkan dan dipindahkan antarperangkat, aplikasi dapat dikembangkan dengan server lokal dan SQLite, dengan foto disimpan di folder lokal dan lokasinya dicatat di SQLite.

### Membangun ulang CSS

Jalankan perintah ini setelah mengubah kelas Tailwind dalam HTML atau JavaScript. Perintah ini memerlukan Node.js dan akses npm saat Tailwind CLI belum tersedia di cache. Presentasi menggunakan CSS hasil build, sehingga perintah ini tidak perlu dijalankan saat akan membuka aplikasi.

```powershell
npx.cmd --yes tailwindcss@3.4.17 -c tailwind.config.cjs -i css/tailwind.input.css -o css/tailwind.css --minify
```

## Hubungkan Supabase

1. Buat proyek Supabase dengan **Enable Data API** dan **Enable RLS on new tables automatically** aktif. Migrasi memberi hak Data API secara eksplisit untuk setiap tabel, jadi opsi **Grant API access to new tables automatically** bisa dimatikan untuk proyek ini.
2. Buka **SQL Editor**, lalu jalankan berkas di [folder migrasi](supabase/migrations) sesuai urutan nama, masing-masing satu kali. Data awal kosong.
3. Buka **Authentication → Users**, buat satu akun pengelola dengan email terkonfirmasi, lalu salin **User UID**. Di **SQL Editor**, jalankan perintah berikut dengan UID tersebut.

   ```sql
   insert into kost_ika_private.admin (user_id, username)
   values ('UID-PENGELOLA-DARI-SUPABASE'::uuid, 'alfin');
   ```

4. Ambil **Project URL** dan **Publishable key** (`sb_publishable_…`) dari panel **Connect** atau **Settings → API Keys**. Isi keduanya di [konfigurasi Supabase](js/supabase-config.js). Simpan kata sandi database dan kunci rahasia di luar kode aplikasi.
5. Jalankan server dari VS Code, buka [Kost Ika](http://localhost:8080/), lalu masuk dengan akun pengelola Supabase.

Mode Supabase memerlukan internet. Untuk presentasi tanpa internet, buka [mode lokal](http://localhost:8080/?mode=local) dengan akun lokal. Data yang sudah tersimpan di browser tersedia di mode lokal. Tabel Supabase diisi melalui mode Supabase. SDK browser yang disertakan berasal dari distribusi resmi `@supabase/supabase-js@2.120.1`.

## Katalog, booking, dan pembayaran

- Buka [katalog pelanggan](http://127.0.0.1:8080/katalog.html). Pelanggan mendaftar dengan username dan email. Setelah email terkonfirmasi, pelanggan dapat masuk dengan salah satunya. Daftarkan URL katalog yang dipakai pada **Authentication → URL Configuration → Redirect URLs**. [Pengaturan redirect Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
- Setelah migrasi, deploy Edge Function username dengan `supabase functions deploy sikika-login --use-api --no-verify-jwt`. Fungsi ini menerima login sebelum sesi dibuat dan meneruskan verifikasi kata sandi ke Supabase Auth. Pencarian username dilakukan di server sesuai portal pengelola atau pelanggan.
- Di **Data Kamar → Edit kamar**, kelola hingga empat foto per kamar. Pratinjau dan hapus foto satu per satu sebelum menyimpan. Foto ilustrasi [Unsplash](https://unsplash.com/license) tampil sampai dihapus atau diganti dengan foto unggahan. Foto katalog dapat dilihat publik.
- Simpan bank, nomor rekening, dan nama pemilik sekali di **Profil Kos → Rekening pembayaran**. Saat pengelola memilih **Booking → Terima booking**, salinan rekening muncul di dialog **Profil → Booking Saya** bersama tombol **Unggah bukti**. Perubahan rekening berlaku untuk booking yang diterima berikutnya.
- Setelah pelanggan mengirim bukti, buka **Booking → Periksa bukti**, cocokkan foto dan nominal dengan dana yang diterima, lalu pilih **Verifikasi lunas**. Simpan check-in saat pelanggan datang atau buka kembali lewat **Catat check-in**. Check-in lebih awal menandai kamar terisi dengan periode sewa sesuai booking.
- Pada tanggal akhir sewa pukul 00.00 WIB, booking yang belum check-in melepas kamar untuk pemesanan berikutnya. Pembayaran dan check-in ditutup. Jika pelanggan sudah transfer, pengelola tetap dapat memeriksa bukti dan mencatat penyelesaian di menu **Booking**.
- Pengelola masuk dengan username yang didaftarkan di `kost_ika_private.admin` (default **admin**, contoh **Alfin**) atau email akun pengelola. Pelanggan memakai akun sendiri di katalog. Hak pengelola diberikan melalui anggota `kost_ika_private.admin`. Supabase memeriksa peran dan kepemilikan booking pada setiap operasi.
- Bukti transfer disimpan privat. Pemesan dapat mengunggah bukti untuk booking miliknya, sementara pengelola meninjau bukti dari panel Booking.
- Pilih **Riwayat Sewa** dari **Data Penghuni** untuk melihat periode sewa per orang, termasuk penghuni yang sudah check-out. Di **Riwayat & Laporan**, filter bulan dan tahun berlaku untuk rekap, riwayat, dan cetak laporan. Rekap dibuka dengan **Semua bulan** dan **Semua tahun**. Pada tabel riwayat, pilih **Semua status sewa** agar sewa aktif ikut tampil.

---

## Pemetaan Audit 12 User Stories

| Kode | Fitur / User Story | Modul Layanan (`js/services/`) | Modul Tampilan (`js/views/`) |
| :--- | :--- | :--- | :--- |
| **US-01** | Autentikasi Login Admin & Logout | `auth-service.js` | `main.js` |
| **US-02** | Dasbor Status Kamar Kosong dan Terisi (12 Kamar) | `realtime-service.js` | `dasbor-view.js` |
| **US-03** | Manajemen Data Master Kamar (maks. 12 Kamar & Foto) | `kamar-service.js`, `booking-service.js` | `kamar-view.js`, `edit-modals.js`, `room-photo-editor.js` |
| **US-04** | Pencatatan Data Identitas Penghuni (NIK 16 digit & WA) | `penghuni-service.js` | `penghuni-view.js`, `sewa-modal.js` |
| **US-05** | Pencatatan Transaksi & Periode Sewa (Check-In / Perpanjangan) | `transaksi-service.js` | `sewa-modal.js` |
| **US-06** | Notifikasi Indikator Jatuh Tempo Sewa ($\le$ 7 Hari) | `core/utils.js` | `dasbor-view.js` |
| **US-07** | Pencarian Instan & Filter Data Penghuni / Status Kamar | `realtime-service.js` | `penghuni-view.js`, `dasbor-view.js` |
| **US-08** | Pembaruan Status Check-Out Penghuni | `transaksi-service.js` | `sewa-modal.js`, `lease-history.js` |
| **US-09** | Riwayat Riil Penyewaan Kamar & Penghuni | `realtime-service.js` | `laporan-view.js`, `lease-history.js` |
| **US-10** | Rekap Laporan Bulanan Okupansi & Pendapatan | `realtime-service.js` | `laporan-view.js`, `print-profil-view.js` |
| **US-11** | Manajemen Profil Pengelola Kos & Rekening | `transaksi-service.js`, `booking-service.js` | `print-profil-view.js`, `edit-modals.js` |
| **US-12** | Cetak Tanda Terima Sewa / Kwitansi (`window.print()`) | `transaksi-service.js` | `print-profil-view.js` |
