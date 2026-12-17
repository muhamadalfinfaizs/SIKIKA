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
    title: "Dasbor",
    subtitle: "Pantau ketersediaan kamar dan masa sewa penghuni."
  },
  kamar: {
    title: "Data Kamar",
    subtitle: "Perbarui detail dan tarif 12 kamar kos."
  },
  penghuni: {
    title: "Data Penghuni",
    subtitle: "Kelola identitas dan kontak penghuni."
  },
  transaksi: {
    title: "Transaksi & Masa Sewa",
    subtitle: "Catat check-in, perpanjangan, pembayaran, dan check-out."
  },
  laporan: {
    title: "Riwayat & Laporan",
    subtitle: "Lihat ringkasan sewa dan transaksi sebelumnya."
  },
  profil: {
    title: "Profil Kos",
    subtitle: "Atur informasi untuk kuitansi dan sesi pengelola."
  }
};

