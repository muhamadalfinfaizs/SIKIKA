# PRODUCT REQUIREMENTS DOCUMENT (PRD)

**Nama Proyek:** SIKIKA — Sistem Informasi Manajemen Penyewaan Kamar Kos Berbasis Web (Kost Ika)

**Mitra Pengguna:** Kost Ika (Kapasitas 12 Kamar)

---

## 1. Konteks & Tujuan Proyek (Product Goal)

Membangun aplikasi web *Sistem Informasi Manajemen Penyewaan Kamar Kos* untuk pengelola Kost Ika agar pemantauan ketersediaan 12 kamar, pencatatan data penghuni, pengajuan booking dari katalog kamar, dan kontrol masa tenggat sewa dapat dikelola secara terpusat dan akurat tanpa mengandalkan buku catatan manual atau riwayat chat WhatsApp. Sistem dinyatakan berhasil apabila seluruh status 12 kamar (kosong/dipesan/terisi), data identitas penghuni, serta jadwal jatuh tempo sewa dapat ditampilkan dan diperbarui secara *real-time* melalui dasbor pengelola.

---

## 2. Batasan Sistem (Guardrails)

* **Pemisahan Peran Tegas (Pengelola & Pelanggan):**
  * **Portal Pengelola (`index.html`):** Hanya dapat diakses oleh akun pengelola yang terdaftar di `kost_ika_private.admin` (pada mode Supabase) atau akun pengelola lokal (pada mode `?mode=local`).
  * **Portal Pelanggan (`katalog.html`):** Khusus mode Supabase; pelanggan dapat melihat katalog kamar, mendaftar/masuk dengan username atau email, mengajukan booking, dan mengunggah bukti transfer. Pelanggan tidak dapat mengakses data pengelola maupun identitas penghuni lain.
* **Kapasitas Tetap Maksimal 12 Kamar:** Fokus pada pengelolaan 12 unit kamar Kost Ika (`kamar_01` s.d. `kamar_12`).
* **Tanpa Payment Gateway Otomatis:** Pencatatan pembayaran sewa dan verifikasi transfer booking dilakukan secara manual oleh pengelola (melihat bukti transfer, mengisi nominal, dan mengubah status lunas). Tidak menggunakan Midtrans, Stripe, atau QRIS otomatis.
* **Desain Antarmuka:** Desain minimalis, bersih, responsif (*Precision Metric*), dengan indikator status yang jelas (Hijau = Kosong, Merah = Terisi, Oranye/Kuning = Dipesan / Masa sewa hampir habis).

---

## 3. Spesifikasi Tech Stack

* **Frontend:** HTML5, Tailwind CSS v3.4.17 (build lokal `css/tailwind.css` + `css/styles.css` + `css/booking.css`), dan Vanilla JavaScript (ES6 Modules).
* **Backend / BaaS:** Google/PostgreSQL **Supabase** (`@supabase/supabase-js@2.120.1` lokal di `js/vendor/`).
* **Authentication:** Supabase Auth (login email/password atau username melalui Edge Function `sikika-login`) + mode lokal berbasis `localStorage` dengan verifikasi PBKDF2 SHA-256 (`?mode=local`).
* **Database & Keamanan:** Cloud PostgreSQL dengan Row Level Security (RLS), fungsi RPC transaksional, dan Supabase Realtime (`postgres_changes`).
* **Storage:** Supabase Storage bucket `sikika-foto-kamar` (publik) dan `sikika-bukti-bayar` (privat dengan signed URL).
* **Konfigurasi:** Terpisah di `js/supabase-config.js` (`url` dan `publishableKey`).
* **PDF / Print:** Fitur `window.print()` dengan CSS `@media print` untuk cetak kuitansi dan rekap laporan bulanan.

---

## 4. Skema Basis Data (PostgreSQL Supabase & Mode Lokal)

Skema dikelola melalui berkas migrasi di `supabase/migrations/`:

### A. Skema Privat (`kost_ika_private`)
* `admin` (`singleton`, `user_id` UUID referensi `auth.users`): daftar akun pengelola resmi yang diperiksa fungsi `public.kost_ika_is_admin()`.
* `customer_username` (`user_id`, `username`, `email`): pemetaan username akun pelanggan untuk login melalui Edge Function `sikika-login`.

### B. Tabel `public.kamar` (`kamar_01` s/d `kamar_12`)
* `id` (`text`, PK: `kamar_01` s/d `kamar_12`)
* `nomor_kamar` (`text`, unik case-insensitive)
* `lantai` (`integer`), `tipe` (`text`), `fasilitas` (`text`), `harga_sewa` (`numeric`)
* `status` (`'Kosong' | 'Terisi'`)
* `penghuni_aktif_id` (`text | null`, FK ke `public.penghuni`)
* `tgl_akhir_sewa` (`date | null`)
* `foto_paths` (`text[]`), `foto_ilustrasi` (`boolean`)

