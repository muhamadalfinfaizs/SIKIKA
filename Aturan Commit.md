# Aturan Commit & Branch — Sistem Informasi Manajemen Kost Ika (Web)

Dokumen standar operasional repositori Git proyek web **Sistem Informasi Manajemen Penyewaan Kamar Kos (Kost Ika)**.  
Dibuat: **2026-11-10** | Terakhir Diperbarui: **2026-11-10**  
Berlaku untuk seluruh modul aplikasi (`index.html`, `css/`, `js/core/`, `js/services/`, `js/views/`) dan dokumentasi proyek (`PRD.MD`, `README.md`).

Tujuan utama:
1. **Riwayat Terang & Jelas**: Setiap commit menceritakan perubahan spesifik (fitur User Story, pembaruan UI/UX, atau perbaikan skema data) yang mudah dilacak.
2. **Granularitas Aman (Mudah di-Revert)**: Kesalahan pada satu komponen tampilan (`views/`) atau layanan (`services/`) dapat di-revert tanpa merusak modul lain.
3. **Kepatuhan Audit Kode (< 500 Baris/File)**: Menjaga setiap berkas tetap ramping, modular, dan bebas dari file sampah, *node_modules*, atau kredensial rahasia.

---

## 0. Apa yang MASUK Git vs Tidak Masuk Git

Pahami prinsip dasarnya: **Git menyimpan riwayat penuh setiap revisi berkas**. Repositori web ini wajib tetap bersih dan hanya melacak kode sumber modular serta dokumentasi resmi sesuai [`.gitignore`](.gitignore).

| Kategori | Masuk Git (Tracked) | TIDAK Masuk Git (Ignored di `.gitignore`) |
|---|---|---|
| **Antarmuka & Markup** | `index.html`, stylesheet `css/styles.css`, aset SVG/ikon statis resmi | File hasil *export* mentah sementara (`*.tmp`, `*.bak`), tangkapan layar debug lokal |
| **Logika & Modul JS** | Modul ES6 di `js/main.js`, `js/core/*.js`, `js/services/*.js`, `js/views/*.js` | Folder `node_modules/`, bundle build sementara (`dist/`, `build/`, `.cache/`) |
| **Konfigurasi Backend** | Template konfigurasi `js/firebase-config.js` (tanpa kunci rahasia privat/service account) | Berkas `.env`, `.env.local`, `secrets.json`, `firebase-debug.log`, `firestore-debug.log` |
| **Dokumentasi & Standar** | `PRD.MD`, `README.md`, `Aturan Commit.md` | Catatan coretan pribadi atau log pengujian sementara (`*.log`) |
| **Sistem & Editor** | Konfigurasi lintas tim (bila diperlukan) | Metadata OS (`Thumbs.db`, `.DS_Store`, `Desktop.ini`) dan folder IDE (`.vscode/`, `.idea/`) |

> **Aturan Batas Baris Kode**: Setiap berkas kode sumber yang di-commit **WAJIB memiliki $\le$ 500 baris** agar mudah diaudit. Jika sebuah berkas mendekati 500 baris, pecah terlebih dahulu ke sub-modul yang sesuai sebelum melakukan `git add`.

---

## 1. Format Pesan Commit

Gunakan format terstruktur agar riwayat commit informatif saat diperiksa dengan `git log --oneline`:

```text
[<Scope>][<Sub-Scope>] <Ringkasan ringkas dalam kalimat aktif/perintah, <= 72 karakter>

- <poin 1: rincian berkas/modul yang diubah beserta jumlah baris atau komponen terkait>
- <poin 2: keputusan desain UI/UX, validasi bisnis, atau skema koleksi Firestore>
- <poin 3: status verifikasi — DRAFT / REVIEW / LOLOS AUDIT / DIUJI BROWSER>
- <poin 4 (opsional): catatan teknis untuk pengembangan berikutnya>
```

### Konvensi Scope Proyek Web:
- **Antarmuka & Desain Visual**: `[UI]`, `[UI][Stitch]`, `[UI][Print]`, `[UI][Responsive]`
  - Contoh: `[UI][Stitch] Redesain tata letak dasbor dan tabel agar compact dan premium`
- **Fitur Berdasarkan User Story PRD**: `[Feature][US-01]` s.d. `[Feature][US-12]`
  - Contoh: `[Feature][US-05] Tambahkan kalkulasi otomatis durasi bulan dan nominal sewa`
- **Lapisan Data & Layanan Backend**: `[Service][Firestore]`, `[Service][Auth]`, `[Service][Seed]`
  - Contoh: `[Service][Firestore] Implementasikan sinkronisasi real-time 4 koleksi utama`
- **Arsitektur Inti & Refactoring**: `[Core]`, `[Refactor][Audit]`
  - Contoh: `[Refactor][Audit] Pecah monolit JS menjadi arsitektur modular di bawah 500 baris`
- **Dokumentasi & Standar Repo**: `[Docs]`, `[SOP]`
  - Contoh: `[SOP] Tambahkan pedoman Aturan Commit dan konfigurasi .gitignore`

### Contoh Commit yang Baik:

