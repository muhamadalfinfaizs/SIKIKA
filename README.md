# Sistem Informasi Manajemen Penyewaan Kamar Kos (Kost Ika)

Aplikasi web manajemen penyewaan 12 unit kamar kos untuk **Kost Ika** sesuai spesifikasi **Product Requirements Document (PRD)**. Seluruh kode diorganisasikan secara modular dengan batas ketat **< 500 baris per file** agar mudah diaudit.

---

## Struktur Direktori & Indeks Audit

```text
Project-Kost ika/
├── index.html                        # Kerangka utama SPA (Login, Sidebar 6 Menu, Modal, Print Area)
├── PRD.MD                            # Dokumen kebutuhan produk (PRD)
├── README.md                         # Dokumentasi arsitektur & panduan penggunaan
├── css/
│   └── styles.css                    # Desain minimalis, indikator warna kamar, & aturan @media print
└── js/
    ├── firebase-config.js            # Konfigurasi Firebase terpisah (tempat memasukkan API Key)
    ├── main.js                       # Entry point aplikasi, bootstrapper, & pengikat event DOM
    ├── core/
    │   ├── state.js                  # State reaktif terpusat & metadata navigasi 6 menu
    │   ├── ui.js                     # Komponen UI umum (Toast, Modal Dialog, Switch Menu)
    │   ├── utils.js                  # Format Rupiah/tanggal, kalkulasi durasi/jatuh tempo, & validasi
    │   └── events.js                 # Pengikat event DOM (submit form, filter, & delegasi klik)
    ├── services/
    │   ├── firebase-client.js        # Inisialisasi Firebase v10+ SDK & Local Realtime Engine
    │   ├── seed-data.js              # Template 12 kamar awal & data sampel awal mode lokal
    │   ├── auth-service.js           # [US-01] Layanan Login Email/Password, Sesi, & Logout Admin
    │   ├── realtime-service.js       # Listener real-time (onSnapshot) ke 4 koleksi Firestore
    │   ├── kamar-service.js          # [US-03] CRUD Master Kamar & Seeder 12 Kamar Awal
    │   ├── penghuni-service.js       # [US-04] CRUD Identitas Penghuni (Validasi NIK 16 & WA 10-14 digit)
    │   └── transaksi-service.js      # [US-05, US-08, US-11] Transaksi Sewa, Check-Out, & Profil Kos
    └── views/
        ├── dasbor-view.js            # [US-02, US-06] Render Dasbor 12 Kamar & Pengingat Jatuh Tempo
        ├── kamar-view.js             # [US-03] Render Tabel & Form Master 12 Kamar
        ├── penghuni-view.js          # [US-04, US-07] Render Tabel, Form, & Filter/Cari Penghuni
        ├── transaksi-view.js         # [US-05, US-08] Render Form Sewa, Tabel Aktif, & Modal Check-Out
        ├── laporan-view.js           # [US-09, US-10] Render Laporan Bulanan & Log Riwayat Sewa
        └── print-profil-view.js      # [US-11, US-12] Render Profil Kos, Cetak Kwitansi & Laporan
```

---

## Cara Menjalankan Aplikasi

Karena aplikasi menggunakan **JavaScript ES6 Modules (`type="module"`)**, jalankan melalui local HTTP server:

1. **Menggunakan VS Code Live Server**:
   Klik kanan pada `index.html` lalu pilih **Open with Live Server**.
2. **Menggunakan Node.js (`npx serve`) atau Python**:
   ```bash
   npx serve .
   # atau
   python -m http.server 8080
   ```
   Lalu buka `http://localhost:8080` di browser.

---

## Konfigurasi Firebase (`js/firebase-config.js`)

1. Buka file `js/firebase-config.js`.
2. Ganti nilai objek `firebaseConfig` dengan kredensial Web App dari **Firebase Console** Anda (aktifkan **Authentication -> Email/Password** dan **Cloud Firestore**).
3. Apabila `apiKey` masih bernilai placeholder (`"GANTI_DENGAN_API_KEY_ANDA"`), aplikasi secara otomatis berjalan menggunakan **Mode Penyimpanan Lokal (Local Realtime Store)** dengan skema koleksi yang identik (`kamar`, `penghuni`, `transaksi_sewa`, `profil_kos`).
   - **Email Admin Default (Mode Lokal):** `admin@kostika.com`
   - **Password Default (Mode Lokal):** `admin123`

---

## Pemetaan Audit 12 User Stories

| Kode | Fitur / User Story | Modul Layanan (`js/services/`) | Modul Tampilan (`js/views/`) |
| :--- | :--- | :--- | :--- |
| **US-01** | Autentikasi Login Admin & Logout | `auth-service.js` | `main.js` |
| **US-02** | Dasbor Status Kamar Kosong dan Terisi (12 Kamar) | `realtime-service.js` | `dasbor-view.js` |
| **US-03** | Manajemen Data Master Kamar & *Generate 12 Kamar Awal* | `kamar-service.js` | `kamar-view.js` |
| **US-04** | Pencatatan Data Identitas Penghuni (NIK 16 digit & WA) | `penghuni-service.js` | `penghuni-view.js` |
| **US-05** | Pencatatan Transaksi & Periode Sewa (Check-In / Perpanjangan) | `transaksi-service.js` | `transaksi-view.js` |
| **US-06** | Notifikasi Indikator Jatuh Tempo Sewa ($\le$ 7 Hari) | `core/utils.js` | `dasbor-view.js` |
| **US-07** | Pencarian Instan & Filter Data Penghuni / Status Kamar | `realtime-service.js` | `penghuni-view.js`, `dasbor-view.js` |
| **US-08** | Pembaruan Status Check-Out Penghuni | `transaksi-service.js` | `transaksi-view.js` |
| **US-09** | Riwayat Riil Penyewaan Kamar | `realtime-service.js` | `laporan-view.js` |
| **US-10** | Rekap Laporan Bulanan Okupansi & Pendapatan | `realtime-service.js` | `laporan-view.js`, `print-profil-view.js` |
| **US-11** | Manajemen Profil Pengelola Kos (`profil_kos/pengaturan_utama`) | `transaksi-service.js` | `print-profil-view.js` |
| **US-12** | Cetak Tanda Terima Sewa / Kwitansi (`window.print()`) | `transaksi-service.js` | `print-profil-view.js` |
