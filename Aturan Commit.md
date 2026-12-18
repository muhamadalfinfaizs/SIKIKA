# Aturan Commit & Branch — Sistem Informasi Manajemen Kost Ika (SIKIKA)

Dokumen standar operasional repositori Git proyek web **Sistem Informasi Manajemen Penyewaan Kamar Kos (Kost Ika)**.  
Dibuat: **2026-11-10** | Terakhir Diperbarui: **2026-12-18**  
Berlaku untuk seluruh modul aplikasi (`index.html`, `katalog.html`, `css/`, `js/`, `supabase/`) dan dokumentasi proyek (`PRD.MD`, `README.md`, `Run.md`, `Aturan Commit.md`).

Tujuan utama:
1. **Riwayat Terang & Jelas**: Setiap commit menceritakan perubahan spesifik (fitur User Story, pembaruan UI/UX, perbaikan bug, atau pembaruan skema SQL) yang mudah dilacak.
2. **Granularitas Aman (Mudah di-Revert)**: Kesalahan pada satu komponen tampilan (`views/`), layanan (`services/`), atau migrasi dapat di-revert tanpa merusak modul lain.
3. **Kepatuhan Audit Kode (< 500 Baris/File)**: Menjaga setiap berkas tetap ramping, modular, dan bebas dari file sampah, *node_modules*, atau kredensial rahasia.

---

## 0. Apa yang MASUK Git vs Tidak Masuk Git

Pahami prinsip dasarnya: **Git menyimpan riwayat penuh setiap revisi berkas**. Repositori web ini wajib tetap bersih dan hanya melacak kode sumber modular, migrasi SQL, serta dokumentasi resmi sesuai [`.gitignore`](.gitignore) dan [`supabase/.gitignore`](supabase/.gitignore).

| Kategori | Masuk Git (Tracked) | TIDAK Masuk Git (Ignored di `.gitignore`) |
|---|---|---|
| **Antarmuka & Markup** | `index.html`, `katalog.html`, `css/styles.css`, `css/booking.css`, `css/tailwind.css`, `css/tailwind.input.css`, `tailwind.config.cjs` | File hasil *export* mentah sementara (`*.tmp`, `*.bak`), tangkapan layar debug lokal |
| **Logika & Modul JS** | Modul ES6 di `js/bootstrap.js`, `js/main.js`, `js/customer.js`, `js/core/*.js`, `js/services/*.js`, `js/views/*.js`, SDK resmi di `js/vendor/` | Folder `node_modules/`, bundle build sementara (`dist/`, `build/`, `.cache/`) |
| **Konfigurasi & Migrasi Supabase** | `js/supabase-config.js` (URL & publishable key publik), `supabase/migrations/*.sql`, `supabase/functions/`, `supabase/config.jsonc` | Berkas `.env`, `.env.*`, `secrets.json`, `supabase/.temp/`, `supabase/.branches/`, service-role key, atau password database |
| **Dokumentasi & Standar** | `PRD.MD`, `README.md`, `Run.md`, `Aturan Commit.md`, `supabase/README.md` | Catatan coretan pribadi atau log pengujian sementara (`*.log`) |
| **Sistem & Editor** | Konfigurasi lintas tim (bila diperlukan) | Metadata OS (`Thumbs.db`, `.DS_Store`, `Desktop.ini`) dan folder IDE (`.vscode/`, `.idea/`) |

> **Aturan Batas Baris Kode**: Setiap berkas kode sumber buatan tim yang di-commit **WAJIB memiliki $\le$ 500 baris** agar mudah diaudit (tidak termasuk pustaka pihak ketiga di `js/vendor/` atau CSS hasil kompilasi `css/tailwind.css`). Jika sebuah berkas mendekati 500 baris, pecah terlebih dahulu ke sub-modul yang sesuai sebelum melakukan `git add`.

---

## 1. Format Pesan Commit

Gunakan format terstruktur agar riwayat commit informatif saat diperiksa dengan `git log --oneline`:

```text
[<Scope>][<Sub-Scope>] <Ringkasan ringkas dalam kalimat aktif/perintah, <= 72 karakter>

- <poin 1: rincian berkas/modul yang diubah beserta komponen terkait>
- <poin 2: keputusan desain UI/UX, validasi bisnis, atau skema PostgreSQL/RLS>
- <poin 3: status verifikasi — DRAFT / REVIEW / LOLOS AUDIT / DIUJI BROWSER>
- <poin 4 (opsional): catatan teknis untuk pengembangan berikutnya>
```

### Konvensi Scope Proyek Web:
- **Antarmuka & Desain Visual**: `[UI]`, `[UI][Stitch]`, `[UI][Print]`, `[UI][Responsive]`, `[UI][Katalog]`, `[UI][Booking]`, `[UI][Riwayat]`
  - Contoh: `[UI][Booking] Buka check-in setelah verifikasi lunas`
- **Fitur Aplikasi & User Story**: `[Feature][US-01]` s.d. `[Feature][US-12]`, `[Feature][Booking]`, `[Feature][Auth]`, `[Feature][Offline]`
  - Contoh: `[Feature][Booking] Simpan rekening dan pisahkan peran akun`
- **Perbaikan Bug & Validasi**: `[Fix][<Sub-Scope>]`
  - Contoh: `[Fix][Booking] Normalisasi validasi NIK 16 digit dan perbarui cache modul`