```text
[UI][Stitch] Redesain antarmuka aplikasi dengan gaya minimalis compact premium

- Perbarui index.html dan css/styles.css mengacu pada sistem desain Stitch MCP
- Rapikan jarak antar-kolom form, kepadatan tabel, dan proporsi grid 12 kartu kamar
- Pertahankan indikator semantik tegas (Hijau = Kosong, Merah = Terisi, Oranye = Jatuh Tempo)
- Status: Lolos audit <= 500 baris/file & validasi sintaks seluruh modul ES6
```

```text
[Feature][US-08] Terapkan alur Check-Out kamar otomatis beserta modal konfirmasi

- Perbarui transaksi-service.js dan transaksi-view.js untuk mereset kamar ke status Kosong
- Kosongkan referensi penghuni_aktif_id dan tandai transaksi berjalan menjadi Selesai
- Status: Lolos uji alur Check-In -> Check-Out pada Local Realtime Store
```

### Judul yang DILARANG (Hindari):
- `update`, `perbaikan ui`, `fix bug`, `commit awal`, `done`, `wip`, `rapihin tabel`
*(Judul seperti ini membuat riwayat perubahan fitur atau desain tidak dapat ditelusuri maupun di-revert secara presisi).*

---

## 2. Kapan Harus Commit (Granularitas)

**Aturan Emas**: **1 Commit = 1 Unit Kerja Logis** yang dapat di-revert secara independen tanpa merusak fitur lain.

1. **Komit per Fitur / Komponen Tuntas**:
   - Jangan menumpuk perubahan skema database, perombakan desain CSS, dan dokumentasi dalam satu commit tanpa penjelasan.
   - Selesaikan satu unit pekerjaan (misalnya baseline arsitektur modular, pembuatan SOP Git, atau redesain UI), pastikan bebas error, lalu commit.
2. **Pisahkan Perubahan Layanan Data (`services/`) dan Tampilan (`views/`) bila Berskala Besar**:
   - Jika mengubah logika transaksi Firestore sekaligus merombak struktur HTML/CSS secara besar-besaran, pisahkan menjadi dua commit berurutan agar mudah diisolasi jika terjadi regresi tampilan.
3. **Checkpoint Restrukturisasi / Audit**:
   - Setiap kali melakukan pemecahan berkas demi menjaga batas $\le 500$ baris per file, buat commit khusus dengan scope `[Refactor][Audit]`.

---

## 3. Aturan Branch & Tata Kelola Git

**Seluruh pekerjaan wajib dilakukan langsung di `master`.**

1. **Default wajib di `master`**:
   - Pengembangan fitur (`US-01` s.d. `US-12`), redesain antarmuka (`Stitch MCP`), refactoring modular, dan pembaruan dokumentasi dikerjakan langsung di branch `master`.
2. **Pengecualian hanya atas permintaan eksplisit pengguna**:
   - Jangan membuat branch baru (`dev`, `feature/*`, `redesign/*`, dll.) atas inisiatif agen sendiri tanpa instruksi langsung dari pengguna.
3. **Periksa keadaan sebelum bekerja**:
   - Selalu jalankan `git status` sebelum mengedit atau melakukan commit untuk memastikan *working tree* bersih dan terkendali.
4. **Remote**:
   - Commit lokal tidak otomatis mengizinkan `git push` ke remote (`origin/master`) kecuali diminta secara eksplisit oleh pengguna.

---

## 4. Checklist Wajib Sebelum Melakukan `git commit`

Sebelum menjalankan perintah `git commit`, pastikan 5 poin verifikasi berikut terpenuhi:

- [ ] **Pemeriksaan Status (`git status --short`)**:
      Pastikan hanya berkas yang relevan dengan unit kerja saat ini yang masuk ke *staging area*.
- [ ] **Audit Batas Baris ($\le$ 500 Baris per File)**:
      Pastikan tidak ada satu pun berkas di repositori yang melebihi 500 baris.
- [ ] **Validasi Sintaks & Integritas DOM**:
      Seluruh file `.js` lolos pemeriksaan `node --check` dan seluruh `id` elemen yang direferensikan di JavaScript tersedia di `index.html`.
- [ ] **Kepatuhan Guardrails PRD**:
      Pastikan tidak ada fitur terlarang yang masuk (tetap 1 Role Admin, kapasitas 12 kamar, tanpa payment gateway otomatis, tanpa halaman booking publik, dan tanpa dekorasi emoji berlebihan).
- [ ] **Format Pesan Standar**:
      Judul commit menggunakan `[<Scope>]` yang jelas ($\le 72$ karakter) diikuti rincian berpoin.

---

## 5. Referensi Perintah Cepat

```bash
# 1. Cek status working tree
git status --short

# 2. Stage berkas spesifik secara terarah
git add index.html css/styles.css js/views/

# 3. Lakukan commit dengan pesan terstruktur multi-paragraf
git commit -m "[UI][Stitch] Redesain tata letak dasbor dan form menjadi compact premium" \
           -m "- Rapikan struktur kolom form dan kepadatan tabel pada seluruh 6 menu" \
           -m "- Seluruh berkas terverifikasi <= 500 baris dan bebas error sintaks" \
           -m "- Status: LOLOS AUDIT"

# 4. Melihat riwayat commit secara ringkas
git log --oneline -n 10

# 5. Memeriksa detail perubahan terakhir
git show --stat
```
