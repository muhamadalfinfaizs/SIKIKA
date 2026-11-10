Dokumen **Product Requirements Document (PRD)** berikut dirancang khusus dengan instruksi teknis yang tegas agar dapat langsung Anda salin (*copy-paste*) ke AI Agent (*Antigravity*). Struktur ini memastikan AI memahami batasan proyek secara presisi tanpa menambahkan fitur di luar lingkup tugas.

---

# PRODUCT REQUIREMENTS DOCUMENT (PRD)

**Nama Proyek:** Sistem Informasi Manajemen Penyewaan Kamar Kos Berbasis Web (Kost Ika)

**Mitra Pengguna:** Kost Ika (Kapasitas 12 Kamar)

**Target Eksekutor:** AI Coding Agent

---

## 1. Konteks & Tujuan Proyek (Product Goal)

Membangun aplikasi web *Sistem Informasi Manajemen Penyewaan Kamar Kos* untuk pengelola Kost Ika agar pemantauan ketersediaan 12 kamar, pencatatan data penghuni, dan kontrol masa tenggat sewa dapat dikelola secara terpusat dan akurat tanpa mengandalkan buku catatan manual atau riwayat chat WhatsApp. Sistem dinyatakan berhasil apabila seluruh status 12 kamar (kosong/terisi), data identitas penghuni, serta jadwal jatuh tempo sewa dapat ditampilkan dan diperbarui secara *real-time* melalui dasbor pengelola.

---

## 2. Batasan Sistem (Strict Guardrails — JANGAN DILANGGAR OLEH AI)

AI Agent **DILARANG** membuat fitur di luar daftar di bawah ini agar aplikasi tidak *over-engineered*:

* **Hanya 1 Role Pengguna (Single Role):** Hanya ada **Admin / Pengelola Kos**. JANGAN buat halaman registrasi publik, JANGAN buat halaman login untuk penghuni kos.


* **Kapasitas Tetap 12 Kamar:** Fokus pada pengelolaan 12 unit kamar Kost Ika.


* **Tanpa Payment Gateway:** Pencatatan pembayaran dilakukan secara manual oleh admin (input nominal & status lunas). JANGAN integrasikan Midtrans, Stripe, atau QRIS otomatis.


* **Tanpa Sistem Booking Publik:** Tidak ada halaman *landing page* pemesanan kamar untuk umum. Aplikasi langsung mengarah ke halaman Login Admin.


* **Desain Antarmuka:** Gunakan desain minimalis, bersih, responsif, dengan indikator warna yang jelas (Hijau = Kosong, Merah = Terisi, Kuning/Oranye = Masa sewa hampir habis).



---

## 3. Spesifikasi Tech Stack

* **Frontend:** HTML5, Tailwind CSS (via CDN atau CLI), dan Vanilla JavaScript (ES6 Modules) *atau* React (Vite) + Tailwind CSS.
* **Backend / BaaS:** Google Firebase (Serverless).
* **Authentication:** Firebase Authentication (Metode *Email/Password* khusus Admin).


* **Database:** Cloud Firestore (NoSQL *real-time database*).
* **PDF / Print:** Fitur `window.print()` dengan CSS `@media print` untuk cetak kuitansi/laporan.





---

## 4. Skema Basis Data (Cloud Firestore Collections)

AI Agent wajib menggunakan struktur *collection* berikut:

### A. Collection: `kamar` (Wajib memiliki *seeder* awal 12 kamar: Kamar 01 s.d. Kamar 12)



* `id` (string, doc ID: `kamar_01` s/d `kamar_12`)
* `nomor_kamar` (string, contoh: `"Kamar 01"`)


* `lantai` (number, contoh: `1` atau `2`)


* `tipe` (string, contoh: `"Standar"` atau `"Kamar Mandi Dalam"`)


* `fasilitas` (string, contoh: `"Kasur, Lemari, WiFi"`)


* `harga_sewa` (number, contoh: `750000`)


* `status` (string enum: `"Kosong"` | `"Terisi"`)


* `penghuni_aktif_id` (string | null, mereferensikan ID dokumen `penghuni` jika kamar terisi)


* `penghuni_aktif_nama` (string | null, untuk mempermudah render di kartu dasbor)


* `tgl_akhir_sewa` (string ISO date `YYYY-MM-DD` | null)



### B. Collection: `penghuni`



* `id` (string, auto-generated)
* `nama_lengkap` (string)


* `nik` (string, validasi 16 digit angka)


* `no_whatsapp` (string, validasi angka 10–14 digit)


* `asal_kota` (string)


* `kontak_darurat` (string)


* `kamar_id` (string | null, kamar yang sedang ditempati)


* `status_penghuni` (string enum: `"Aktif"` | `"Nonaktif/Checkout"`)



### C. Collection: `transaksi_sewa`



* `id` (string, auto-generated)
* `kamar_id` (string)