- **Lapisan Data & Layanan Backend**: `[Service][Supabase]`, `[Service][Auth]`, `[Service][Booking]`
  - Contoh: `[Service][Supabase] Hubungkan mode cloud ke PostgreSQL`
- **Arsitektur Inti & Refactoring**: `[Core]`, `[Refactor][Audit]`
  - Contoh: `[Refactor][Audit] Pecah modal transaksi ke js/views/sewa-modal.js`
- **Dokumentasi & Standar Repo**: `[Docs]`, `[SOP]`, `[Docs][SOP]`
  - Contoh: `[Docs][SOP] Sinkronkan PRD, README, dan Aturan Commit ke Supabase`

### Judul yang DILARANG (Hindari):
- `update`, `perbaikan ui`, `fix bug`, `commit awal`, `done`, `wip`, `rapihin tabel`
*(Judul seperti ini membuat riwayat perubahan fitur atau desain tidak dapat ditelusuri maupun di-revert secara presisi).*

---

## 2. Kapan Harus Commit (Granularitas)

**Aturan Emas**: **1 Commit = 1 Unit Kerja Logis** yang dapat di-revert secara independen tanpa merusak fitur lain.

1. **Komit per Fitur / Perbaikan Tuntas**:
   - Jangan menumpuk perubahan skema SQL, perbaikan logika aplikasi, dan pembaruan dokumentasi dalam satu commit tanpa pemisahan yang jelas.
   - Selesaikan satu unit pekerjaan, pastikan bebas error, lalu commit.
2. **Pisahkan Perubahan Layanan Data (`services/` & `supabase/migrations/`) dan Tampilan (`views/`) bila Berskala Besar**:
   - Jika mengubah logika transaksi database sekaligus merombak struktur HTML/CSS secara besar-besaran, pisahkan menjadi dua commit berurutan agar mudah diisolasi jika terjadi regresi.
3. **Checkpoint Restrukturisasi / Audit**:
   - Setiap kali melakukan pemecahan berkas demi menjaga batas $\le 500$ baris per file, buat commit khusus dengan scope `[Refactor][Audit]`.

---

## 3. Aturan Branch & Tata Kelola Git

**Seluruh pekerjaan wajib dilakukan langsung di `master`.**

1. **Default wajib di `master`**:
   - Pengembangan fitur, redesain antarmuka, perbaikan bug, refactoring modular, dan pembaruan dokumentasi dikerjakan langsung di branch `master`.
2. **Pengecualian hanya atas permintaan eksplisit pengguna**:
   - Jangan membuat branch baru (`dev`, `feature/*`, `redesign/*`, dll.) atas inisiatif agen sendiri tanpa instruksi langsung dari pengguna.
3. **Periksa keadaan sebelum bekerja**:
   - Selalu jalankan `git status` sebelum mengedit atau melakukan commit untuk memastikan *working tree* terkendali.
4. **Remote**:
   - Commit lokal tidak otomatis mengizinkan `git push` ke remote (`origin/master`) kecuali diminta secara eksplisit oleh pengguna.

---

## 4. Checklist Wajib Sebelum Melakukan `git commit`

Sebelum menjalankan perintah `git commit`, pastikan 5 poin verifikasi berikut terpenuhi:

- [ ] **Pemeriksaan Status (`git status --short`)**:
      Pastikan hanya berkas yang relevan dengan unit kerja saat ini yang masuk ke *staging area* dan tidak ada kunci rahasia/service-role yang ikut ter-stage.
- [ ] **Audit Batas Baris ($\le$ 500 Baris per File)**:
      Pastikan tidak ada berkas kode sumber buatan tim yang melebihi 500 baris.
- [ ] **Validasi Sintaks & Integritas DOM**:
      Seluruh file `.js` lolos pemeriksaan `node --check` dan seluruh `id` elemen yang direferensikan di JavaScript tersedia di `index.html` atau `katalog.html`.
- [ ] **Kepatuhan Guardrails PRD**:
      Pastikan pemisahan peran Pengelola vs Pelanggan terjaga (RLS + fungsi RPC), kapasitas maksimal 12 kamar tetap dipatuhi, tidak ada payment gateway otomatis, dan tidak ada dekorasi emoji berlebihan.
- [ ] **Format Pesan Standar**:
      Judul commit menggunakan `[<Scope>]` yang jelas ($\le 72$ karakter) diikuti rincian berpoin.

---

## 5. Referensi Perintah Cepat

```powershell
# 1. Cek status working tree
git status --short

# 2. Stage berkas spesifik secara terarah
git add index.html katalog.html js/core/utils.js js/views/booking-admin.js

# 3. Lakukan commit dengan pesan terstruktur multi-paragraf
git commit -m "[Fix][Booking] Normalisasi validasi NIK 16 digit dan perbarui cache modul" `
           -m "- Hapus atribut pattern HTML5 pada input NIK dan gunakan normalisasiNIK()" `
           -m "- Naikkan query cache-buster modul JS/CSS ke ?v=18 pada HTML dan JS" `
           -m "- Status: LOLOS AUDIT sintaks JS dan batas <= 500 baris/file"

# 4. Melihat riwayat commit secara ringkas
git log --oneline -n 10

# 5. Memeriksa detail perubahan terakhir
git show --stat
```