### C. Tabel `public.penghuni`
* `id` (`text`, PK UUID), `nama_lengkap` (`text`)
* `nik` (`text`, unik, 16 digit angka)
* `no_whatsapp` (`text`, 10–14 digit angka)
* `asal_kota` (`text`), `kontak_darurat` (`text`)
* `kamar_id` (`text | null`, FK ke `public.kamar`)
* `status_penghuni` (`'Aktif' | 'Nonaktif/Checkout'`)

### D. Tabel `public.transaksi_sewa`
* `id` (`text`, PK UUID), `kamar_id` (`text`), `nomor_kamar` (`text`)
* `penghuni_id` (`text | null`), `nama_penghuni` (`text`)
* `tgl_mulai` (`date`), `tgl_akhir` (`date`), `durasi_bulan` (`integer`)
* `nominal_bayar` (`numeric`), `status_bayar` (`'Lunas' | 'Belum Lunas'`)
* `status_sewa` (`'Berjalan' | 'Selesai'`), `created_at` (`timestamptz`)

### E. Tabel `public.profil_kos` & `public.rekening_kos`
* `profil_kos` (1 baris `id = 'pengaturan_utama'`): `nama_kos`, `nama_pengelola`, `no_whatsapp_pengelola`, `alamat_kos`.
* `rekening_kos` (1 baris `pengaturan_utama = true`): `bank`, `nomor`, `atas_nama` untuk instruksi transfer booking.

### F. Tabel `public.booking_kamar`
* Menyimpan pengajuan booking pelanggan (`customer_id`, `kamar_id`, `nomor_kamar`, `nama`, `whatsapp`, `tgl_mulai`, `tgl_akhir`, `durasi_bulan`, `total`, `status`, `instruksi_bayar`, `bukti_path`, `catatan`, `transaksi_id`, `dibuat`).
* Status alur: `Diajukan` → `Menunggu pembayaran` → `Periksa pembayaran` → `Lunas` → `Check-in` (atau `Ditolak` / `Dibatalkan`).

---

## 5. Daftar Fitur & Fungsi

### KELOMPOK 1: Fitur Utama Sprint 1 (Prioritas: MUST)

#### 1. [US-01] Autentikasi Login Admin
* **Fungsi:** Halaman login pengelola menggunakan username `Admin` atau email beserta kata sandi (Supabase Auth / Edge Function `sikika-login`), atau akun pengelola lokal (`PBKDF2` di mode `?mode=local`).
* **Kriteria Penerimaan (AC):**
  * Menolak akses jika kredensial salah atau akun tidak terdaftar di `kost_ika_private.admin`.
  * Mengarahkan pengelola ke Dasbor setelah otentikasi berhasil.
  * Menyediakan tombol *Keluar* di navigasi dan halaman Profil Kos.

#### 2. [US-02] Dasbor Status Kamar Kosong dan Terisi (12 Kamar)
* **Fungsi:** Menampilkan ringkasan metrik dan visualisasi grid kamar secara *real-time*.
* **Kriteria Penerimaan (AC):**
  * Menampilkan kartu statistik: Total Kamar (12), Terisi, Dipesan (jika ada booking menahan kamar), dan Kosong.
  * Menampilkan kartu kamar dengan indikator status tegas (`Kosong`, `Dipesan`, `Terisi`) beserta nama penghuni dan tanggal akhir sewa.
  * Angka statistik otomatis berubah secara *real-time* saat status kamar diperbarui.

#### 3. [US-03] Manajemen Data Master Kamar
* **Fungsi:** Mengelola data atribut ke-12 kamar kos (Tambah & Edit detail kamar hingga 12 unit, serta unggah hingga 4 foto kamar di mode Supabase).
* **Kriteria Penerimaan (AC):**
  * Form input/edit memuat: Nomor Kamar, Lantai, Tipe Kamar, Fasilitas, Harga Sewa per bulan, dan foto kamar.
  * Validasi menolak duplikasi Nomor Kamar dan membatasi maksimal 12 unit kamar.
  * Perubahan data kamar langsung tersimpan dan tercermin pada dasbor serta katalog pelanggan.

#### 4. [US-04] Pencatatan Data Identitas Penghuni
* **Fungsi:** Pengelolaan data biodata penyewa kos (tambah saat check-in penghuni baru, edit identitas, dan hapus jika sudah nonaktif).
* **Kriteria Penerimaan (AC):**
  * Form memuat: Nama Lengkap, NIK/KTP, Nomor WhatsApp, Asal Kota, dan Kontak Darurat.
  * Normalisasi dan validasi NIK (tepat 16 digit angka; spasi/tanda hubung dibersihkan otomatis) dan Nomor WhatsApp (10–14 digit angka).
  * Data identitas terhubung dengan kamar yang disewa penghuni.

---

### KELOMPOK 2: Fitur Transaksi & Pemantauan Sewa (US-05 s.d. US-08)