* `nomor_kamar` (string)


* `penghuni_id` (string)


* `nama_penghuni` (string)


* `tgl_mulai` (string `YYYY-MM-DD`)


* `tgl_akhir` (string `YYYY-MM-DD`)


* `durasi_bulan` (number, dihitung otomatis dari selisih tanggal)


* `nominal_bayar` (number)


* `status_bayar` (string enum: `"Lunas"` | `"Belum Lunas"`)


* `status_sewa` (string enum: `"Berjalan"` | `"Selesai"`)


* `created_at` (timestamp)

### D. Collection: `profil_kos` (Hanya 1 dokumen: `pengaturan_utama`)



* `nama_kos` (string, default: `"Kost Ika"`)


* `nama_pengelola` (string, default: `"Ibu Ika"`)


* `no_whatsapp_pengelola` (string)


* `alamat_kos` (string)

---

## 5. Daftar Fitur & Fungsi (12 User Stories — Wajib Sesuai Tanpa Kurang/Lebih)

Aplikasi dibagi menjadi tepat **12 fitur** berdasarkan *Product Backlog*:

### KELOMPOK 1: Fitur Utama Sprint 1 (Prioritas: MUST)

#### 1. [US-01] Autentikasi Login Admin



* **Fungsi:** Halaman login menggunakan Email dan Password via Firebase Auth.


* **Kriteria Penerimaan (AC):**
* Form menampilkan input Email/Username dan Password.


* Menolak akses dan menampilkan pesan error jika kredensial salah.


* Mengarahkan admin ke Dasbor Utama setelah berhasil login.


* Menyediakan tombol *Logout* di navigasi yang menghapus sesi login.





#### 2. [US-02] Dasbor Status Kamar Kosong dan Terisi (12 Kamar)



* **Fungsi:** Menampilkan ringkasan metrik dan visualisasi grid 12 kamar secara *real-time*.


* **Kriteria Penerimaan (AC):**
* Menampilkan 3 kartu statistik di bagian atas: **Total Kamar (12)**, **Jumlah Kamar Terisi**, dan **Jumlah Kamar Kosong**.


* Menampilkan grid 12 kartu kamar (`Kamar 01` s.d. `Kamar 12`) dengan indikator warna tegas: **Hijau** jika Kosong, **Merah** jika Terisi.


* Setiap kartu kamar menampilkan: Nomor Kamar, Tipe Kamar, Harga Sewa, dan Nama Penghuni beserta Tanggal Akhir Sewa (jika sedang terisi).


* Angka statistik otomatis berubah secara *real-time* saat status kamar diperbarui.





#### 3. [US-03] Manajemen Data Master Kamar



* **Fungsi:** Mengelola data atribut ke-12 kamar kos (Tambah/Inisialisasi 12 kamar & Edit detail kamar).


* **Kriteria Penerimaan (AC):**
* Form input/edit memuat: Nomor Kamar, Lantai, Tipe Kamar, Fasilitas, dan Harga Sewa per bulan.


* Validasi sistem menolak penyimpanan jika ada duplikasi Nomor Kamar.


* Admin dapat mengedit fasilitas atau harga sewa kapan saja dan perubahan langsung tampil di tabel kamar serta dasbor.


* Sediakan tombol *"Generate 12 Kamar Awal"* jika koleksi `kamar` di Firestore masih kosong agar admin tidak perlu mengetik 12 kamar satu per satu dari nol.





#### 4. [US-04] Pencatatan Data Identitas Penghuni



* **Fungsi:** CRUD data biodata penyewa kos.


* **Kriteria Penerimaan (AC):**
* Form input memuat: Nama Lengkap, NIK/KTP, Nomor WhatsApp, Asal Kota, dan Kontak Darurat.


* Validasi format Nomor WhatsApp (hanya angka) dan panjang digit NIK (16 digit).


* Data identitas dapat dihubungkan dengan kamar yang disewa.


* Admin dapat mengedit kontak penghuni jika penghuni berganti nomor HP.





---

### KELOMPOK 2: Fitur Transaksi & Pemantauan Sewa (US-05 s.d. US-08)

#### 5. [US-05] Pencatatan Transaksi & Periode Sewa (Prioritas: MUST)



* **Fungsi:** Mencatat mulainya sewa kamar oleh penghuni (Check-In / Perpanjangan).


* **Kriteria Penerimaan (AC):**
* Form memilih: Kamar (hanya menampilkan kamar Kosong untuk Check-In baru, atau kamar Terisi untuk perpanjangan), Nama Penghuni, Tanggal Mulai Sewa, dan Tanggal Akhir Sewa.


* Sistem otomatis menghitung durasi sewa (dalam bulan).


* Input nominal pembayaran dan pilihan status (`Lunas` / `Belum Lunas`).


* Begitu disimpan, status dokumen kamar terkait di koleksi `kamar` **otomatis berubah menjadi `"Terisi"**` beserta nama penghuni dan tanggal akhir sewanya.





