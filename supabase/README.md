# Backend Supabase SIKIKA

Supabase Cloud menangani PostgreSQL, autentikasi, penyimpanan foto dan bukti transfer, serta sinkronisasi data SIKIKA. Frontend tersedia di [Vercel](https://sikika-eight.vercel.app/).

- [Migrasi](migrations/) membentuk skema, kebijakan akses, dan fungsi transaksi.
- [Seed](seed.sql) mengisi contoh profil, rekening, dan enam kamar awal.
- [Ekspor SQL demo](export-sikika-demo.sql) menggabungkan migrasi dan seed untuk satu kali impor ke proyek Supabase baru.
- [sikika-login](functions/sikika-login/index.ts) menangani login dengan username.

Panduan pemasangan ada di [Instalasi Supabase Baru](../README.md#instalasi-supabase-baru). Dalam pengaturan Auth, pakai domain Vercel sebagai **Site URL** dan [URL katalog](https://sikika-eight.vercel.app/katalog.html) sebagai **Redirect URL** konfirmasi email pelanggan. Simpan kredensial privat di luar repositori.
