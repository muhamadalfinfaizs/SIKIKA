/**
 * STATE TERPUSAT & METADATA NAVIGASI 6 MENU — KOST IKA
 * Menyimpan state reaktif koleksi Firestore dan konfigurasi halaman SPA.
 */

export const state = {
  user: null,
  activeMenu: "dasbor",
  trxMode: "checkin", // "checkin" | "perpanjang"
  kamarList: [],
  penghuniList: [],
  transaksiList: [],
  profilKos: {
    nama_kos: "Kost Ika",
    nama_pengelola: "Ibu Ika",
    no_whatsapp_pengelola: "081234567890",
    alamat_kos: "Jl. Pendidikan No. 12, Sukabirus, Bandung"
  },
  unsubscribeData: null
};

export const MENU_META = {
  dasbor: {
    title: "Dasbor Utama",
    subtitle: "Pemantauan real-time status 12 kamar kos dan pengingat masa jatuh tempo sewa."
  },
  kamar: {
    title: "Data Kamar (12 Unit)",
    subtitle: "Manajemen data master ke-12 kamar Kost Ika (Nomor Kamar, Lantai, Tipe, Fasilitas, dan Harga Sewa)."
  },
  penghuni: {
    title: "Data Penghuni",
    subtitle: "Pencatatan identitas penghuni kos (NIK 16 digit & WhatsApp) beserta pencarian dan penyaringan status."
  },
  transaksi: {
    title: "Transaksi & Masa Sewa",
    subtitle: "Pencatatan Check-In baru, perpanjangan masa sewa, proses Check-Out kamar, dan cetak kwitansi."
  },
  laporan: {
    title: "Riwayat & Laporan",
    subtitle: "Rekap laporan bulanan okupansi & pendapatan sewa serta log riwayat penyewaan kamar."
  },
  profil: {
    title: "Profil Kos & Logout",
    subtitle: "Pengaturan informasi dasar Kost Ika untuk kop kwitansi dan pengelolaan sesi login Admin."
  }
};