#### 6. [US-06] Notifikasi Indikator Jatuh Tempo Sewa (Prioritas: SHOULD)



* **Fungsi:** Memberi peringatan visual untuk kamar yang masa sewanya akan segera berakhir atau sudah lewat.


* **Kriteria Penerimaan (AC):**
* Sistem menghitung selisih hari antara tanggal hari ini dengan `tgl_akhir_sewa` pada kamar yang terisi.


* Jika sisa masa sewa **$\le$ 7 hari** (atau sudah melewati jatuh tempo), tampilkan *badge* peringatan berwarna kuning/oranye menyala pada dasbor dan daftar pengingat jatuh tempo.





#### 7. [US-07] Pencarian dan Filter Data Penghuni (Prioritas: SHOULD)



* **Fungsi:** Memudahkan pencarian data penghuni dan penyaringan status kamar.


* **Kriteria Penerimaan (AC):**
* Tersedia *search bar* instan berdasarkan Nama Penghuni atau Nomor Kamar.


* Tersedia *dropdown filter* berdasarkan status kamar (`Semua`, `Kosong`, `Terisi`, `Segera Jatuh Tempo`).





#### 8. [US-08] Pembaruan Status Check-Out Penghuni (Prioritas: SHOULD)



* **Fungsi:** Mengakhiri masa sewa ketika penghuni keluar dari kos.


* **Kriteria Penerimaan (AC):**
* Tombol **"Check-Out / Selesai Sewa"** pada kamar yang sedang terisi.


* Saat diklik dan dikonfirmasi, status kamar otomatis kembali menjadi **`"Kosong"`**, field `penghuni_aktif_id` dikosongkan, status penghuni menjadi `"Nonaktif/Checkout"`, dan transaksi sewa ditandai `"Selesai"`.





---

### KELOMPOK 3: Fitur Pelengkap & Pelaporan (Prioritas: COULD — US-09 s.d. US-12)

#### 9. [US-09] Riwayat Riil Penyewaan Kamar



* **Fungsi:** Menampilkan tabel log riwayat siapa saja yang pernah menyewa di suatu kamar pada masa lalu.


* **Kriteria Penerimaan (AC):** Menampilkan daftar transaksi sewa terdahulu lengkap dengan Nomor Kamar, Nama Penghuni, Periode Mulai–Akhir, dan Nominal.



#### 10. [US-10] Rekap Laporan Bulanan Okupansi & Pendapatan



* **Fungsi:** Menampilkan ringkasan total pemasukan sewa per bulan dan persentase keterisian kamar.


* **Kriteria Penerimaan (AC):** Filter berdasarkan Bulan & Tahun yang menampilkan tabel transaksi bulan tersebut beserta total uang masuk.



#### 11. [US-11] Manajemen Profil Pengelola Kos



* **Fungsi:** Mengubah informasi dasar kos (Nama Kos, Nama Pengelola, Nomor WhatsApp Pengelola, Alamat) yang akan ditampilkan di kop nota/kuitansi.



#### 12. [US-12] Cetak Tanda Terima Sewa (Invoice / PDF)



* **Fungsi:** Mencetak bukti pembayaran sewa untuk penghuni.


* **Kriteria Penerimaan (AC):** Tombol **"Cetak Kwitansi"** pada tiap baris transaksi sewa yang membuka tampilan siap cetak (`window.print()`) berisi Kop Kost Ika, Nama Penghuni, Nomor Kamar, Periode Sewa, Nominal Bayar, dan Status Lunas.



---

## 6. Struktur Navigasi Halaman (Single Page Application / Sidebar Layout)

Buat antarmuka dengan *Sidebar Navigation* di sebelah kiri yang memuat tepat 6 menu:

1. **Dasbor Utama** (Mencakup US-02 & bagian peringatan US-06)


2. **Data Kamar (12 Unit)** (Mencakup US-03)


3. **Data Penghuni** (Mencakup US-04 & fitur filter/cari US-07)


4. **Transaksi & Masa Sewa** (Mencakup US-05, aksi Check-Out US-08, & Cetak Kwitansi US-12)


5. **Riwayat & Laporan** (Mencakup US-09 & US-10)


6. **Profil Kos & Logout** (Mencakup US-11 & fungsi Logout US-01)



---

### Tips Cara Memberikan Prompt Ini ke AI Agent (Antigravity):

Saat Anda menempelkan PRD di atas ke AI Agent, tambahkan kalimat perintah penutup ini di paling bawah:

> *"Tolong bangun proyek web ini secara bertahap sesuai PRD di atas. Gunakan HTML, Tailwind CSS, dan JavaScript modular dengan Firebase v10+ (Auth & Firestore). Buat file konfigurasi `firebase-config.js` terpisah agar saya tinggal memasukkan API Key Firebase saya sendiri."*