#### 5. [US-05] Pencatatan Transaksi & Periode Sewa (Prioritas: MUST)
* **Fungsi:** Mencatat check-in penghuni baru, check-in kembali penghuni lama, atau perpanjangan masa sewa melalui modal transaksi.
* **Kriteria Penerimaan (AC):**
  * Memilih kamar kosong (Check-In) atau kamar terisi (Perpanjang), tanggal mulai, durasi/tanggal akhir, nominal, dan status (`Lunas` / `Belum Lunas`).
  * Sistem menghitung durasi sewa (dalam bulan) secara otomatis.
  * Eksekusi transaksional (`kost_ika_checkin_baru` / `kost_ika_catat_sewa` di Supabase, atau atomik di mode lokal) mengubah status kamar menjadi `"Terisi"`.

#### 6. [US-06] Notifikasi Indikator Jatuh Tempo Sewa (Prioritas: SHOULD)
* **Fungsi:** Memberi peringatan visual untuk kamar yang masa sewanya $\le$ 7 hari atau sudah lewat jatuh tempo.
* **Kriteria Penerimaan (AC):** Panel pengingat jatuh tempo di dasbor, badge angka peringatan di sidebar, dan penanda pada kartu kamar serta tabel penghuni.

#### 7. [US-07] Pencarian dan Filter Data Penghuni (Prioritas: SHOULD)
* **Fungsi:** Search bar instan dan filter status pada halaman Dasbor dan Data Penghuni (`Semua`, `Kosong`, `Dipesan`, `Terisi`, `Segera Jatuh Tempo`, serta filter penghuni aktif/nonaktif).

#### 8. [US-08] Pembaruan Status Check-Out Penghuni (Prioritas: SHOULD)
* **Fungsi:** Mengakhiri masa sewa melalui dialog konfirmasi Check-Out (`kost_ika_checkout`), mengembalikan kamar ke status `"Kosong"`, menandai penghuni `"Nonaktif/Checkout"`, dan menandai transaksi berjalan menjadi `"Selesai"`.

---

### KELOMPOK 3: Fitur Pelengkap & Pelaporan (Prioritas: COULD — US-09 s.d. US-12)

#### 9. [US-09] Riwayat Riil Penyewaan Kamar
* **Fungsi:** Menampilkan log riwayat penyewaan pada halaman *Riwayat & Laporan* (dengan filter kamar dan status sewa) serta modal *Riwayat Sewa* per penghuni.

#### 10. [US-10] Rekap Laporan Bulanan Okupansi & Pendapatan
* **Fungsi:** Ringkasan total pemasukan Lunas, Belum Lunas, okupansi, dan cetak rekap laporan berdasarkan filter Bulan & Tahun.

#### 11. [US-11] Manajemen Profil Pengelola Kos & Rekening
* **Fungsi:** Mengubah identitas kos untuk kop kuitansi/laporan dan menyimpan data rekening bank pengelola untuk transaksi booking.

#### 12. [US-12] Cetak Tanda Terima Sewa (Kwitansi / PDF)
* **Fungsi:** Pratinjau dan cetak kwitansi (`window.print()`) pada transaksi sewa aktif maupun riwayat transaksi.

---

### KELOMPOK 4: Ekspansi Portal Pelanggan & Alur Booking (Mode Supabase)

* **Katalog Publik & Akun Pelanggan (`katalog.html`):** Menampilkan daftar kamar, foto, fasilitas, ketersediaan, serta pendaftaran/login pelanggan menggunakan username atau email.
* **Pengajuan & Pembayaran Booking:** Pelanggan mengajukan booking pada kamar yang tersedia, melihat rekening tujuan setelah booking diterima pengelola, dan mengunggah bukti pembayaran (JPG/PNG/WebP/PDF) ke bucket privat.
* **Panel Booking Pengelola (`index.html`):** Pengelola meninjau pengajuan, menerima/menolak booking, meminta unggah ulang bukti, memverifikasi pembayaran menjadi `Lunas`, serta mencatat check-in dari booking (termasuk validasi NIK 16 digit, asal kota, dan kontak darurat).

---

## 6. Struktur Navigasi Halaman

1. **Portal Pengelola (`index.html`) — Sidebar 6 Menu:**
   1. **Dasbor** (US-02 & US-06)
   2. **Data Kamar** (US-03 & manajemen foto kamar)
   3. **Data Penghuni** (US-04, US-05, US-07, & riwayat sewa per penghuni)
   4. **Booking** (Manajemen pengajuan booking, verifikasi bukti bayar, & check-in booking — khusus mode Supabase)
   5. **Riwayat & Laporan** (US-09, US-10, & US-12)
   6. **Profil Kos** (US-11, pengaturan rekening pembayaran, & Logout US-01)
2. **Portal Pelanggan (`katalog.html`):**
   * Katalog Kamar, Dialog Akun Pelanggan, Pengajuan Booking, & Booking Saya.
