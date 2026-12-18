# Sistem Informasi Manajemen Penyewaan Kamar Kos (Kost Ika)

Aplikasi web manajemen penyewaan 12 unit kamar kos untuk **Kost Ika** sesuai spesifikasi **Product Requirements Document (PRD)**. Seluruh kode diorganisasikan secara modular dengan batas ketat **< 500 baris per file** agar mudah diaudit.

---

## Struktur Direktori & Indeks Audit

```text
Project-Kost ika/
├── index.html                        # Dasbor dan halaman pengelola
├── katalog.html                      # Katalog dan halaman booking pelanggan
├── PRD.MD                            # Dokumen kebutuhan produk (PRD)
├── README.md                         # Dokumentasi arsitektur & panduan penggunaan
├── supabase/migrations/             # SQL untuk skema, transaksi, dan aturan akses
├── css/
│   ├── tailwind.css                  # CSS hasil build, dipakai langsung saat offline
│   ├── tailwind.input.css            # Sumber build Tailwind
│   └── styles.css                    # Desain minimalis, indikator warna kamar, & aturan @media print
└── js/
    ├── supabase-config.js            # Project URL dan Publishable key
    ├── vendor/                       # SDK Supabase untuk browser dan lisensinya
    ├── main.js                       # Entry point aplikasi, bootstrapper, & pengikat event DOM
    ├── core/
    │   ├── state.js                  # State reaktif terpusat dan metadata navigasi
    │   ├── ui.js                     # Komponen UI umum (Toast, Modal Dialog, Switch Menu)
    │   ├── utils.js                  # Format Rupiah/tanggal, kalkulasi durasi/jatuh tempo, & validasi
    │   └── events.js                 # Pengikat event DOM (submit form, filter, & delegasi klik)
    ├── services/
    │   ├── database-client.js        # Koneksi Supabase dan penyimpanan browser
    │   ├── local-storage.js          # Kunci data lokal dan profil kosong
    │   ├── local-migration.js        # Pembersihan data contoh versi lama
    │   ├── auth-service.js           # [US-01] Layanan Login Email/Password, Sesi, & Logout Admin
    │   ├── realtime-service.js       # Langganan perubahan Postgres dan browser
    │   ├── kamar-service.js          # [US-03] Data kamar dan tarif
    │   ├── penghuni-service.js       # [US-04] CRUD Identitas Penghuni (Validasi NIK 16 & WA 10-14 digit)
    │   └── transaksi-service.js      # [US-05, US-08, US-11] Transaksi Sewa, Check-Out, & Profil Kos
    └── views/
        ├── dasbor-view.js            # [US-02, US-06] Render Dasbor 12 Kamar & Pengingat Jatuh Tempo
        ├── kamar-view.js             # [US-03] Render Tabel & Form Master 12 Kamar
        ├── penghuni-view.js          # [US-04, US-07] Render Tabel, Form, & Filter/Cari Penghuni
        ├── sewa-modal.js              # [US-05, US-08] Modal check-in, pengelolaan sewa, dan check-out
        ├── laporan-view.js           # [US-09, US-10] Render Laporan Bulanan & Log Riwayat Sewa
        └── print-profil-view.js      # [US-11, US-12] Render Profil Kos, Cetak Kwitansi & Laporan
```

---

## Jalankan Offline dari VS Code

Buka folder proyek di VS Code. Di **Terminal → New Terminal**, jalankan:

```powershell
py -3.12 -m http.server 8080 --bind 127.0.0.1
```

Buka [mode lokal Kost Ika](http://localhost:8080/?mode=local) di browser. Buat akun pengelola lokal saat pertama membuka aplikasi. Dasbor mulai tanpa data kamar, penghuni, transaksi, dan kontak contoh. Tambahkan kamar melalui **Data Kamar → Tambah kamar**. Isi detail dan tarif kamar. Buka **Data Penghuni → Tambah penghuni** untuk mencatat identitas dan sewa dalam sekali simpan. Tekan **Ctrl+C** di terminal untuk menghentikan server.

CSS sudah tersedia di repo dan font memakai font sistem. Menjalankan aplikasi cukup dengan server HTTP lokal. Jika memakai ekstensi Live Server yang sudah terpasang, gunakan alamat dan port yang sama setiap kali agar browser membaca kumpulan data yang sama.

## Penyimpanan Data Lokal

Akun, kamar, penghuni, transaksi, dan profil tersimpan di `localStorage` browser. Data tetap ada setelah server dimatikan atau tab ditutup. Gunakan profil browser, hostname, dan port yang sama. Sebagai contoh, `localhost:8080` dan `127.0.0.1:8080` punya penyimpanan terpisah. Menghapus data situs juga menghapus data lokal. Belum ada ekspor cadangan atau unggah foto.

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
   insert into kost_ika_private.admin (user_id)
   values ('UID-PENGELOLA-DARI-SUPABASE'::uuid);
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
- Pengelola masuk dengan username **Admin** atau email akun pengelola. Pelanggan memakai akun sendiri di katalog. Hak pengelola diberikan melalui anggota `kost_ika_private.admin`. Supabase memeriksa peran dan kepemilikan booking pada setiap operasi.
- Bukti transfer disimpan privat. Pemesan dapat mengunggah bukti untuk booking miliknya, sementara pengelola meninjau bukti dari panel Booking.
- Pilih **Riwayat Sewa** dari **Data Penghuni** untuk melihat periode sewa per orang, termasuk penghuni yang sudah check-out. Di **Riwayat & Laporan**, filter bulan dan tahun berlaku untuk rekap, riwayat, dan cetak laporan. Rekap dibuka dengan **Semua bulan** dan **Semua tahun**. Pada tabel riwayat, pilih **Semua status sewa** agar sewa aktif ikut tampil.

---

## Pemetaan Audit 12 User Stories

| Kode | Fitur / User Story | Modul Layanan (`js/services/`) | Modul Tampilan (`js/views/`) |
| :--- | :--- | :--- | :--- |
| **US-01** | Autentikasi Login Admin & Logout | `auth-service.js` | `main.js` |
| **US-02** | Dasbor Status Kamar Kosong dan Terisi (12 Kamar) | `realtime-service.js` | `dasbor-view.js` |
| **US-03** | Manajemen Data Master Kamar & *Generate 12 Kamar Awal* | `kamar-service.js` | `kamar-view.js` |
| **US-04** | Pencatatan Data Identitas Penghuni (NIK 16 digit & WA) | `penghuni-service.js` | `penghuni-view.js` |
| **US-05** | Pencatatan Transaksi & Periode Sewa (Check-In / Perpanjangan) | `transaksi-service.js` | `sewa-modal.js` |
| **US-06** | Notifikasi Indikator Jatuh Tempo Sewa ($\le$ 7 Hari) | `core/utils.js` | `dasbor-view.js` |
| **US-07** | Pencarian Instan & Filter Data Penghuni / Status Kamar | `realtime-service.js` | `penghuni-view.js`, `dasbor-view.js` |
| **US-08** | Pembaruan Status Check-Out Penghuni | `transaksi-service.js` | `sewa-modal.js` |
| **US-09** | Riwayat Riil Penyewaan Kamar | `realtime-service.js` | `laporan-view.js` |
| **US-10** | Rekap Laporan Bulanan Okupansi & Pendapatan | `realtime-service.js` | `laporan-view.js`, `print-profil-view.js` |
| **US-11** | Manajemen Profil Pengelola Kos (`profil_kos/pengaturan_utama`) | `transaksi-service.js` | `print-profil-view.js` |
| **US-12** | Cetak Tanda Terima Sewa / Kwitansi (`window.print()`) | `transaksi-service.js` | `print-profil-view.js` |
